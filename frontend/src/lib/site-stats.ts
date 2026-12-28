/**
 * Chiffres affichés sur le site (accueil, association).
 *
 * Aucune valeur n'est inventée : les compteurs viennent du CMS, et les
 * « années d'existence » sont calculées à partir de la date de création
 * (statuts du 22 octobre 2021). Si une collection est vide, le compteur
 * affiche 0 plutôt qu'un « 10+ » décoratif.
 */
import { fetchStrapiList } from "@/lib/api";

/** Année de création de l'association (statuts du 22 octobre 2021). */
export const CREATION_YEAR = 2021;

export type SiteStat = { value: string; label: string; color: string };

function plural(count: number, singular: string, pluralForm: string): string {
  return count > 1 ? pluralForm : singular;
}

export async function getSiteStats(): Promise<SiteStat[]> {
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

  const stats: SiteStat[] = [
    { value: String(projetsCount), label: plural(projetsCount, "Projet", "Projets"), color: "yellow" },
    { value: String(artistesCount), label: plural(artistesCount, "Artiste", "Artistes"), color: "red" },
    { value: String(years), label: plural(years, "Année d'existence", "Années d'existence"), color: "green" },
  ];

  // Les bénévoles ne sont listés publiquement que si la permission existe :
  // mieux vaut ne pas afficher de compteur que d'afficher un chiffre faux.
  if (benevolesCount > 0) {
    stats.push({
      value: String(benevolesCount),
      label: plural(benevolesCount, "Bénévole actif", "Bénévoles actifs"),
      color: "foreground",
    });
  }

  return stats;
}
