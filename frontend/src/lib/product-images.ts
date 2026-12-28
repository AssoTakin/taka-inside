/**
 * Visuels produits.
 *
 * Source de vérité : le média Strapi du produit. Le bucket Cloudflare R2 étant
 * privé, `toPublicMediaUrl` réécrit les URLs `*.r2.cloudflarestorage.com` vers
 * le proxy de lecture Strapi (`/api/media/<clé>`), qui répond publiquement pour
 * les objets non protégés (visuels, pochettes).
 *
 * Les visuels versionnés dans `public/images/produits/` ne servent plus que de
 * repli (média absent, éditeur qui ne répond pas) : ils ne doivent jamais
 * masquer un média CMS existant, sinon une mise à jour de la médiathèque
 * n'apparaît pas sur le site.
 */

import { toPublicMediaUrl } from "@/lib/media";

/** Visuels de repli versionnés, clé = slug du produit. */
export const PRODUCT_IMAGES: Record<string, string> = {
  "t-shirt-taka-inside": "/images/produits/t-shirt-taka-inside.jpg",
  "single-mc-takin-benin-remix": "/images/produits/single-mc-takin-benin-remix.jpg",
  kikoko: "/images/produits/kikoko.jpg",
};

/** Visuel de repli ultime si aucun média ni visuel versionné n'existe. */
export const PRODUCT_IMAGE_FALLBACK = "/images/logo-taka-inside.jpg";

/**
 * URL réellement affichable pour un média Strapi.
 * Retourne `null` si l'entrée est vide ou inexploitable.
 */
export function usableMediaUrl(mediaUrl?: string | null): string | null {
  if (!mediaUrl) return null;
  const url = toPublicMediaUrl(mediaUrl);
  if (!url) return null;
  // Un média sans extension ni proxy Strapi n'est pas un visuel sûr.
  if (!url.startsWith("/") && !url.startsWith("http")) return null;
  return url;
}

/**
 * Résout le visuel d'un produit : média CMS en priorité, puis visuel versionné
 * du dépôt, puis visuel de repli.
 */
export function resolveProductImage(slug: string, mediaUrl?: string | null): string {
  return usableMediaUrl(mediaUrl) || PRODUCT_IMAGES[slug] || PRODUCT_IMAGE_FALLBACK;
}
