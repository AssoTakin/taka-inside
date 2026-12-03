import { MetadataRoute } from "next";
import { fetchStrapiList } from "@/lib/api";

/** Le sitemap se régénère toutes les heures : un contenu publié dans Strapi
 *  apparaît sans redéploiement. */
export const revalidate = 3600;

/** Domaine canonique : takainside.org, quel que soit le domaine servi (.bj, preview Vercel). */
// Canonique : .org est le domaine de référence (le .bj et les previews en héritent).
const BASE_URL = "https://takainside.org";

type Entry = Record<string, unknown>;

const STATIC_ROUTES: Array<{ path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" | "yearly" }> = [
  { path: "", priority: 1.0, changeFrequency: "daily" },
  { path: "/faire-un-don", priority: 0.9, changeFrequency: "monthly" },
  { path: "/boutique", priority: 0.9, changeFrequency: "weekly" },
  { path: "/projets", priority: 0.8, changeFrequency: "weekly" },
  { path: "/label-musical", priority: 0.8, changeFrequency: "weekly" },
  { path: "/association", priority: 0.7, changeFrequency: "monthly" },
  { path: "/devenir-benevole", priority: 0.7, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly" },
  { path: "/mentions-legales", priority: 0.3, changeFrequency: "yearly" },
  { path: "/politique-confidentialite", priority: 0.3, changeFrequency: "yearly" },
  { path: "/conditions-generales-vente", priority: 0.3, changeFrequency: "yearly" },
];

/** Slugs d'une collection Strapi — une panne CMS ne doit jamais casser le sitemap. */
async function collectionSlugs(endpoint: string): Promise<Entry[]> {
  try {
    const data = await fetchStrapiList(endpoint);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function lastModified(value: unknown): Date | undefined {
  if (!value) return undefined;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projets, produits, artistes, pages] = await Promise.all([
    collectionSlugs("projets?fields[0]=slug&fields[1]=updatedAt"),
    collectionSlugs("produits?fields[0]=slug&fields[1]=updatedAt"),
    collectionSlugs("artistes?fields[0]=slug&fields[1]=updatedAt"),
    collectionSlugs("page-contents?fields[0]=slug&fields[1]=updatedAt"),
  ]);

  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  const add = (path: string, opts: { lastModified?: Date; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }) => {
    const url = `${BASE_URL}${path}`;
    // Une URL ne doit apparaître qu'une fois : le premier ajout (statique) gagne.
    if (entries.has(url)) {
      const existing = entries.get(url)!;
      if (!existing.lastModified && opts.lastModified) existing.lastModified = opts.lastModified;
      return;
    }
    entries.set(url, {
      url,
      lastModified: opts.lastModified,
      changeFrequency: opts.changeFrequency,
      priority: opts.priority,
    });
  };

  for (const route of STATIC_ROUTES) {
    add(route.path, { priority: route.priority, changeFrequency: route.changeFrequency });
  }

  for (const item of projets) {
    const slug = String(item.slug || "");
    if (!slug) continue;
    add(`/projets/${slug}`, { lastModified: lastModified(item.updatedAt), priority: 0.7, changeFrequency: "monthly" });
  }

  for (const item of produits) {
    const slug = String(item.slug || "");
    if (!slug) continue;
    add(`/boutique/${slug}`, { lastModified: lastModified(item.updatedAt), priority: 0.7, changeFrequency: "weekly" });
  }

  for (const item of artistes) {
    const slug = String(item.slug || "");
    if (!slug) continue;
    add(`/label-musical/${slug}`, { lastModified: lastModified(item.updatedAt), priority: 0.7, changeFrequency: "monthly" });
  }

  // Pages CMS servies par le catch-all [slug]. On exclut les pages déjà
  // déclarées en dur et les pages qui ne doivent pas être indexées.
  const EXCLUDED_PAGE_SLUGS = new Set(["coming-soon", "panier", "paiement", "contact", "association", "devenir-benevole"]);
  for (const item of pages) {
    const slug = String(item.slug || "");
    if (!slug || EXCLUDED_PAGE_SLUGS.has(slug)) continue;
    add(`/${slug}`, { lastModified: lastModified(item.updatedAt), priority: 0.5, changeFrequency: "monthly" });
  }

  return [...entries.values()];
}
