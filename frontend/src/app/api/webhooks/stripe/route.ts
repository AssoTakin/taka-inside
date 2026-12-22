import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { downloadPolicySentence, downloadPolicyShort, isDigitalProductType } from "@/lib/digital-policy";
import { orderEmailHtml, orderEmailSubject } from "@/lib/email-templates";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY manquante");
  return new Stripe(key, { apiVersion: "2026-05-27.dahlia" });
}

function getEndpointSecret(): string {
  return process.env.STRIPE_WEBHOOK_SECRET || "";
}

const strapiUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || "http://localhost:1337";
const strapiToken = process.env.STRAPI_API_TOKEN;
const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://takainside.org";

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
    // 500 → Stripe rejoue l'événement (idempotence assurée par stripe_event_id)
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

async function processEvent(event: Stripe.Event) {
  switch (event.type) {
    // ─── Événement principal : session checkout complétée ───
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const transaction_id = session.payment_intent as string || session.id;
      await createOrderFromStripeSession(session, event.id, transaction_id);
      break;
    }

    // ─── Fallback : payment_intent.succeeded (pour compatibilité) ───
    case "payment_intent.succeeded": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      await createOrderFromPaymentIntent(paymentIntent, event.id);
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

async function createOrderFromStripeSession(session: Stripe.Checkout.Session, eventId: string, transaction_id: string) {
  // Idempotence
  const existing = await findOrderByTransactionId(transaction_id);
  if (existing) {
    console.log(`[Webhook] Commande déjà existante pour ${transaction_id}`);
    return;
  }

  const meta = session.metadata || {};
  const cust = session.customer_details;

  // Fusion : formulaire prioritaire, fallback Stripe
  const nomClient = sanitizeString(meta.nom || cust?.name, 200) || sanitizeString(meta.nomClient, 200) || "Client Stripe";
  const prenom = sanitizeString(meta.prenom, 100);
  const nom = sanitizeString(meta.nom, 100);
  const email = sanitizeString(meta.email || cust?.email, 100) || "";
  const telephone = sanitizeString(meta.telephone || cust?.phone, 100) || "";

  const stripeAddr = cust?.address;
  const cartHasPhysical = meta.hasPhysical === "true";
  const needsInvoice = meta.needsInvoice === "true" || cartHasPhysical;

  const adresse = sanitizeString(meta.adresse, 200)
    || stripeAddr?.line1
    || (needsInvoice ? "" : "N/A — Contenu digital");

  const ville = sanitizeString(meta.ville, 100)
    || stripeAddr?.city
    || (needsInvoice ? "" : "N/A");

  const code_postal = sanitizeString(meta.code_postal, 20)
    || stripeAddr?.postal_code
    || (needsInvoice ? "" : "N/A");

  const pays = sanitizeString(meta.pays, 50)
    || stripeAddr?.country
    || "FR";

  const rawTypeLivraison = meta.type_livraison || (cartHasPhysical ? "physique" : "numerique");
  // L'enum Strapi n'accepte que physique | numerique | ticket ; le panier envoie "digital".
  const type_livraison = rawTypeLivraison === "digital" ? "numerique" : rawTypeLivraison;
  const cout_livraison = Number(meta.cout_livraison) || 0;
  const poids_kg = Number(meta.poids_kg) || 0;
  const shipping_type = sanitizeString(meta.shipping_type, 50) || 'standard';

  const produits = parseProduits(meta.produits);
  const hasDigital = meta.hasDigital === "true" || produits.some((p: any) => isDigitalProductType(p.type));

  const { token, expiration } = hasDigital ? generateDownloadToken() : { token: null, expiration: null };

  const total = (session.amount_total || 0) / 100;

  const commandePayload = {
    data: {
      nomClient: `${prenom} ${nom}`.trim() || nomClient,
      email,
      telephone,
      adresse,
      ville,
      code_postal,
      pays,
        cout_livraison,
      poids_kg,
      shipping_type,
      produits,
      total,
      montant_paye: total,
      methode_paiement: "stripe",
      transaction_id,
      statut: "paye",
      token_telechargement: token,
      date_expiration_telechargement: expiration,
      nombre_telechargements: 0,
      stripe_event_id: eventId,
      needs_invoice: needsInvoice,
      adresse_facturation: needsInvoice ? {
        ligne1: stripeAddr?.line1 || sanitizeString(meta.adresse, 200) || "",
        ligne2: stripeAddr?.line2 || "",
        ville: stripeAddr?.city || sanitizeString(meta.ville, 100) || "",
        code_postal: stripeAddr?.postal_code || sanitizeString(meta.code_postal, 20) || "",
        pays: stripeAddr?.country || sanitizeString(meta.pays, 50) || "",
      } : null,
    },
  };

  const commande = await createOrder(commandePayload, transaction_id);

  await sendConfirmationEmail({
    email,
    nomClient: commandePayload.data.nomClient,
    commande,
    hasDigital,
    type_livraison,
    token,
    needsInvoice,
    produits,
    total,
    methode: 'Stripe',
  });
}

async function createOrderFromPaymentIntent(paymentIntent: Stripe.PaymentIntent, eventId: string) {
  const { id: transaction_id, metadata, amount } = paymentIntent;

  const existing = await findOrderByTransactionId(transaction_id);
  if (existing) {
    console.log(`[Webhook] Commande déjà existante pour ${transaction_id}`);
    return;
  }

  const meta = metadata || {};
  const cartHasPhysical = meta.hasPhysical === "true";
  const needsInvoice = meta.needsInvoice === "true" || cartHasPhysical;

  const produits = parseProduits(meta.produits);
  const hasDigital = meta.hasDigital === "true" || produits.some((p: any) => isDigitalProductType(p.type));
  const { token, expiration } = hasDigital ? generateDownloadToken() : { token: null, expiration: null };

  const nomClient = sanitizeString(meta.nomClient, 200) || "Client Stripe";
  const email = sanitizeString(meta.email || paymentIntent.receipt_email, 100) || "";
  const telephone = sanitizeString(meta.telephone, 100) || "";
  const adresse = sanitizeString(meta.adresse, 200) || (needsInvoice ? "" : "N/A — Contenu digital");
  const ville = sanitizeString(meta.ville, 100) || (needsInvoice ? "" : "N/A");
  const code_postal = sanitizeString(meta.code_postal, 20) || (needsInvoice ? "" : "N/A");
  const pays = sanitizeString(meta.pays, 50) || "FR";
  const rawTypeLivraison = meta.type_livraison || (cartHasPhysical ? "physique" : "numerique");
  // L'enum Strapi n'accepte que physique | numerique | ticket ; le panier envoie "digital".
  const type_livraison = rawTypeLivraison === "digital" ? "numerique" : rawTypeLivraison;
  const cout_livraison = Number(meta.cout_livraison) || 0;
  const shipping_type = sanitizeString(meta.shipping_type, 50) || 'standard';

  const commandePayload = {
    data: {
      nomClient,
      email,
      telephone,
      adresse,
      ville,
      code_postal,
      pays,
        cout_livraison,
      shipping_type,
      produits,
      total: amount / 100,
      montant_paye: amount / 100,
      methode_paiement: "stripe",
      transaction_id,
      statut: "paye",
      token_telechargement: token,
      date_expiration_telechargement: expiration,
      nombre_telechargements: 0,
      stripe_event_id: eventId,
      needs_invoice: needsInvoice,
      adresse_facturation: needsInvoice ? {
        ligne1: adresse,
        ligne2: "",
        ville,
        code_postal,
        pays,
      } : null,
    },
  };

  const commande = await createOrder(commandePayload, transaction_id);

  await sendConfirmationEmail({
    email,
    nomClient,
    commande,
    hasDigital,
    type_livraison,
    token,
    needsInvoice,
    produits,
    total: amount / 100,
    methode: 'Stripe',
  });
}

async function findOrderByTransactionId(transactionId: string) {
  try {
    const res = await fetch(
      `${strapiUrl}/api/commandes?filters[transaction_id][$eq]=${encodeURIComponent(transactionId)}`,
      {
        headers: {
          "Content-Type": "application/json",
          ...(strapiToken ? { Authorization: `Bearer ${strapiToken}` } : {}),
        },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.[0] || null;
  } catch (err) {
    console.error("[Webhook] Erreur idempotence:", err);
    return null;
  }
}

async function createOrder(payload: any, transactionId: string) {
  const res = await fetch(`${strapiUrl}/api/commandes`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(strapiToken ? { Authorization: `Bearer ${strapiToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      `Erreur création commande: ${err.error?.message || res.statusText}`
    );
  }

  const data = await res.json();
  console.log(`[Webhook] Commande créée: ${data.data?.id} pour ${transactionId}`);
  return data.data;
}

function generateDownloadToken() {
  return {
    token: crypto.randomUUID(),
    expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

function parseProduits(raw: string | undefined): any[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function sanitizeString(str: unknown, maxLength = 200): string {
  if (!str || typeof str !== 'string') return '';
  return str.trim().slice(0, maxLength).replace(/[<>]/g, '');
}

// ─── Email de confirmation ───
async function sendConfirmationEmail(props: {
  email: string;
  nomClient: string;
  commande: any;
  hasDigital: boolean;
  token: string | null;
  type_livraison: string;
  needsInvoice: boolean;
  produits: any[];
  total: number;
  methode: string;
}) {
  const {
    email, nomClient, commande, hasDigital, token,
    type_livraison, needsInvoice, produits, total, methode,
  } = props;

  if (!email) {
    console.log("[Email] Pas d'email client — pas d'envoi");
    return;
  }

  const orderId = commande?.id || 'N/A';
  const orderNumber = typeof orderId === 'number' ? String(orderId).slice(-6).toUpperCase() : String(orderId).slice(-6).toUpperCase();

  const produitsList = produits.map(p =>
    `• ${sanitizeString(p.name, 100)} × ${p.quantity} — ${(p.price * p.quantity).toFixed(2).replace('.', ',')} €`
  ).join('\n');

  const digitalProducts = produits.filter(p => isDigitalProductType(p.type));
  const physicalProducts = produits.filter(p => p.type !== 'digital');

  const subject = orderEmailSubject(needsInvoice, orderNumber);

  let body = `Bonjour ${nomClient},

${needsInvoice ? '🧾 FACTURE' : '📧 CONFIRMATION'} — Commande #${orderNumber}

Produits :
${produitsList}

Total : ${total.toFixed(2).replace('.', ',')} €
Moyen de paiement : ${methode}
`;

  if (digitalProducts.length > 0) {
    body += `
🎵 Téléchargement
`;
    digitalProducts.forEach(p => {
      body += `• ${p.name} : prêt à télécharger\n`;
    });
    if (token) {
      body += `Lien de téléchargement : ${appUrl}/telecharger/${token}\n`;
      body += `${downloadPolicySentence()}\n`;
    }
    body += `Vous pouvez aussi consulter votre commande ici : ${appUrl}/commande/${orderId}\n`;
  }

  if (physicalProducts.length > 0) {
    body += `
📦 Livraison
Votre commande contient ${physicalProducts.length} article(s) physique(s).
Elle sera préparée et expédiée sous 2-3 jours ouvrés.
Vous recevrez un email avec le numéro de suivi dès l'expédition.
`;
  }

  if (needsInvoice) {
    body += `
🧾 Facture
Votre facture complète est jointe à cet email et disponible dans votre espace commande :
${appUrl}/commande/${orderId}
`;
  } else {
    body += `
📧 Reçu simplifié
Cet email fait office de reçu d'achat.
`;
  }

  body += `
Merci pour votre soutien !
L'équipe Taka Inside
${appUrl}
`;

  const html = orderEmailHtml({
    appUrl,
    nomClient,
    orderNumber,
    produits,
    total,
    token,
    needsInvoice,
    digitalProducts,
    physicalProducts,
    orderId,
    methode,
  });

  try {
    const emailApiUrl = `${appUrl}/api/email/send`;
    const internalSecret = process.env.INTERNAL_EMAIL_SECRET;
    if (!internalSecret) {
      console.error("[Email] INTERNAL_EMAIL_SECRET manquante : envoi annulé.");
      return;
    }
    const res = await fetch(emailApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": internalSecret,
      },
      body: JSON.stringify({
        to: email,
        subject,
        text: body,
        html,
        from: process.env.EMAIL_FROM || "Taka Inside <commandes@takainside.org>",
      }),
    });

    // Ne jamais annoncer un envoi réussi sans vérifier la réponse du fournisseur :
    // une clé Resend invalide ou un domaine non vérifié renvoyait 500 en silence.
    if (!res.ok) {
      const detail = await res.text();
      console.error(`[Email] Échec envoi à ${email} (${res.status}) : ${detail.slice(0, 400)}`);
      return;
    }

    console.log("[Email] Confirmation envoyée à", email);
  } catch (err) {
    console.error("[Email] Erreur envoi:", err);
  }
}
