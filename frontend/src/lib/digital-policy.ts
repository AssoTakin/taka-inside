/**
 * Politique de livraison des contenus numériques.
 *
 * Source unique : les e-mails transactionnels, la page de téléchargement, le
 * reçu PDF et les CGV doivent tous lire ces constantes.
 *
 * Modèle retenu : plus de plafond de téléchargements. Le lien personnel reste
 * actif DOWNLOAD_TTL_DAYS jours, le téléchargement est **reprenable** (HTTP
 * Range) en cas de coupure, et le lien est **désactivé dès qu'un téléchargement
 * est arrivé à son terme** (couverture complète du fichier vérifiée côté
 * serveur).
 */
/** Types de produits vendus en numérique (livraison par lien, renonciation à la rétractation). */
export const DIGITAL_PRODUCT_TYPES = ["digital", "album", "single"] as const;

export function isDigitalProductType(type: unknown): boolean {
  return DIGITAL_PRODUCT_TYPES.includes(String(type) as (typeof DIGITAL_PRODUCT_TYPES)[number]);
}

/** Durée de vie du lien personnel, en jours. */
export const DOWNLOAD_TTL_DAYS = 7;

/** Phrase courte pour les e-mails texte. */
export function downloadPolicySentence(): string {
  return `Ce lien personnel est valable ${DOWNLOAD_TTL_DAYS} jours : le téléchargement reprend automatiquement après une coupure, puis le lien se désactive une fois le fichier entièrement récupéré.`;
}

/** Mention compacte pour les e-mails HTML. */
export function downloadPolicyShort(): string {
  return `Lien personnel valable ${DOWNLOAD_TTL_DAYS} jours, reprenable après une coupure ; désactivé dès que le téléchargement est complet.`;
}

/** Mise en avant sur la page de téléchargement. */
export function downloadPolicyDetails(): string[] {
  return [
    `Le lien est personnel et non transférable.`,
    `Il reste valable ${DOWNLOAD_TTL_DAYS} jours tant que le téléchargement n'est pas terminé.`,
    `Une coupure de connexion n'interrompt rien : le téléchargement reprend là où il s'est arrêté.`,
    `Dès que le fichier est entièrement récupéré, le lien se désactive définitivement.`,
  ];
}
