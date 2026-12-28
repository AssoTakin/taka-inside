import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import {
  createOrder,
  findOrderByTransactionId,
  generateDownloadToken,
  parseProduits,
  sanitizeString,
  sendOrderConfirmationEmail,
  type OrderContext,
} from "@/lib/order-fulfillment";
import { createDonation } from "@/lib/donations";
import { isDigitalProductType } from "@/lib/digital-policy";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY manquante");
  return new Stripe(key, { apiVersion: "2026-05-27.dahlia" });
}

function getEndpointSecret(): string {
  return process.env.STRIPE_WEBHOOK_SECRET || "";
}

export async function POST(req: NextRequest) {
  const payload = await req.text();
  const signature = req.headers.get("stripe-signature") || "";

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(payload, signature, getEndpointSecret());
  } catch (err: unknown) {
    console.error("[Stripe Webhook] Signature invalide:", err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Traitement attendu : sur Vercel la fonction peut être gelée dès la réponse,
  // une promesse non attendue n'est jamais garantie d'aboutir (commande perdue).
  try {
    await processEvent(event);
  } catch (err: unknown) {
    console.error("[Stripe Webhook] Échec du traitement:", err);
    // 500 → Stripe rejoue l'événement (idempotence assurée par transaction_id)
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

async function processEvent(event: Stripe.Event) {
  switch (event.type) {
    // ─── Session checkout complétée : don OU commande ───
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const meta = session.metadata || {};

      if (meta.type === "don") {
        await recordStripeDonation({
          meta,
          montant: (session.amount_total || 0) / 100,
          transactionId: `stripe_don_${session.payment_intent || session.id}`,
          email: sanitizeString(meta.email || session.customer_details?.email, 160),
          subscriptionId: typeof session.subscription === "string" ? session.subscription : null,
        });
        break;
      }

      const transaction_id = (session.payment_intent as string) || session.id;
      await createOrderFromStripeSession(session, event.id, transaction_id);
      break;
    }

    // ─── Fallback : payment_intent.succeeded (pour compatibilité) ───
    case "payment_intent.succeeded": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      if (paymentIntent.metadata?.type === "don") {
        // Un don passé par Checkout déclenche AUSSI `checkout.session.completed`,
        // et les deux événements arrivent à la même seconde : la recherche
        // d'idempotence ne voyait encore rien et le don était enregistré deux
        // fois (deux numéros de reçu pour un seul paiement). Si le PaymentIntent
        // provient d'une session Checkout, c'est elle qui enregistre le don.
        const sessions = await getStripe().checkout.sessions.list({
          payment_intent: paymentIntent.id,
          limit: 1,
        });
        if (sessions.data.length > 0) {
          console.log(`[Webhook] Don ${paymentIntent.id} pris en charge par checkout.session.completed`);
          break;
        }

        await recordStripeDonation({
          meta: paymentIntent.metadata as Record<string, string>,
          montant: (paymentIntent.amount_received || 0) / 100,
          transactionId: `stripe_don_${paymentIntent.id}`,
          email: sanitizeString(
            (paymentIntent.metadata as Record<string, string>)?.email || paymentIntent.receipt_email,
            160
          ),
          subscriptionId: null,
        });
        break;
      }
      await createOrderFromPaymentIntent(paymentIntent, event.id);
      break;
    }

    // ─── Dons mensuels : chaque échéance payée crée une fiche don ───
    // Stripe émet `invoice.payment_succeeded` ET `invoice.paid` : l'endpoint
    // n'écoute que les deux ensemble pour ne pas perdre les renouvellements.
    // L'idempotence (`stripe_inv_<id>`) protège d'un double envoi.
    case "invoice.paid":
    case "invoice.payment_succeeded": {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId =
        (invoice as any).subscription ||
        (invoice as any).subscription_details?.subscription ||
        null;

      if (!subscriptionId) break;

      const subscription = await getStripe().subscriptions.retrieve(String(subscriptionId));
      // Métadonnées de l'abonnement en priorité, puis celles recopiées par Stripe
      // sur la facture (`subscription_details.metadata`) : si la recopie au moment
      // du Checkout a échoué, l'échéance resterait sinon comptée comme « hors don ».
      const subscriptionMeta = (subscription.metadata || {}) as Record<string, string>;
      const invoiceMeta = (((invoice as any).subscription_details?.metadata ||
        (invoice as any).parent?.subscription_details?.metadata ||
        {}) as Record<string, string>);
      const meta: Record<string, string> = { ...invoiceMeta, ...subscriptionMeta };

      if (meta.type !== "don") {
        console.log(`[Webhook] Facture hors don ignorée: ${invoice.id}`);
        break;
      }

      await recordStripeDonation({
        meta,
        montant: (invoice.amount_paid || 0) / 100,
        transactionId: `stripe_inv_${invoice.id}`,
        email: sanitizeString(meta.email || invoice.customer_email, 160),
        subscriptionId: String(subscriptionId),
      });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      console.warn(`[Webhook] Échéance de don impayée: ${invoice.id}`);
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      console.log(`[Webhook] Don mensuel résilié: ${subscription.id}`);
      break;
    }

    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      console.log(`[Webhook] Paiement échoué: ${paymentIntent.id}`);
      break;
    }

    default:
      console.log(`[Webhook] Événement non géré: ${event.type}`);
  }
}

/**
 * Un don (ponctuel ou échéance mensuelle) crée une fiche `dons`.
 * Auparavant, un don Stripe créait une commande fantôme dans la boutique.
 */
async function recordStripeDonation(params: {
  meta: Record<string, string>;
  montant: number;
  transactionId: string;
  email: string;
  subscriptionId: string | null;
}) {
  const { meta, montant, transactionId, email, subscriptionId } = params;

  if (!montant || montant <= 0) {
    console.warn(`[Webhook] Don sans montant: ${transactionId}`);
    return;
  }

  const result = await createDonation({
    transactionId,
    provider: "stripe",
    montantEur: montant,
    frequence: meta.frequency === "monthly" ? "mensuel" : "ponctuel",
    email,
    prenom: sanitizeString(meta.prenom, 100),
    nom: sanitizeString(meta.nom, 100),
    telephone: sanitizeString(meta.telephone, 40),
    adresse: sanitizeString(meta.adresse, 200),
    code_postal: sanitizeString(meta.code_postal, 20),
    ville: sanitizeString(meta.ville, 120),
    pays: sanitizeString(meta.pays, 60) || "FR",
    message: sanitizeString(meta.message, 1000),
    newsletter: meta.newsletter === "true",
    anonyme: meta.anonyme === "true",
  });

  if (!result) {
    console.error(`[Webhook] Don ${transactionId} non enregistré (CMS). Abonnement: ${subscriptionId || "—"}`);
    return;
  }

  console.log(
    `[Webhook] Don ${result.created ? "enregistré" : "déjà présent"} — ${montant.toFixed(2)} € — reçu ${result.receiptNumber}`
  );
}

async function createOrderFromStripeSession(
  session: Stripe.Checkout.Session,
  eventId: string,
  transaction_id: string
) {
  const existing = await findOrderByTransactionId(transaction_id);
  if (existing) {
    console.log(`[Webhook] Commande déjà existante pour ${transaction_id}`);
    return;
  }

  const meta = session.metadata || {};
  const cust = session.customer_details;

  // Fusion : formulaire prioritaire, fallback Stripe
  const nomClient = sanitizeString(meta.nom || cust?.name, 200) || "Client Stripe";
  const produits = parseProduits(meta.produits);

  const stripeAddr = cust?.address;
  const cartHasPhysical = meta.hasPhysical === "true";
  const needsInvoice = meta.needsInvoice === "true" || cartHasPhysical;

  const ctx: OrderContext = {
    transactionId: transaction_id,
    methode: "stripe",
    methodeLabel: "Carte bancaire (Stripe)",
    eventId,
    email: sanitizeString(meta.email || cust?.email, 160),
    prenom: sanitizeString(meta.prenom, 100),
    nom: sanitizeString(meta.nom, 100),
    nomClient,
    telephone: sanitizeString(meta.telephone || cust?.phone, 100),
    adresse: sanitizeString(meta.adresse, 200) || stripeAddr?.line1 || "",
    ville: sanitizeString(meta.ville, 100) || stripeAddr?.city || "",
    code_postal: sanitizeString(meta.code_postal, 20) || stripeAddr?.postal_code || "",
    pays: sanitizeString(meta.pays, 50) || stripeAddr?.country || "FR",
    produits,
    total: (session.amount_total || 0) / 100,
    coutLivraison: Number(meta.cout_livraison) || 0,
    poidsKg: Number(meta.poids_kg) || 0,
    shippingType: sanitizeString(meta.shipping_type, 50) || "standard",
    typeLivraison: meta.type_livraison || (cartHasPhysical ? "physique" : "numerique"),
    needsInvoice,
    adresseFacturation: session.customer_details?.address
      ? {
          ligne1: session.customer_details.address.line1 || "",
          ligne2: session.customer_details.address.line2 || "",
          ville: session.customer_details.address.city || "",
          code_postal: session.customer_details.address.postal_code || "",
          pays: session.customer_details.address.country || "FR",
        }
      : null,
  };

  await fulfilStripeOrder(ctx, session);
}

async function createOrderFromPaymentIntent(paymentIntent: Stripe.PaymentIntent, eventId: string) {
  const existing = await findOrderByTransactionId(paymentIntent.id);
  if (existing) return;

  const meta = (paymentIntent.metadata || {}) as Record<string, string>;
  const produits = parseProduits(meta.produits);

  const ctx: OrderContext = {
    transactionId: paymentIntent.id,
    methode: "stripe",
    methodeLabel: "Carte bancaire (Stripe)",
    eventId,
    email: sanitizeString(meta.email || paymentIntent.receipt_email, 160),
    prenom: sanitizeString(meta.prenom, 100),
    nom: sanitizeString(meta.nom, 100),
    nomClient: sanitizeString(meta.nom, 200),
    telephone: sanitizeString(meta.telephone, 100),
    adresse: sanitizeString(meta.adresse, 200),
    ville: sanitizeString(meta.ville, 100),
    code_postal: sanitizeString(meta.code_postal, 20),
    pays: sanitizeString(meta.pays, 50) || "FR",
    produits,
    total: (paymentIntent.amount_received || 0) / 100,
    coutLivraison: Number(meta.cout_livraison) || 0,
    poidsKg: Number(meta.poids_kg) || 0,
    shippingType: sanitizeString(meta.shipping_type, 50) || "standard",
    typeLivraison: meta.type_livraison || (meta.hasPhysical === "true" ? "physique" : "numerique"),
    needsInvoice: meta.needsInvoice === "true" || meta.hasPhysical === "true",
    adresseFacturation: null,
  };

  await fulfilStripeOrder(ctx, null);
}

/** Création + e-mail, avec journalisation propre à Stripe. */
async function fulfilStripeOrder(ctx: OrderContext, session: Stripe.Checkout.Session | null) {
  const cartHasPhysical = (ctx.produits || []).some((p) => !isDigitalProductType(p?.type));
  const needsInvoice = ctx.needsInvoice === true || cartHasPhysical;
  const hasDigital =
    (ctx.produits || []).some((p) => isDigitalProductType(p?.type)) || ctx.typeLivraison === "numerique";

  const { token, expiration } = hasDigital
    ? generateDownloadToken()
    : { token: null, expiration: null };

  const payload = {
    data: {
      nomClient: `${ctx.prenom} ${ctx.nom}`.trim() || ctx.nomClient || "Client Stripe",
      email: ctx.email,
      telephone: ctx.telephone || "",
      adresse: ctx.adresse || (needsInvoice ? "" : "N/A — Contenu digital"),
      ville: ctx.ville || (needsInvoice ? "" : "N/A"),
      code_postal: ctx.code_postal || (needsInvoice ? "" : "N/A"),
      pays: ctx.pays || "FR",
      cout_livraison: ctx.coutLivraison || 0,
      poids_kg: ctx.poidsKg || 0,
      shipping_type: ctx.shippingType || "standard",
      produits: ctx.produits,
      total: ctx.total,
      montant_paye: ctx.total,
      methode_paiement: "stripe",
      transaction_id: ctx.transactionId,
      statut: "paye",
      token_telechargement: token,
      date_expiration_telechargement: expiration,
      nombre_telechargements: 0,
      stripe_event_id: ctx.eventId || "",
      needs_invoice: needsInvoice,
      adresse_facturation:
        needsInvoice && ctx.adresseFacturation
          ? ctx.adresseFacturation
          : needsInvoice
            ? {
                ligne1: ctx.adresse,
                ligne2: session?.customer_details?.address?.line2 || "",
                ville: ctx.ville,
                code_postal: ctx.code_postal,
                pays: ctx.pays || "FR",
              }
            : null,
    },
  };

  const commande = await createOrder(payload, ctx.transactionId);

  await sendOrderConfirmationEmail({
    email: ctx.email,
    nomClient: payload.data.nomClient,
    commande,
    token,
    needsInvoice,
    produits: ctx.produits,
    total: ctx.total,
    methode: "Carte bancaire (Stripe)",
    typeLivraison: ctx.typeLivraison || (cartHasPhysical ? "physique" : "numerique"),
  });
}
