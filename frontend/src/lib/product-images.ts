/**
 * Visuels produits.
 *
 * La médiathèque Strapi de production pointe vers un bucket Cloudflare R2
 * privé : toutes les URLs `*.r2.cloudflarestorage.com` répondent 400, et les
 * fichiers `/uploads/...` ont disparu du conteneur Railway (disque éphémère).
 * Tant que le stockage média n'est pas rétabli, les visuels de la boutique sont
 * versionnés avec le frontend : ils sont servis par le CDN Vercel, sans
 * dépendance externe.
 *
 * Pour reprendre la main depuis le CMS, il suffit de retirer l'entrée du slug
 * dans PRODUCT_IMAGES : `resolveProductImage` retombera alors sur le média
 * Strapi s'il est joignable.
 */

/** Visuels versionnés, clé = slug du produit. */
export const PRODUCT_IMAGES: Record<string, string> = {
  "t-shirt-taka-inside": "/images/produits/t-shirt-taka-inside.jpg",
  "single-mc-takin-benin-remix": "/images/produits/single-mc-takin-benin-remix.jpg",
  kikoko: "/images/produits/kikoko.jpg",
};

/** Visuel de repli si aucun média exploitable n'est disponible. */
export const PRODUCT_IMAGE_FALLBACK = "/images/logo-taka-inside.jpg";

/** Hôtes de stockage média connus comme injoignables. */
const UNREACHABLE_MEDIA_HOSTS = ["r2.cloudflarestorage.com"];

/** Un média Strapi est-il réellement servable par le navigateur ? */
export function isUsableMediaUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  if (UNREACHABLE_MEDIA_HOSTS.some((host) => url.includes(host))) return false;
  return true;
}

/**
 * Résout le visuel d'un produit : visuel versionné prioritaire, sinon média
 * Strapi s'il est joignable, sinon visuel de repli.
 */
export function resolveProductImage(slug: string, mediaUrl?: string | null): string {
  const local = PRODUCT_IMAGES[slug];
  if (local) return local;
  if (isUsableMediaUrl(mediaUrl)) return mediaUrl;
  return PRODUCT_IMAGE_FALLBACK;
}
