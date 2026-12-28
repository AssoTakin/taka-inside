/**
 * Mail de remerciement après un don.
 *
 * Le contenu (objet, texte, mise en forme, bouton, signature) vient du CMS
 * Strapi (`email-template` clé « don-merci »). Ce module ne fait que :
 *  1. charger le modèle (ou un repli codé en dur),
 *  2. substituer les variables ({{prenom}}, {{montant}}…),
 *  3. envelopper le tout dans la coquille e-mail de la marque.
 *
 * Modifier le texte du remerciement ne demande donc AUCUN redéploiement.
 */
import { getEmailTemplate, type CmsEmailTemplate } from "@/lib/cms-email-template";
import { blocksToHtml, blocksToText } from "@/lib/rich-blocks";
import { emailShell, EMAIL_BRAND } from "@/lib/email-templates";
import { appUrl } from "@/lib/mailer";

export type DonationEmailVars = {
  prenom: string;
  nom: string;
  email: string;
  montant: string;
  montant_xof: string;
  frequence: string;
  date: string;
  methode: string;
  numero_recu: string;
  lien_site: string;
  lien_projets: string;
};

const FALLBACK_TEMPLATE: CmsEmailTemplate = {
  cle: "don-merci",
  objet: "Merci pour votre don 💛",
  preheader: "Votre soutien fait vivre la culture béninoise",
  titre: "Merci {{prenom}} !",
  corps: [
    {
      type: "paragraph",
      children: [
        {
          type: "text",
          text: "Nous avons bien reçu votre don de {{montant}} le {{date}}. Merci du fond du cœur : c'est ce soutien qui permet à Taka Inside de produire, accompagner et diffuser les artistes béninois.",
        },
      ],
    },
    {
      type: "paragraph",
      children: [
        {
          type: "text",
          text: "Concrètement, votre contribution finance les projets culturels de l'association : enregistrements, clips, ateliers et diffusion sur MIB Radio.",
        },
      ],
    },
  ],
  boutonTexte: "Découvrir nos projets",
  boutonUrl: "/projets",
  signature: "L'équipe Taka Inside — L'Art au Service de l'Humain",
};

export type BuiltDonationEmail = {
  subject: string;
  html: string;
  text: string;
  usedCmsTemplate: boolean;
};

export async function buildDonationThankYou(
  vars: DonationEmailVars
): Promise<BuiltDonationEmail> {
  const cms = await getEmailTemplate("don-merci");
  const template = cms || FALLBACK_TEMPLATE;

  const map: Record<string, string> = {
    ...vars,
    lien_site: vars.lien_site || appUrl,
    lien_projets: vars.lien_projets || `${appUrl}/projets`,
  };

  const subject = substitute(template.objet, map).trim() || "Merci pour votre don";

  const heading = template.titre ? substitute(template.titre, map) : `Merci ${map.prenom || ""}`.trim();
  const preheader = template.preheader ? substitute(template.preheader, map) : undefined;

  const bodyHtml = blocksToHtml(template.corps, map);

  const ctaHtml =
    template.boutonTexte && template.boutonUrl
      ? `<div style="margin:26px 0;text-align:center;">
          <a href="${escapeAttr(resolveUrl(substitute(template.boutonUrl, map)))}" style="display:inline-block;background:#0A0A0A;color:#FFFFFF;padding:14px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">${escapeHtml(
            substitute(template.boutonTexte, map)
          )}</a>
        </div>`
      : "";

  const signatureHtml = template.signature
    ? `<p style="margin:24px 0 0;font-size:14px;color:#6B7280;white-space:pre-line;">${escapeHtml(
        substitute(template.signature, map)
      )}</p>`
    : "";

  const receiptHtml = map.numero_recu
    ? `<p style="margin:18px 0 0;font-size:12px;color:#6B7280;">Référence de votre don : <strong>${escapeHtml(
        map.numero_recu
      )}</strong> — votre <strong>reçu fiscal</strong> est joint à cet e-mail au format PDF. Conservez-le pour votre déclaration de revenus.</p>`
    : "";

  const html = emailShell({
    title: subject,
    heading: escapeHtml(heading),
    preheader: preheader ? escapeHtml(preheader) : undefined,
    content: `${bodyHtml}${ctaHtml}${receiptHtml}${signatureHtml}`,
  });

  const text = [
    heading,
    "",
    blocksToText(template.corps, map),
    template.boutonTexte && template.boutonUrl
      ? `\n${substitute(template.boutonTexte, map)} : ${resolveUrl(substitute(template.boutonUrl, map))}`
      : "",
    map.numero_recu
      ? `\nRéférence de votre don : ${map.numero_recu}\nVotre reçu fiscal (PDF) est joint à cet e-mail : conservez-le pour votre déclaration de revenus.`
      : "",
    template.signature ? `\n${substitute(template.signature, map)}` : "",
    `\n${EMAIL_BRAND} — ${appUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text, usedCmsTemplate: Boolean(cms) };
}

function substitute(text: string, map: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key: string) => map[key] ?? "");
}

function resolveUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/")) return `${appUrl}${url}`;
  return `${appUrl}/${url}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/\s+/g, "%20");
}
