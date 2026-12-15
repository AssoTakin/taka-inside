import { fetchLegalPage, fetchSiteConfig } from "@/lib/api";
import {
  blocksToSections,
  fallbackDoc,
  localSections,
  resolveIdentity,
  type LegalSection,
} from "@/lib/legal-content";

export type LegalPageData = {
  title: string;
  sections: LegalSection[];
  fromCms: boolean;
};

/**
 * Charge une page légale : Strapi fait foi, le contenu local sert de repli.
 * Une panne ou une page vide dans le CMS ne doit jamais produire une page
 * légale blanche (obligation légale d'information).
 */
export async function getLegalPageData(slug: string): Promise<LegalPageData> {
  const [page, config] = await Promise.all([fetchLegalPage(slug), fetchSiteConfig()]);
  const identity = resolveIdentity(config);
  const fallback = fallbackDoc(slug);
  const cmsSections = blocksToSections(page?.content);
  const title =
    typeof page?.title === "string" && page.title.trim() ? page.title.trim() : fallback.title;

  return {
    title,
    sections: cmsSections.length ? cmsSections : localSections(slug, identity),
    fromCms: cmsSections.length > 0,
  };
}
