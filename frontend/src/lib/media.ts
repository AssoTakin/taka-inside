const STRAPI_URL = (
  process.env.NEXT_PUBLIC_STRAPI_URL ||
  process.env.STRAPI_URL ||
  "https://taka-inside-production.up.railway.app"
).replace(/\/$/, "");

/**
 * Normalise l'URL d'un média Strapi en une URL réellement servie.
 *
 * Le bucket Cloudflare R2 `taka-inside-digital` est privé : une URL
 * `*.r2.cloudflarestorage.com/...` renvoie 400. Les anciens enregistrements
 * de la médiathèque contiennent encore ces URLs, on les réécrit donc vers le
 * proxy de lecture Strapi (`GET /api/media/:key`). Les nouveaux téléversements
 * utilisent déjà cette base grâce à `baseUrl` dans config/plugins.ts.
 */
export function toPublicMediaUrl(
  url: string | null | undefined,
  apiBase: string = STRAPI_URL,
): string | null {
  if (!url) return null;

  const base = apiBase.replace(/\/$/, "");
  const absolute = url.startsWith("http")
    ? url
    : `${base}${url.startsWith("/") ? "" : "/"}${url}`;

  try {
    const parsed = new URL(absolute);
    if (parsed.hostname.endsWith("r2.cloudflarestorage.com")) {
      // Deux formes héritées existent : `/<key>` (endpoint par bucket) et
      // `/<bucket>/<key>` (endpoint par compte) ; le proxy attend la clé nue.
      let key = parsed.pathname.replace(/^\/+/, "");
      const bucket =
        process.env.NEXT_PUBLIC_R2_BUCKET ||
        process.env.R2_BUCKET ||
        "taka-inside-digital";
      if (key.startsWith(`${bucket}/`)) key = key.slice(bucket.length + 1);
      return `${base}/api/media/${key}`;
    }
    return absolute;
  } catch {
    return absolute;
  }
}
