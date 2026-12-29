/**
 * Enregistrement des dons (Stripe carte + FedaPay mobile money).
 *
 * Avant ce module, un don payé ne créait AUCUNE fiche : soit une commande
 * fantôme (Stripe), soit rien (FedaPay). Chaque don payé crée maintenant
 * une fiche `dons` complète (identité, adresse, fréquence, moyen de paiement,
 * montant en euros et en XOF) utilisable pour le reçu fiscal annuel.
 */
import { strapiUrl, strapiHeaders, sanitizeString } from "@/lib/order-fulfillment";
import { sendTransactionalEmail } from "@/lib/mailer";
import { buildDonationThankYou } from "@/lib/donation-email";
import { buildDonationReceiptPdf, donationReceiptFileName } from "@/lib/don-receipt";
import {
  buildVerificationCode,
  formatVerificationCode,
} from "@/lib/receipt-verification";

export type DonationContext = {
  transactionId: string;
  provider: "stripe" | "fedapay";
  /** Montant en euros (référence fiscale). */
  montantEur: number;
  /** Montant débité en XOF (FedaPay), si applicable. */
  montantXof?: number;
  frequence: "ponctuel" | "mensuel";
  email: string;
  prenom?: string;
  nom?: string;
  telephone?: string;
  adresse?: string;
  code_postal?: string;
  ville?: string;
  pays?: string;
  message?: string;
  newsletter?: boolean;
  anonyme?: boolean;
};

export type DonationResult = {
  don: any;
  created: boolean;
  receiptNumber: string | null;
  emailSent: boolean;
};

export async function findDonByTransactionId(transactionId: string) {
  try {
    const res = await fetch(
      `${strapiUrl}/api/dons?filters[transaction_id][$eq]=${encodeURIComponent(transactionId)}&pagination[pageSize]=1`,
      { headers: strapiHeaders(), cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.[0] || null;
  } catch (err) {
    console.error("[Dons] Erreur idempotence:", err);
    return null;
  }
}

function buildReceiptNumber(id: number | string, date: Date): string {
  const year = date.getUTCFullYear();
  const numeric = typeof id === "number" ? id : Number.parseInt(String(id).replace(/\D/g, ""), 10);
  const sequence = Number.isFinite(numeric) ? String(numeric).padStart(5, "0") : String(id);
  return `TI-${year}-${sequence}`;
}

/**
 * Crée la fiche don (idempotent sur transaction_id), attribue un numéro de
 * reçu et envoie le mail de remerciement éditable.
 */
export async function createDonation(ctx: DonationContext): Promise<DonationResult | null> {
  let existing = await findDonByTransactionId(ctx.transactionId);
  if (!existing) {
    // Deux événements Stripe pour un même paiement (session + PaymentIntent)
    // arrivent à quelques centaines de millisecondes d'intervalle : la seconde
    // recherche évite d'ouvrir deux fiches et deux numéros de reçu.
    await new Promise((resolve) => setTimeout(resolve, 600));
    existing = await findDonByTransactionId(ctx.transactionId);
  }
  if (existing) {
    console.log(`[Dons] Don déjà enregistré pour ${ctx.transactionId}`);
    return {
      don: existing,
      created: false,
      receiptNumber: existing.numero_recu || null,
      emailSent: existing.recu_envoye === true,
    };
  }

  const now = new Date();
  const prenom = sanitizeString(ctx.prenom, 100);
  const nom = sanitizeString(ctx.nom, 100) || "Donateur";
  const email = sanitizeString(ctx.email, 160);

  if (!email) {
    console.error(`[Dons] Don ${ctx.transactionId} sans e-mail : fiche créée sans reçu possible`);
  }

  const payload = {
    data: {
      nom,
      prenom,
      email: email || `don-${ctx.transactionId}@takainside.org`,
      telephone: sanitizeString(ctx.telephone, 40),
      adresse: sanitizeString(ctx.adresse, 200),
      code_postal: sanitizeString(ctx.code_postal, 20),
      ville: sanitizeString(ctx.ville, 120),
      pays: sanitizeString(ctx.pays, 60) || "FR",
      montant: ctx.montantEur,
      devise: "EUR",
      montant_xof: ctx.montantXof ?? null,
      frequence: ctx.frequence,
      methode_paiement: ctx.provider,
      transaction_id: ctx.transactionId,
      date_don: now.toISOString(),
      statut: "recu",
      message: sanitizeString(ctx.message, 1000),
      newsletter: ctx.newsletter === true,
      anonyme: ctx.anonyme === true,
      recu_envoye: false,
    },
  };

  let don: any;
  try {
    const res = await fetch(`${strapiUrl}/api/dons`, {
      method: "POST",
      headers: strapiHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Strapi ${res.status} — ${detail.slice(0, 300)}`);
    }
    const json = await res.json();
    don = json.data;
  } catch (err) {
    console.error("[Dons] Création impossible:", err);
    return null;
  }

  const documentId = don?.documentId || don?.id;
  const receiptNumber = buildReceiptNumber(don?.id ?? documentId ?? ctx.transactionId, now);

  // Numéro de reçu stocké : c'est la référence que Sam retrouvera dans le
  // récapitulatif annuel des dons (Cerfa / déclaration demarches-simplifiees).
  try {
    await fetch(`${strapiUrl}/api/dons/${documentId}`, {
      method: "PUT",
      headers: strapiHeaders(),
      body: JSON.stringify({ data: { numero_recu: receiptNumber } }),
    });
  } catch (err) {
    console.warn("[Dons] Numéro de reçu non persisté:", err);
  }

  const emailSent = email ? await sendDonationThankYou(ctx, receiptNumber) : false;

  if (emailSent) {
    try {
      await fetch(`${strapiUrl}/api/dons/${documentId}`, {
        method: "PUT",
        headers: strapiHeaders(),
        body: JSON.stringify({ data: { recu_envoye: true } }),
      });
    } catch (err) {
      console.warn("[Dons] Statut d'envoi non persisté:", err);
    }
  }

  return { don, created: true, receiptNumber, emailSent };
}

/**
 * Code de contrôle imprimé sur le reçu. Si le secret de vérification manque, le
 * reçu part quand même — sans le code, plutôt que pas de reçu du tout.
 */
function verificationCode(receiptNumber: string, montantEur: number): string | null {
  try {
    return formatVerificationCode(buildVerificationCode(receiptNumber, montantEur));
  } catch (err) {
    console.warn("[Dons] Code de vérification indisponible:", err);
    return null;
  }
}

/** PDF du reçu fiscal, en pièce jointe du mail de remerciement. */
function buildReceiptAttachment(ctx: DonationContext, receiptNumber: string) {
  try {
    const nom = [sanitizeString(ctx.prenom, 60), sanitizeString(ctx.nom, 80)].filter(Boolean).join(" ").trim();
    // Mention Cerfa : adresse postale du donateur, composée des champs disponibles.
    const adresse = [
      sanitizeString(ctx.adresse, 120),
      [sanitizeString(ctx.code_postal, 12), sanitizeString(ctx.ville, 80)].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", ");
    const pdf = buildDonationReceiptPdf({
      numero: receiptNumber,
      date: new Date(),
      dateDelivrance: new Date(),
      donateurNom: nom || sanitizeString(ctx.email, 120),
      donateurEmail: sanitizeString(ctx.email, 160),
      donateurAdresse: adresse || null,
      pays: sanitizeString(ctx.pays, 60) || null,
      montantEur: ctx.montantEur,
      // La contre-valeur FCFA n'a de sens que si le don a été réglé en Mobile Money.
      montantXof: ctx.provider === "fedapay" ? ctx.montantXof ?? null : null,
      methode: ctx.provider === "fedapay" ? "Mobile Money (FedaPay)" : "Carte bancaire (Stripe)",
      frequence: ctx.frequence === "mensuel" ? "Mensuel" : "Ponctuel",
      reference: ctx.transactionId.replace(/^stripe_don_|^fedapay_/, ""),
      codeVerification: verificationCode(receiptNumber, ctx.montantEur),
    });
    return {
      filename: donationReceiptFileName(receiptNumber),
      content: Buffer.from(pdf).toString("base64"),
      contentType: "application/pdf",
    };
  } catch (err) {
    console.error("[Dons] Génération du reçu PDF impossible:", err);
    return null;
  }
}

async function sendDonationThankYou(ctx: DonationContext, receiptNumber: string): Promise<boolean> {
  const montant = ctx.montantEur.toFixed(2).replace(".", ",");
  const built = await buildDonationThankYou({
    prenom: sanitizeString(ctx.prenom, 100) || sanitizeString(ctx.nom, 100) || "cher donateur",
    nom: sanitizeString(ctx.nom, 100),
    email: ctx.email,
    montant: `${montant} €`,
    montant_xof: ctx.montantXof ? `${Math.round(ctx.montantXof).toLocaleString("fr-FR")} FCFA` : "",
    frequence: ctx.frequence === "mensuel" ? "Mensuel" : "Ponctuel",
    date: new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }),
    methode: ctx.provider === "fedapay" ? "Mobile Money (FedaPay)" : "Carte bancaire (Stripe)",
    numero_recu: receiptNumber,
    lien_site: "",
    lien_projets: "",
  });

  console.log(
    `[Dons] Mail de remerciement ${built.usedCmsTemplate ? "édité dans Strapi" : "par défaut (CMS indisponible)"} → ${ctx.email}`
  );

  // Reçu fiscal en pièce jointe : un numéro dans le corps du mail ne permet pas
  // au donateur de justifier sa réduction d'impôt.
  const receipt = buildReceiptAttachment(ctx, receiptNumber);

  return sendTransactionalEmail({
    to: ctx.email,
    subject: built.subject,
    text: built.text + (receipt ? "\n\nVotre reçu fiscal est joint à cet e-mail (PDF)." : ""),
    html: built.html,
    ...(receipt ? { attachments: [receipt] } : {}),
  });
}
