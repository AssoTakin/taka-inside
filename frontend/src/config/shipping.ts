/**
 * Paramètres de livraison — un seul endroit pour les régler.
 *
 * `shipping.ts` (calcul serveur) et la page de commande lisent ce fichier :
 * le poids forfaitaire, le coefficient express et les pays proposés ne
 * peuvent donc plus diverger entre l'affichage et le montant débité.
 *
 * Les tarifs réels viennent de Strapi (`zone-livraisons`, en XOF). Les
 * montants ci-dessous ne servent que de repli si le CMS est indisponible.
 */

/** Poids forfaitaire par article physique (kg). */
export const WEIGHT_PER_PHYSICAL_ITEM_KG = 0.3;

/** Coefficient appliqué au tarif standard pour l'option express. */
export const EXPRESS_FACTOR = 1.8;

/** Délai express : moitié du délai standard, arrondi au jour supérieur. */
export function expressDays(standardDays: number): number {
  return Math.max(1, Math.round(standardDays / 2));
}

/** Poids estimé d'un panier : 0,3 kg par article physique, minimum 0,3 kg. */
export function estimateCartWeight(physicalQuantity: number): number {
  return Math.max(WEIGHT_PER_PHYSICAL_ITEM_KG, physicalQuantity * WEIGHT_PER_PHYSICAL_ITEM_KG);
}

/** Pays proposés à la commande (code ISO + libellé). */
export const SHIPPING_COUNTRIES = [
  { code: "FR", label: "France" },
  { code: "BE", label: "Belgique" },
  { code: "CH", label: "Suisse" },
  { code: "CA", label: "Canada" },
  { code: "BJ", label: "Bénin" },
  { code: "CI", label: "Côte d'Ivoire" },
  { code: "TG", label: "Togo" },
  { code: "OTHER", label: "Autre" },
] as const;

export const DEFAULT_COUNTRY = "FR";

/** Alias acceptés pour un même pays (codes, libellés accentués ou non). */
export const COUNTRY_ALIASES: Record<string, string[]> = {
  FR: ["FR", "France"],
  France: ["FR", "France"],
  BE: ["BE", "Belgique"],
  Belgique: ["BE", "Belgique"],
  CH: ["CH", "Suisse"],
  Suisse: ["CH", "Suisse"],
  CA: ["CA", "Canada"],
  Canada: ["CA", "Canada"],
  BJ: ["BJ", "Benin", "Bénin"],
  Benin: ["BJ", "Benin", "Bénin"],
  Bénin: ["BJ", "Benin", "Bénin"],
  NG: ["NG", "Nigeria"],
  Nigeria: ["NG", "Nigeria"],
  TG: ["TG", "Togo"],
  Togo: ["TG", "Togo"],
  GH: ["GH", "Ghana"],
  Ghana: ["GH", "Ghana"],
  CI: ["CI", "Cote d'Ivoire", "Côte d'Ivoire"],
  "Cote d'Ivoire": ["CI", "Cote d'Ivoire", "Côte d'Ivoire"],
  "Côte d'Ivoire": ["CI", "Cote d'Ivoire", "Côte d'Ivoire"],
  OTHER: ["OTHER", "Autre"],
  Autre: ["OTHER", "Autre"],
};

/** Tarifs de repli en euros (base + part au kilo + délai indicatif). */
export const FALLBACK_RATES: Record<string, { base: number; kg: number; days: number }> = {
  FR: { base: 8, kg: 3, days: 5 },
  BE: { base: 9, kg: 3.5, days: 6 },
  CH: { base: 12, kg: 4, days: 6 },
  CA: { base: 15, kg: 5, days: 10 },
  BJ: { base: 1.5, kg: 0.8, days: 5 },
  NG: { base: 5, kg: 1.5, days: 7 },
  TG: { base: 2.5, kg: 1.2, days: 5 },
  GH: { base: 3, kg: 1.3, days: 6 },
  CI: { base: 4, kg: 1.4, days: 7 },
  OTHER: { base: 15, kg: 5, days: 14 },
};

/** Libellés des modes de livraison, partagés affichage / récapitulatif. */
export const SHIPPING_MODE_LABELS = {
  standard: { name: "Standard", description: "Remise sans signature" },
  express: { name: "Express", description: "Remise prioritaire" },
} as const;
