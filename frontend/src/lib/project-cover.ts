import { getImageUrl } from "@/lib/api";

/**
 * Visuels de repli par projet : utilisés UNIQUEMENT quand le champ
 * `image_couverture` est vide dans Strapi. Le CMS fait foi dès qu'il est renseigné.
 * Les fichiers sont calibrés au même cadrage que les autres cartes (16/10, plein cadre).
 */
const PROJECT_COVER_FALLBACKS: Record<string, string> = {
  "made-in-benin-radio": "/images/madeinbeninradio-logo-new.jpg",
  "mib-talents-a-suivre": "/images/mib-talents-cover.jpg",
};

const DEFAULT_COVER = "/images/logo-taka-inside.jpg";

export function resolveProjectCover(
  slug: string | null | undefined,
  image: { url: string } | null | undefined,
): string {
  return (
    getImageUrl(image ?? null) ||
    (slug ? PROJECT_COVER_FALLBACKS[slug.toLowerCase()] : undefined) ||
    DEFAULT_COVER
  );
}
