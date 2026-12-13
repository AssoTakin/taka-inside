/**
 * Calcul des frais de livraison — source unique de vérité.
 *
 * Utilisé par :
 *  - `app/api/livraison/calcul/route.ts` (affichage du panier)
 *  - `app/api/create-checkout-session/route.ts` (montant réellement débité, Stripe)
 *  - `app/api/fedapay/create-transaction/route.ts` (montant réellement débité, FedaPay)
 *
 * Le montant facturé ne dépend donc jamais de la valeur envoyée par le navigateur :
 * le client affiche ce que cette fonction calcule, le serveur refacture la même chose.
 */

const STRAPI_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  process.env.STRAPI_API_URL ||
  "https://taka-inside-production.up.railway.app";
const STRAPI_TOKEN = process.env.STRAPI_API_TOKEN;

const TIMEOUT_MS = 8000;
const XOF_TO_EUR = 1 / 655.957;

/** Poids forfaitaire par article physique, aligné sur `estimateWeight()` du checkout. */
export const WEIGHT_PER_PHYSICAL_ITEM_KG = 0.3;
/** Coefficient appliqué par l'interface pour l'option Express. */
export const EXPRESS_FACTOR = 1.8;

const COUNTRY_ALIASES: Record<string, string[]> = {
  FR: ["FR", "France"],
  France: ["FR", "France"],
  BE: ["BE", "Belgique"],
  Belgique: ["BE", "Belgique"],
  CH: ["CH", "Suisse"],
  Suisse: ["CH", "Suisse"],
  CA: ["CA", "Canada"],
  Canada: ["CA", "Canada"],
  BJ: ["BJ", "Benin"],
  Benin: ["BJ", "Benin"],
  NG: ["NG", "Nigeria"],
  Nigeria: ["NG", "Nigeria"],
  TG: ["TG", "Togo"],
  Togo: ["TG", "Togo"],
  GH: ["GH", "Ghana"],
  Ghana: ["GH", "Ghana"],
  CI: ["CI", "Cote d'Ivoire"],
  "Cote d'Ivoire": ["CI", "Cote d'Ivoire"],
  OTHER: ["OTHER", "Autre"],
  Autre: ["OTHER", "Autre"],
};

const FALLBACK: Record<string, { base: number; kg: number; days: number }> = {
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

export interface ShippingQuote {
  pays: string;
  /** "standard" ou "express" */
  type: string;
  weightKg: number;
  /** Montant en euros */
  cost: number;
  days: number;
  source: "strapi" | "fallback";
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

async function strapiStandardCost(
  pays: string
): Promise<{ base: number; perKg: number; days: number } | null> {
  const codes = COUNTRY_ALIASES[pays] || [pays];
  const filters = codes
    .map((c, i) => `filters[$or][${i}][code_pays][$eqi]=${encodeURIComponent(c)}`)
    .join("&");
  const url =
    `${STRAPI_URL}/api/zone-livraisons?${filters}` +
    `&filters[type_livraison][$eq]=standard&filters[actif][$eq]=true&pagination[pageSize]=1`;

  try {
    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error("[Livraison] Strapi error:", res.status);
      return null;
    }
    const data = (await res.json()) as { data?: Array<Record<string, unknown>> };
    const first = data.data?.[0];
    if (!first) return null;
    const attrs = (first.attributes ?? first) as Record<string, unknown>;
    const base = Number(attrs.cout_base || 0);
    const perKg = Number(attrs.cout_par_kg || 0);
    if (!base && !perKg) return null;
    return { base, perKg, days: Number(attrs.delai_estime_jours) || 7 };
  } catch (err) {
    console.error("[Livraison] Strapi unreachable:", err);
    return null;
  }
}

/**
 * Frais de livraison en euros pour un pays et un poids.
 * `cost` est le tarif standard ; l'appelant applique `EXPRESS_FACTOR` s'il facture l'express.
 */
export async function computeShipping(params: {
  pays?: string | null;
  type?: string | null;
  weightKg?: number | null;
}): Promise<ShippingQuote> {
  const pays = (params.pays || "FR").trim() || "FR";
  const weightKg = Math.max(WEIGHT_PER_PHYSICAL_ITEM_KG, Number(params.weightKg) || 0);
  const zone = await strapiStandardCost(pays);

  let standard: number;
  let days: number;
  let source: "strapi" | "fallback";

  if (zone) {
    // Les tarifs Strapi sont en XOF : forfait + part au kilo, convertis en euros.
    standard = round2((zone.base + zone.perKg * weightKg) * XOF_TO_EUR);
    days = zone.days;
    source = "strapi";
  } else {
    const tarif = FALLBACK[pays] || FALLBACK.OTHER;
    standard = round2(tarif.base + tarif.kg * weightKg);
    days = tarif.days;
    source = "fallback";
  }

  const type = params.type === "express" ? "express" : "standard";
  const cost = type === "express" ? round2(standard * EXPRESS_FACTOR) : standard;

  return { pays, type, weightKg, cost, days, source };
}

/** Poids estimé d'un panier : 0,3 kg par article physique, minimum 0,3 kg. */
export function estimateCartWeight(physicalQuantity: number): number {
  return Math.max(WEIGHT_PER_PHYSICAL_ITEM_KG, physicalQuantity * WEIGHT_PER_PHYSICAL_ITEM_KG);
}
