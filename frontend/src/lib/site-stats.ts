/**
 * Chiffres affichés sur le site (accueil, association).
 *
 * Aucune valeur n'est inventée : les compteurs viennent de la base, et les
 * « années d'existence » sont calculées à partir de la date de création
 * (statuts du 22 octobre 2021). Si une collection est vide, le compteur
 * affiche 0 plutôt qu'un « 10+ » décoratif.
 *
 * Depuis que chaque chiffre de l'accueil est configurable dans Strapi
 * (`homepage.stat-item`), la valeur affichée se résout **item par item** :
 * `source = auto` → compteur réel de la métrique choisie ; `source = manuel`
 * → valeur saisie par l'éditeur, jamais recalculée. Voir `resolveHomeStats`.
 */
import { fetchStrapiList } from "@/lib/api";

/** Année de création de l'association (statuts du 22 octobre 2021). */
export const CREATION_YEAR = 2021;

/** Métriques qu'un bloc de l'accueil peut brancher sur la base. */
export type StatMetric = "projets" | "artistes" | "annees" | "benevoles";

export type SiteStat = { value: string; label: string; color: string };

/** Compteurs réels ; `null` = aucune donnée, donc rien à afficher. */
export type StatMetrics = Record<StatMetric, SiteStat | null>;

/** Un bloc chiffre de l'accueil, tel que stocké dans Strapi. */
export type HomeStatItem = {
  value?: unknown;
  label?: unknown;
  source?: unknown;
  metrique?: unknown;
  suffixe?: unknown;
};

function plural(count: number, singular: string, pluralForm: string): string {
  return count > 1 ? pluralForm : singular;
}

/** Palette de repli pour les blocs manuels (l'accueil réassigne ses couleurs). */
const FALLBACK_COLORS = ["yellow", "red", "green", "foreground"];

/**
 * Compteurs réels, par métrique. Une entrée `null` signifie « rien à montrer » :
 * les bénévoles ne sont pas listés publiquement (permission absente ou liste
 * vidée) — mieux vaut masquer le chiffre que d'afficher un zéro trompeur.
 */
export async function getSiteStatsMap(): Promise<StatMetrics> {
  const [projets, artistes, benevoles] = await Promise.all([
    fetchStrapiList("projets?fields[0]=id&pagination[pageSize]=100").catch(() => null),
    fetchStrapiList("artistes?fields[0]=id&pagination[pageSize]=100").catch(() => null),
    fetchStrapiList("benevoles?fields[0]=id&pagination[pageSize]=100").catch(() => null),
  ]);

  const count = (data: unknown): number => (Array.isArray(data) ? data.length : 0);

  const projetsCount = count(projets);
  const artistesCount = count(artistes);
  const benevolesCount = count(benevoles);
  const years = new Date().getFullYear() - CREATION_YEAR;

  return {
    projets: {
      value: String(projetsCount),
      label: plural(projetsCount, "Projet", "Projets"),
      color: "yellow",
    },
    artistes: {
      value: String(artistesCount),
      label: plural(artistesCount, "Artiste", "Artistes"),
      color: "red",
    },
    annees: {
      value: String(years),
      label: plural(years, "Année d'existence", "Années d'existence"),
      color: "green",
    },
    benevoles:
      benevolesCount > 0
        ? {
            value: String(benevolesCount),
            label: plural(benevolesCount, "Bénévole actif", "Bénévoles actifs"),
            color: "foreground",
          }
        : null,
  };
}

/**
 * Résout les chiffres de l'accueil à partir des blocs Strapi et des compteurs
 * réels. Règles, dans l'ordre :
 *
 * - `source = auto` : la valeur (et, à défaut de libellé, le libellé) vient de
 *   la métrique reliée ; le bloc est masqué si la métrique vaut `null` (aucune
 *   donnée) — jamais de « 0 » de remplissage.
 * - `source = manuel` (ou absente, cas des blocs créés avant l'option) : la
 *   valeur saisie est affichée telle quelle ; un bloc sans valeur est masqué.
 */
export function resolveHomeStats(items: HomeStatItem[], metrics: StatMetrics): SiteStat[] {
  const resolved: SiteStat[] = [];

  for (const item of items || []) {
    const label = String(item.label ?? "").trim();
    const isAuto = String(item.source ?? "manuel") === "auto";

    if (isAuto) {
      const metric = String(item.metrique ?? "").trim() as StatMetric;
      const computed = metrics[metric];
      if (!computed) continue;
      const suffix = String(item.suffixe ?? "").trim();
      resolved.push({
        value: `${computed.value}${suffix}`,
        label: label || computed.label,
        color: computed.color,
      });
      continue;
    }

    const value = String(item.value ?? "").trim();
    if (!value) continue;
    resolved.push({
      value,
      label,
      color: FALLBACK_COLORS[resolved.length % FALLBACK_COLORS.length],
    });
  }

  return resolved;
}

/** Liste ordonnée des compteurs réels (page Association, repli de l'accueil). */
export async function getSiteStats(): Promise<SiteStat[]> {
  const metrics = await getSiteStatsMap();
  return [metrics.projets, metrics.artistes, metrics.annees, metrics.benevoles].filter(
    (stat): stat is SiteStat => stat !== null
  );
}
