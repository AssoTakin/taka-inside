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
 * Les paramètres (poids forfaitaire, coefficient express, pays, tarifs de repli)
 * vivent dans `src/config/shipping.ts`, partagés avec la page de commande.
 */

import {
  COUNTRY_ALIASES,
  DEFAULT_COUNTRY,
  EXPRESS_FACTOR,
  FALLBACK_RATES,
  WEIGHT_PER_PHYSICAL_ITEM_KG,
  estimateCartWeight,
  expressDays,
} from "@/config/shipping";

export { WEIGHT_PER_PHYSICAL_ITEM_KG, EXPRESS_FACTOR, estimateCartWeight };

const STRAPI_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  process.env.STRAPI_API_URL ||
  "https://taka-inside-production.up.railway.app";
const STRAPI_TOKEN = process.env.STRAPI_API_TOKEN;

const TIMEOUT_MS = 8000;
const XOF_TO_EUR = 1 / 655.957;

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

export interface ShippingOptions {
  standard: ShippingQuote;
  express: ShippingQuote;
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

/** Tarif standard (avant option express) pour un pays et un poids. */
async function standardQuote(
  pays: string,
  weightKg: number
): Promise<{ cost: number; days: number; source: "strapi" | "fallback" }> {
  const zone = await strapiStandardCost(pays);

  if (zone) {
    // Les tarifs Strapi sont en XOF : forfait + part au kilo, convertis en euros.
    return {
      cost: round2((zone.base + zone.perKg * weightKg) * XOF_TO_EUR),
      days: zone.days,
      source: "strapi",
    };
  }

  const tarif = FALLBACK_RATES[pays] || FALLBACK_RATES.OTHER;
  return {
    cost: round2(tarif.base + tarif.kg * weightKg),
    days: tarif.days,
    source: "fallback",
  };
}

export async function computeShipping(params: {
  pays?: string | null;
  type?: string | null;
  weightKg?: number | null;
}): Promise<ShippingQuote> {
  const pays = (params.pays || DEFAULT_COUNTRY).trim() || DEFAULT_COUNTRY;
  const weightKg = Math.max(WEIGHT_PER_PHYSICAL_ITEM_KG, Number(params.weightKg) || 0);
  const standard = await standardQuote(pays, weightKg);
  const type = params.type === "express" ? "express" : "standard";

  return {
    pays,
    type,
    weightKg,
    cost: type === "express" ? round2(standard.cost * EXPRESS_FACTOR) : standard.cost,
    days: type === "express" ? expressDays(standard.days) : standard.days,
    source: standard.source,
  };
}

/**
 * Les deux modes en une seule lecture du CMS : la page de commande affiche
 * exactement ce que le serveur facturera pour l'option choisie.
 */
export async function computeShippingOptions(params: {
  pays?: string | null;
  weightKg?: number | null;
}): Promise<ShippingOptions> {
  const pays = (params.pays || DEFAULT_COUNTRY).trim() || DEFAULT_COUNTRY;
  const weightKg = Math.max(WEIGHT_PER_PHYSICAL_ITEM_KG, Number(params.weightKg) || 0);
  const standard = await standardQuote(pays, weightKg);

  return {
    standard: {
      pays,
      type: "standard",
      weightKg,
      cost: standard.cost,
      days: standard.days,
      source: standard.source,
    },
    express: {
      pays,
      type: "express",
      weightKg,
      cost: round2(standard.cost * EXPRESS_FACTOR),
      days: expressDays(standard.days),
      source: standard.source,
    },
    source: standard.source,
  };
}


