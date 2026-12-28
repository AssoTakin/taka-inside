/** Sujets, coquille HTML et corps des e-mails transactionnels Taka Inside. */
import { downloadPolicyShort } from "@/lib/digital-policy";

export const EMAIL_BRAND = "Taka Inside";

export function contactEmailSubject(sujet: string, nom: string): string {
  return `[Contact ${EMAIL_BRAND}] ${sujet} - ${nom}`;
}

export function orderEmailSubject(needsInvoice: boolean, orderNumber: string): string {
  return needsInvoice
    ? `✅ Facture ${EMAIL_BRAND} — Commande #${orderNumber}`
    : `✅ Confirmation d'achat — ${EMAIL_BRAND}`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function eur(value: number): string {
  return `${value.toFixed(2).replace(".", ",")} €`;
}

type ShellOptions = {
  title: string;
  heading: string;
  preheader?: string;
  content: string;
};

/** Coquille commune : bandeau noir, corps blanc, pied de page. */
export function emailShell({ title, heading, preheader, content }: ShellOptions): string {
  return `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#F5F3EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:white;">
      <div style="background:#0A0A0A;color:white;padding:24px;text-align:center;">
        <h1 style="margin:0;font-size:24px;">${heading}</h1>
        ${preheader ? `<p style="margin:8px 0 0;color:#9CA3AF;">${preheader}</p>` : ""}
      </div>
      <div style="padding:24px;">
        ${content}
      </div>
      <div style="padding:16px 24px;background:#F9FAFB;text-align:center;font-size:12px;color:#6B7280;">
        ${EMAIL_BRAND} — L'Art au Service de l'Humain
      </div>
    </div>
  </body>
</html>`;
}

export function contactEmailHtml(props: {
  nom: string;
  email: string;
  sujet: string;
  message: string;
}): string {
  const content = `
        <p style="font-size:16px;">Bonjour,</p>
        <p style="font-size:14px;color:#6B7280;">Nouveau message via le formulaire de contact.</p>
        <p><strong>Nom :</strong> ${escapeHtml(props.nom)}</p>
        <p><strong>Email :</strong> <a href="mailto:${escapeHtml(props.email)}">${escapeHtml(props.email)}</a></p>
        <p><strong>Sujet :</strong> ${escapeHtml(props.sujet)}</p>
        <hr style="border:none;border-top:1px solid #E5E7EB;margin:16px 0;">
        <pre style="white-space:pre-wrap;font-family:inherit;font-size:14px;">${escapeHtml(props.message)}</pre>`;
  return emailShell({
    title: contactEmailSubject(props.sujet, props.nom),
    heading: "✉️ Nouveau message",
    preheader: escapeHtml(props.nom),
    content,
  });
}

type OrderLine = { name: string; quantity: number; price: number };

export function orderEmailHtml(props: {
  nomClient: string;
  orderNumber: string;
  orderId: string;
  produits: OrderLine[];
  total: number;
  token: string | null;
  needsInvoice: boolean;
  digitalProducts: OrderLine[];
  physicalProducts: OrderLine[];
  methode: string;
  appUrl: string;
  /** Message libre édité dans Strapi (modèle « commande-merci »), inséré avant le récapitulatif. */
  introHtml?: string;
}): string {
  const { nomClient, orderNumber, orderId, produits, total, token, needsInvoice, digitalProducts, physicalProducts, methode, appUrl, introHtml } = props;

  const produitsRows = produits
    .map(
      (p) => `
    <tr>
      <td style="padding:12px;border-bottom:1px solid #E5E7EB;">${escapeHtml(String(p.name))}</td>
      <td style="padding:12px;border-bottom:1px solid #E5E7EB;text-align:center;">${p.quantity}</td>
      <td style="padding:12px;border-bottom:1px solid #E5E7EB;text-align:right;">${eur(p.price * p.quantity)}</td>
    </tr>`
    )
    .join("");

  const digitalBlock =
    digitalProducts.length > 0
      ? `
      <div style="background:#DCFCE7;border:1px solid #86EFAC;border-radius:12px;padding:20px;margin:24px 0;">
        <p style="margin:0 0 12px;font-weight:700;color:#166534;">🎵 Votre contenu digital est prêt</p>
        ${
          token
            ? `<a href="${appUrl}/telecharger/${token}" style="display:inline-block;background:#16A34A;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Télécharger maintenant →</a>
        <p style="margin:12px 0 0;font-size:12px;color:#15803D;">${downloadPolicyShort()}</p>
        <p style="margin:6px 0 0;font-size:12px;color:#15803D;">L'archive téléchargée contient votre fichier et votre reçu PDF.</p>`
            : '<p style="margin:0;font-size:14px;color:#15803D;">Votre lien de téléchargement sera disponible dans votre espace commande.</p>'
        }
      </div>`
      : "";

  const physicalBlock =
    physicalProducts.length > 0
      ? `
      <div style="background:#FEF9C3;border:1px solid #FDE047;border-radius:12px;padding:20px;margin:24px 0;">
        <p style="margin:0 0 8px;font-weight:700;color:#854D0E;">📦 Livraison en cours de préparation</p>
        <p style="margin:0;font-size:14px;color:#854D0E;">Votre commande sera préparée et expédiée sous 2-3 jours ouvrés. Vous recevrez un email avec le numéro de suivi.</p>
      </div>`
      : "";

  const invoiceBlock = needsInvoice
    ? `
      <div style="background:#0A0A0A;color:#F5F3EF;border-radius:12px;padding:20px;margin:24px 0;">
        <p style="margin:0 0 8px;font-weight:700;">🧾 Facture complète</p>
        <p style="margin:0;font-size:14px;color:#9CA3AF;">Votre facture légale est disponible dans votre espace commande : <a href="${appUrl}/commande/${orderId}" style="color:#E5B800;">Commande #${orderNumber}</a>.</p>
      </div>`
    : "";

  const content = `
        ${introHtml || ""}
        <p style="font-size:16px;">Bonjour ${escapeHtml(nomClient)},</p>
        <p style="font-size:14px;color:#6B7280;">Merci pour votre commande. Voici le récapitulatif :</p>

        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
          <thead>
            <tr style="background:#F3F4F6;">
              <th style="padding:12px;text-align:left;">Produit</th>
              <th style="padding:12px;text-align:center;">Qté</th>
              <th style="padding:12px;text-align:right;">Prix</th>
            </tr>
          </thead>
          <tbody>
            ${produitsRows}
          </tbody>
        </table>

        <div style="border-top:2px solid #E5E7EB;padding-top:16px;margin-top:16px;">
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;">
            <span>Total</span>
            <span>${eur(total)}</span>
          </div>
          <p style="margin:8px 0 0;font-size:12px;color:#6B7280;">Moyen de paiement : ${escapeHtml(methode)}</p>
        </div>

        ${digitalBlock}
        ${physicalBlock}
        ${invoiceBlock}

        <p style="margin-top:24px;font-size:14px;">
          Vous pouvez consulter votre commande à tout moment :<br>
          <a href="${appUrl}/commande/${orderId}" style="color:#16A34A;font-weight:600;">${appUrl}/commande/${orderId}</a>
        </p>

        <p style="margin-top:24px;font-size:14px;color:#6B7280;">
          Merci pour votre soutien !<br>
          <strong>L'équipe ${EMAIL_BRAND}</strong>
        </p>`;

  return emailShell({
    title: `${needsInvoice ? "Facture" : "Confirmation"} ${EMAIL_BRAND}`,
    heading: needsInvoice ? "🧾 Facture" : "✅ Confirmation",
    preheader: `Commande #${orderNumber}`,
    content,
  });
}
