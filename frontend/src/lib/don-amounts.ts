/** Montants de don : source Strapi `don-config`, repli local identique côté serveur et client. */
export type DonFrequency = "one-time" | "monthly";

export const FALLBACK_DON_AMOUNTS: Record<DonFrequency, number[]> = {
  "one-time": [10, 25, 50],
  monthly: [15, 50],
};

interface RawDonConfig {
  montant?: unknown;
  frequence?: unknown;
  actif?: unknown;
}

/** Normalise la réponse Strapi (`don-configs`) en grille de boutons. */
export function groupDonAmounts(raw: unknown): Record<DonFrequency, number[]> {
  const source = raw as { data?: unknown } | null;
  const list: RawDonConfig[] = Array.isArray(raw)
    ? (raw as RawDonConfig[])
    : Array.isArray(source?.data)
      ? (source.data as RawDonConfig[])
      : [];

  const next: Record<DonFrequency, number[]> = { "one-time": [], monthly: [] };
  for (const item of list) {
    if (item?.actif === false) continue;
    const value = Number(item?.montant);
    const freq: DonFrequency = item?.frequence === "monthly" ? "monthly" : "one-time";
    if (Number.isFinite(value) && value > 0) next[freq].push(value);
  }
  for (const freq of ["one-time", "monthly"] as DonFrequency[]) {
    next[freq] = [...new Set(next[freq])].sort((a, b) => a - b);
    if (next[freq].length === 0) next[freq] = FALLBACK_DON_AMOUNTS[freq];
  }
  return next;
}
