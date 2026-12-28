import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { assertTotalsMatch, cartTotal, CartPricingError } from "@/lib/cart-pricing";
import { computeShipping, estimateCartWeight } from "@/lib/shipping";
import { resolveCartItems } from "@/lib/cart-pricing-server";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY manquant");
  return new Stripe(key, { apiVersion: "2026-05-27.dahlia" });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s\-\(\)\.]{8,20}$/.test(phone.trim()) && phone.replace(/[^0-9]/g, '').length >= 8;
}

function sanitizeString(str: unknown, maxLength = 200): string {
  if (!str || typeof str !== 'string') return '';
  return str.trim().slice(0, maxLength).replace(/[<>]/g, '');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { items, customer, hasDigital, hasPhysical, successUrl, cancelUrl, amount, frequency, shipping, legal } = body;

    // ─── Mode DON (page /faire-un-don) ───
    if (amount && !items) {
      const donation = Math.round(Number(amount) * 100) / 100;
      // Le montant du don est libre côté UI : on borne côté serveur pour éviter
      // toute session absurde (0,001 €) ou abusive (1 M €) dans le compte Stripe.
      if (!Number.isFinite(donation) || donation < 1 || donation > 10000) {
        return NextResponse.json(
          { error: "Montant du don invalide (1 € minimum, 10 000 € maximum)." },
          { status: 400 }
        );
      }
      const stripe = getStripe();
      const mode = frequency === 'monthly' ? 'subscription' : 'payment';

      // Identité du donateur : indispensable pour le reçu et le remerciement.
      const donorEmail = sanitizeString(customer?.email, 160);
      if (!donorEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(donorEmail)) {
        return NextResponse.json(
          { error: "Une adresse e-mail valide est nécessaire pour vous envoyer le reçu." },
          { status: 400 }
        );
      }
      const donorNom = sanitizeString(customer?.nom, 100);
      if (!donorNom) {
        return NextResponse.json(
          { error: "Le nom est nécessaire pour le reçu du don." },
          { status: 400 }
        );
      }

      const donationMetadata: Record<string, string> = {
        type: "don",
        amount: String(donation),
        frequency: frequency || "one-time",
        email: donorEmail,
        prenom: sanitizeString(customer?.prenom, 100),
        nom: donorNom,
        telephone: sanitizeString(customer?.telephone || customer?.phone, 40),
        adresse: sanitizeString(customer?.adresse, 200),
        code_postal: sanitizeString(customer?.codePostal, 20),
        ville: sanitizeString(customer?.ville, 120),
        pays: sanitizeString(customer?.pays, 60),
        message: sanitizeString(body.message, 1000),
        newsletter: customer?.newsletter === true ? "true" : "false",
        anonyme: body.anonyme === true ? "true" : "false",
      };

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{
          price_data: {
            currency: "eur",
            product_data: {
              name: frequency === 'monthly' ? "Don mensuel Taka Inside" : "Don ponctuel Taka Inside",
            },
            unit_amount: Math.round(donation * 100),
            ...(frequency === 'monthly' && {
              recurring: { interval: 'month' as const },
            }),
          },
          quantity: 1,
        }],
        mode: mode as "payment" | "subscription",
        customer_email: donorEmail,
        // `session_id` permet à la page de confirmation de vérifier le paiement
        // auprès de Stripe au lieu d'afficher un succès de complaisance.
        success_url:
          successUrl ||
          `${req.nextUrl.origin}/paiement/confirmation?status=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl || `${req.nextUrl.origin}/faire-un-don?status=cancelled`,
        metadata: donationMetadata,
        ...(mode === 'subscription'
          ? { subscription_data: { metadata: donationMetadata } }
          : { payment_intent_data: { metadata: donationMetadata } }),
      });
      return NextResponse.json({ url: session.url, sessionId: session.id, metadata: session.metadata });
    }

    // ─── Mode BOUTIQUE (panier Next /checkout) ───
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Panier vide" }, { status: 400 });
    }

    // Acceptation des CGV obligatoire (vente à distance)
    if (legal?.cgvAccepted !== true) {
      return NextResponse.json(
        { error: "Vous devez accepter les conditions générales de vente pour commander." },
        { status: 400 }
      );
    }

    // Prix, noms et types viennent du catalogue Strapi, jamais du navigateur.
    const priced = await resolveCartItems(items);
    const lines = priced.map((item, index) => ({
      ...item,
      size: sanitizeString((items[index] as { size?: unknown })?.size, 20),
    }));

    // Frais de livraison : recalculés côté serveur (jamais lus depuis le navigateur).
    const cartHasPhysicalItem = lines.some((item) => !item.isDigital);
    const declaredShipping = Math.max(0, Number(shipping?.cost) || 0);
    let shippingCost = 0;
    if (cartHasPhysicalItem) {
      const physicalQuantity = lines
        .filter((item) => !item.isDigital)
        .reduce((sum, item) => sum + item.quantity, 0);
      const quote = await computeShipping({
        pays: sanitizeString(customer?.pays, 50) || "FR",
        type: shipping?.type === "express" ? "express" : "standard",
        weightKg: estimateCartWeight(physicalQuantity),
      });
      shippingCost = quote.cost;
    }

    // Le montant vu par le client doit être celui qui sera débité (articles + livraison).
    assertTotalsMatch(cartTotal(items, declaredShipping), cartTotal(priced, shippingCost));

    // Panier contenant du numérique : renoncement exprès à la rétractation requis
    const cartHasDigitalItem = lines.some((item) => item.isDigital);
    if (cartHasDigitalItem && legal?.digitalWaiver !== true) {
      return NextResponse.json(
        {
          error:
            "Pour un contenu numérique, vous devez demander l'accès immédiat et renoncer expressément à votre droit de rétractation.",
        },
        { status: 400 }
      );
    }

    // Validation serveur des données client
    const email = sanitizeString(customer?.email, 100);
    const nom = sanitizeString(customer?.nom, 100);
    const prenom = sanitizeString(customer?.prenom, 100);
    const telephone = sanitizeString(customer?.telephone, 50);

    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ error: "Email invalide" }, { status: 400 });
    }
    if (!nom || nom.length < 2) {
      return NextResponse.json({ error: "Nom invalide" }, { status: 400 });
    }
    if (!prenom || prenom.length < 2) {
      return NextResponse.json({ error: "Prénom invalide" }, { status: 400 });
    }
    if (!telephone || !isValidPhone(telephone)) {
      return NextResponse.json({ error: "Téléphone invalide" }, { status: 400 });
    }

    // Validation adresse si nécessaire
    const cartHasPhysical = cartHasPhysicalItem;
    const needsInvoice = !!customer?.needsInvoice || cartHasPhysical;

    let adresse = '';
    let ville = '';
    let codePostal = '';
    const pays = sanitizeString(customer?.pays, 50) || 'FR';

    if (needsInvoice || cartHasPhysical) {
      adresse = sanitizeString(customer?.adresse, 200);
      ville = sanitizeString(customer?.ville, 100);
      codePostal = sanitizeString(customer?.codePostal, 20);

      if (!adresse || adresse.length < 5) {
        return NextResponse.json({ error: "Adresse invalide" }, { status: 400 });
      }
      if (!ville || ville.length < 2) {
        return NextResponse.json({ error: "Ville invalide" }, { status: 400 });
      }
      if (!codePostal || codePostal.length < 3) {
        return NextResponse.json({ error: "Code postal invalide" }, { status: 400 });
      }
    }

    // Construction des line_items
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map((item) => {
      const description = item.isSupport
        ? "Soutien prix libre"
        : item.isDigital
        ? "Téléchargement digital"
        : "Produit physique";

      return {
        price_data: {
          currency: "eur",
          product_data: {
            name: sanitizeString(item.name, 100) || "Produit Taka Inside",
            description,
          },
          unit_amount: Math.round(item.price * 100),
        },
        quantity: item.quantity,
      };
    });

    if (cartHasPhysical && shippingCost > 0) {
      lineItems.push({
        price_data: {
          currency: "eur",
          product_data: { name: `Livraison ${sanitizeString(shipping?.type, 50) || 'standard'}` },
          unit_amount: Math.round(shippingCost * 100),
        },
        quantity: 1,
      });
    }

    // Calcul poids pour metadata
    const poidsKg = estimateCartWeight(
      lines.filter((item) => !item.isDigital).reduce((sum, item) => sum + item.quantity, 0)
    );

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      mode: "payment",
      success_url:
        successUrl ||
        `${req.nextUrl.origin}/paiement/confirmation?status=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl || `${req.nextUrl.origin}/checkout?status=cancelled`,
      customer_email: email,
      billing_address_collection: needsInvoice ? 'required' : 'auto',
      shipping_address_collection: cartHasPhysical ? {
        allowed_countries: ['FR', 'BE', 'CH', 'CA', 'BJ', 'CI', 'TG', 'US', 'GB', 'DE', 'IT', 'ES', 'NL'],
      } : undefined,
      metadata: {
        nomClient: `${prenom} ${nom}`.trim(),
        email,
        prenom,
        nom,
        telephone,
        adresse,
        ville,
        code_postal: codePostal,
        pays,
        needsInvoice: needsInvoice ? "true" : "false",
        produits: JSON.stringify(lines.map((item) => ({
          id: item.id,
          documentId: item.documentId,
          name: sanitizeString(item.name, 100),
          quantity: item.quantity,
          price: item.price,
          type: item.isDigital ? 'digital' : 'physique',
          productType: sanitizeString(item.productType, 50),
          isSupport: item.isSupport ? 'true' : 'false',
          size: item.size,
        }))),
        hasDigital: String(cartHasDigitalItem),
        hasPhysical: String(cartHasPhysical),
        cgv_accepted: "true",
        cgv_accepted_at: legal?.acceptedAt ? sanitizeString(legal.acceptedAt, 40) : new Date().toISOString(),
        digital_waiver: cartHasDigitalItem ? "true" : "false",
        type_livraison: cartHasPhysical ? 'physique' : 'digital',
        cout_livraison: String(shippingCost),
        poids_kg: String(poidsKg),
        shipping_type: sanitizeString(shipping?.type, 50) || 'standard',
      },
    });

    return NextResponse.json({ url: session.url, sessionId: session.id, metadata: session.metadata });
  } catch (err: unknown) {
    if (err instanceof CartPricingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Stripe Checkout error:", err);
    const message = err instanceof Error ? err.message : "Erreur Stripe";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
