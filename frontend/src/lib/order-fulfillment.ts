/**
 * Création des commandes boutique — source unique pour Stripe et FedaPay.
 *
 * Avant ce module, la création de commande vivait dans le webhook Stripe :
 * le flux FedaPay, lui, n'enregistrait aucune commande (paiement encaissé,
 * rien de livré). Toute évolution doit désormais toucher ce fichier seul.
 */
import { downloadPolicySentence, isDigitalProductType } from "@/lib/digital-policy";
import { orderEmailHtml, orderEmailSubject } from "@/lib/email-templates";
import { sendTransactionalEmail, appUrl } from "@/lib/mailer";

export const strapiUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || "http://localhost:1337";
const strapiToken = process.env.STRAPI_API_TOKEN;

export function strapiHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(strapiToken ? { Authorization: `Bearer ${strapiToken}` } : {}),
  };
}

export function sanitizeString(str: unknown, maxLength = 200): string {
  if (!str || typeof str !== "string") return "";
  return str.trim().slice(0, maxLength).replace(/[<>]/g, "");
}

export function parseProduits(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function generateDownloadToken() {
  return {
    token: crypto.randomUUID(),
    expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

export async function findOrderByTransactionId(transactionId: string) {
  try {
    const res = await fetch(
      `${strapiUrl}/api/commandes?filters[transaction_id][$eq]=${encodeURIComponent(transactionId)}&pagination[pageSize]=1`,
      { headers: strapiHeaders(), cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.[0] || null;
  } catch (err) {
    console.error("[Commandes] Erreur idempotence:", err);
    return null;
  }
}

export async function createOrder(payload: unknown, transactionId: string) {
  const res = await fetch(`${strapiUrl}/api/commandes`, {
    method: "POST",
    headers: strapiHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      `Erreur création commande: ${(err as any)?.error?.message || res.statusText}`
    );
  }

  const data = await res.json();
  console.log(`[Commandes] Commande créée: ${data.data?.id} pour ${transactionId}`);
  return data.data;
}

/** Contexte normalisé, indépendant du prestataire de paiement. */
export type OrderContext = {
  transactionId: string;
  methode: "stripe" | "fedapay";
  methodeLabel: string;
  eventId?: string;
  email: string;
  prenom?: string;
  nom?: string;
  nomClient?: string;
  telephone?: string;
  adresse?: string;
  ville?: string;
  code_postal?: string;
  pays?: string;
  produits: any[];
  /** Montant payé en euros (référence pour les factures). */
  total: number;
  /** Montant effectivement débité en devise locale, le cas échéant. */
  montantPayeLocal?: number;
  deviseLocale?: string;
  coutLivraison?: number;
  poidsKg?: number;
  shippingType?: string;
  typeLivraison?: string;
  needsInvoice?: boolean;
  adresseFacturation?: {
    ligne1: string;
    ligne2?: string;
    ville: string;
    code_postal: string;
    pays: string;
  } | null;
};

export function hasDigitalInContext(ctx: OrderContext): boolean {
  return (
    (ctx.produits || []).some((p) => isDigitalProductType(p?.type)) ||
    ctx.typeLivraison === "numerique"
  );
}

/**
 * Crée la commande (idempotent sur transaction_id) puis envoie l'e-mail.
 * Renvoie la commande existante si le paiement a déjà été traité.
 */
export async function fulfilOrder(ctx: OrderContext): Promise<{ order: any; created: boolean }> {
  const existing = await findOrderByTransactionId(ctx.transactionId);
  if (existing) {
    console.log(`[Commandes] Commande déjà existante pour ${ctx.transactionId}`);
    return { order: existing, created: false };
  }

  const cartHasPhysical = (ctx.produits || []).some((p) => !isDigitalProductType(p?.type));
  const needsInvoice = ctx.needsInvoice === true || cartHasPhysical;
  const hasDigital = hasDigitalInContext(ctx);

  const { token, expiration } = hasDigital
    ? generateDownloadToken()
    : { token: null, expiration: null };

  const nomComplet = `${sanitizeString(ctx.prenom, 100)} ${sanitizeString(ctx.nom, 100)}`.trim();
  const nomClient = nomComplet || sanitizeString(ctx.nomClient, 200) || "Client";

  const adresse = sanitizeString(ctx.adresse, 200) || (needsInvoice ? "" : "N/A — Contenu digital");
  const ville = sanitizeString(ctx.ville, 100) || (needsInvoice ? "" : "N/A");
  const code_postal = sanitizeString(ctx.code_postal, 20) || (needsInvoice ? "" : "N/A");
  const pays = sanitizeString(ctx.pays, 50) || "FR";
  const rawTypeLivraison = ctx.typeLivraison || (cartHasPhysical ? "physique" : "numerique");
  const type_livraison = rawTypeLivraison === "digital" ? "numerique" : rawTypeLivraison;

  const payload = {
    data: {
      nomClient,
      email: sanitizeString(ctx.email, 100),
      telephone: sanitizeString(ctx.telephone, 100),
      adresse,
      ville,
      code_postal,
      pays,
      cout_livraison: Number(ctx.coutLivraison) || 0,
      poids_kg: Number(ctx.poidsKg) || 0,
      shipping_type: sanitizeString(ctx.shippingType, 50) || "standard",
      produits: ctx.produits,
      total: ctx.total,
      montant_paye: ctx.montantPayeLocal ?? ctx.total,
      methode_paiement: ctx.methode,
      transaction_id: ctx.transactionId,
      statut: "paye",
      token_telechargement: token,
      date_expiration_telechargement: expiration,
      nombre_telechargements: 0,
      stripe_event_id: ctx.methode === "stripe" ? ctx.eventId || "" : "",
      needs_invoice: needsInvoice,
      adresse_facturation: needsInvoice
        ? ctx.adresseFacturation || {
            ligne1: adresse,
            ligne2: "",
            ville: ville === "N/A" ? "" : ville,
            code_postal: code_postal === "N/A" ? "" : code_postal,
            pays,
          }
        : null,
    },
  };

  const order = await createOrder(payload, ctx.transactionId);

  await sendOrderConfirmationEmail({
    email: payload.data.email,
    nomClient,
    commande: order,
    token,
    needsInvoice,
    produits: ctx.produits,
    total: ctx.total,
    methode: ctx.methodeLabel,
    typeLivraison: type_livraison,
  });

  return { order, created: true };
}

export async function sendOrderConfirmationEmail(props: {
  email: string;
  nomClient: string;
  commande: any;
  token: string | null;
  needsInvoice: boolean;
  produits: any[];
  total: number;
  methode: string;
  typeLivraison: string;
  introHtml?: string;
  introText?: string;
}) {
  const { email, nomClient, commande, token, needsInvoice, produits, total, methode } = props;
  if (!email) {
    console.log("[Email] Pas d'email client — pas d'envoi");
    return false;
  }

  const orderId = commande?.id || "N/A";
  const orderNumber = String(orderId).slice(-6).toUpperCase();

  const produitsList = produits
    .map(
      (p) =>
        `• ${sanitizeString(p.name, 100)} × ${p.quantity} — ${(p.price * p.quantity)
          .toFixed(2)
          .replace(".", ",")} €`
    )
    .join("\n");

  const digitalProducts = produits.filter((p) => isDigitalProductType(p.type));
  const physicalProducts = produits.filter((p) => !isDigitalProductType(p.type));

  const subject = orderEmailSubject(needsInvoice, orderNumber);

  let body = `${props.introText ? `${props.introText}\n\n` : ""}Bonjour ${nomClient},

${needsInvoice ? "🧾 FACTURE" : "📧 CONFIRMATION"} — Commande #${orderNumber}

Produits :
${produitsList}

Total : ${total.toFixed(2).replace(".", ",")} €
Moyen de paiement : ${methode}
`;

  if (digitalProducts.length > 0) {
    body += `\n🎵 Téléchargement\n`;
    digitalProducts.forEach((p) => {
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
Votre facture complète est disponible dans votre espace commande :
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
    introHtml: props.introHtml,
  });

  return sendTransactionalEmail({ to: email, subject, text: body, html });
}
