/**
 * Politique de livraison des contenus numériques.
 *
 * Source unique : les e-mails transactionnels, la page de téléchargement et la
 * génération des jetons de commande doivent tous lire ces constantes.
 * Toute modification ici doit être répercutée dans les CGV (7 jours).
 */
/** Types de produits vendus en numérique (livraison par lien, renonciation à la rétractation). */
export const DIGITAL_PRODUCT_TYPES = ["digital", "album", "single"] as const;

export function isDigitalProductType(type: unknown): boolean {
  return DIGITAL_PRODUCT_TYPES.includes(String(type) as (typeof DIGITAL_PRODUCT_TYPES)[number]);
}

export const DOWNLOAD_TTL_DAYS = 7;
export const MAX_DOWNLOADS = 3;

/** Phrase courte pour les e-mails texte. */
export function downloadPolicySentence(): string {
  return `Ce lien est valable ${DOWNLOAD_TTL_DAYS} jours et permet jusqu'à ${MAX_DOWNLOADS} téléchargements.`;
}

/** Mention compacte pour les e-mails HTML. */
export function downloadPolicyShort(): string {
  return `Lien valable ${DOWNLOAD_TTL_DAYS} jours, ${MAX_DOWNLOADS} téléchargements maximum.`;
}
