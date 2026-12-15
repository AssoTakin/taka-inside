/**
 * Interrupteur de lancement du site — piloté par le CMS, sans redéploiement.
 *
 * Ordre de priorité :
 *  1. `SITE_GATE` (variable d'environnement Vercel) : `off` ouvre le site,
 *     `on` le referme. Sert de coupe-circuit d'urgence, indépendant du CMS.
 *  2. `site-config.gateEnabled` dans Strapi : réglage courant, modifiable par
 *     l'équipe depuis l'admin. Cache mémoire de 30 s par instance.
 *  3. Panne du CMS ou champ absent → on reste fermé (fail-closed) : mieux vaut
 *     une page « bientôt » qu'un site à moitié prêt exposé au public.
 */

const STRAPI_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  process.env.STRAPI_API_URL ||
  "https://taka-inside-production.up.railway.app";

const STRAPI_TOKEN =
  process.env.STRAPI_API_TOKEN || process.env.NEXT_PUBLIC_STRAPI_API_TOKEN || "";

const TIMEOUT_MS = 2500;
const CACHE_TTL_MS = 30_000;

let cache: { value: boolean; at: number } | null = null;

/** Lit `data.gateEnabled` dans une réponse Strapi, avec repli explicite. */
export function pickGateValue(payload: unknown, fallback = true): boolean {
  const data = (payload as { data?: unknown })?.data;
  const attrs =
    data && typeof data === "object" && "attributes" in (data as Record<string, unknown>)
      ? ((data as Record<string, unknown>).attributes as Record<string, unknown>)
      : (data as Record<string, unknown> | undefined);
  const value = attrs?.gateEnabled;
  return typeof value === "boolean" ? value : fallback;
}

/** `SITE_GATE` : `off`/`open` = site public, `on`/`closed` = site fermé. */
export function gateOverride(
  raw: string | undefined = process.env.SITE_GATE
): boolean | null {
  const value = (raw || "").trim().toLowerCase();
  if (["off", "false", "0", "open"].includes(value)) return false;
  if (["on", "true", "1", "closed"].includes(value)) return true;
  return null;
}

export async function isGateEnabled(): Promise<boolean> {
  const forced = gateOverride();
  if (forced !== null) return forced;

  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return cache.value;

  let value = true;
  try {
    const res = await fetch(`${STRAPI_URL}/api/site-config`, {
      headers: {
        "Content-Type": "application/json",
        ...(STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) value = pickGateValue(await res.json(), true);
    else console.error("[Gate] site-config:", res.status);
  } catch (err) {
    console.error("[Gate] CMS injoignable, site fermé:", err);
  }

  cache = { value, at: now };
  return value;
}

/** Vide le cache (tests, ou après un changement de réglage connu). */
export function resetGateCache(): void {
  cache = null;
}
