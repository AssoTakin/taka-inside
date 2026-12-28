/**
 * Lecture des modèles d'e-mails édités dans Strapi (content-type `email-template`).
 *
 * Objectif : Sam modifie le texte ET la mise en forme du mail de remerciement
 * depuis l'admin Strapi, sans redéploiement. Le cache est court (60 s) pour que
 * les modifications apparaissent presque immédiatement.
 */
import { strapiUrl, strapiHeaders } from "@/lib/order-fulfillment";

export type CmsEmailTemplate = {
  cle: string;
  nom?: string;
  objet: string;
  preheader?: string;
  titre?: string;
  corps: unknown;
  boutonTexte?: string;
  boutonUrl?: string;
  signature?: string;
};

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { value: CmsEmailTemplate | null; expires: number }>();

type StrapiEntry = Record<string, unknown>;

function toTemplate(raw: StrapiEntry): CmsEmailTemplate | null {
  const objet = typeof raw.objet === "string" ? raw.objet.trim() : "";
  if (!objet) return null;
  return {
    cle: String(raw.cle || ""),
    nom: typeof raw.nom === "string" ? raw.nom : undefined,
    objet,
    preheader: typeof raw.preheader === "string" ? raw.preheader : undefined,
    titre: typeof raw.titre === "string" ? raw.titre : undefined,
    corps: raw.corps ?? null,
    boutonTexte: typeof raw.boutonTexte === "string" ? raw.boutonTexte : undefined,
    boutonUrl: typeof raw.boutonUrl === "string" ? raw.boutonUrl : undefined,
    signature: typeof raw.signature === "string" ? raw.signature : undefined,
  };
}

/**
 * Renvoie le modèle actif pour une clé donnée, ou null (CMS indisponible,
 * entrée absente, entrée désactivée). L'appelant retombe alors sur le
 * modèle par défaut codé en dur : un CMS en panne ne bloque jamais un e-mail.
 */
export async function getEmailTemplate(cle: string): Promise<CmsEmailTemplate | null> {
  const cached = cache.get(cle);
  if (cached && cached.expires > Date.now()) return cached.value;

  try {
    const url =
      `${strapiUrl}/api/email-templates?filters[cle][$eq]=${encodeURIComponent(cle)}` +
      `&filters[actif][$eq]=true&pagination[pageSize]=1`;
    const res = await fetch(url, {
      headers: strapiHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      console.warn(`[EmailTemplate] Strapi ${res.status} pour « ${cle} » — modèle par défaut utilisé`);
      cache.set(cle, { value: null, expires: Date.now() + CACHE_TTL_MS });
      return null;
    }

    const json = await res.json();
    const entry = Array.isArray(json?.data) ? json.data[0] : json?.data;
    const value = entry ? toTemplate(entry as StrapiEntry) : null;
    cache.set(cle, { value, expires: Date.now() + CACHE_TTL_MS });
    return value;
  } catch (err) {
    console.warn(`[EmailTemplate] Lecture impossible (${cle}):`, err instanceof Error ? err.message : err);
    cache.set(cle, { value: null, expires: Date.now() + 10_000 });
    return null;
  }
}

/** Vide le cache (utile après une mise à jour du modèle pendant une session). */
export function clearEmailTemplateCache() {
  cache.clear();
}
