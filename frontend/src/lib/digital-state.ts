/**
 * Suivi de l'état de téléchargement d'une commande numérique.
 *
 * Le lien n'a plus de plafond de téléchargements. À la place, le serveur
 * enregistre les **plages d'octets réellement transmises** pour chaque fichier :
 *
 *  - une coupure laisse des plages incomplètes → le lien reste actif et le
 *    client reprend via `Range` ;
 *  - dès que la couverture atteint [0, taille), le fichier est marqué terminé
 *    et le lien est refusé (410) pour de bon.
 *
 * L'état est stocké dans le champ JSON `etat_telechargements` de la commande
 * Strapi, sous la forme :
 *   { version: 1, fichiers: { "<produit documentId>": EtatFichier } }
 */

export interface Plage {
  /** Offset inclusif. */
  debut: number;
  /** Offset exclusif. */
  fin: number;
}

export interface EtatFichier {
  cle: string;
  nom: string;
  documentId: string;
  /** Taille du fichier **livré** (archive avec reçu). */
  taille: number;
  plages: Plage[];
  /** Horodatage ISO du téléchargement complet vérifié. */
  termine_le: string | null;
  tentatives: number;
  /** CRC32 du fichier d'origine, uniquement pour l'emballage des non-zip. */
  crc32?: number | null;
}

export interface EtatTelechargements {
  version: 1;
  fichiers: Record<string, EtatFichier>;
}

export function lireEtat(raw: unknown): EtatTelechargements {
  const value = raw as EtatTelechargements | null | undefined;
  if (!value || typeof value !== "object" || !value.fichiers || typeof value.fichiers !== "object") {
    return { version: 1, fichiers: {} };
  }
  return { version: 1, fichiers: value.fichiers };
}

function normaliser(plages: Plage[]): Plage[] {
  const propres = plages
    .filter((p) => Number.isFinite(p.debut) && Number.isFinite(p.fin) && p.fin > p.debut)
    .map((p) => ({ debut: Math.max(0, Math.floor(p.debut)), fin: Math.floor(p.fin) }))
    .sort((a, b) => a.debut - b.debut);

  const fusionnees: Plage[] = [];
  for (const plage of propres) {
    const derniere = fusionnees[fusionnees.length - 1];
    if (derniere && plage.debut <= derniere.fin) {
      derniere.fin = Math.max(derniere.fin, plage.fin);
    } else {
      fusionnees.push({ ...plage });
    }
  }
  return fusionnees;
}

export function fusionnerPlages(plages: Plage[], ajout: Plage): Plage[] {
  return normaliser([...plages, ajout]);
}

export function octetsCouverts(plages: Plage[]): number {
  return normaliser(plages).reduce((total, plage) => total + (plage.fin - plage.debut), 0);
}

export function estComplet(plages: Plage[], taille: number): boolean {
  if (!taille) return false;
  const normalisees = normaliser(plages);
  return normalisees.length === 1 && normalisees[0].debut === 0 && normalisees[0].fin >= taille;
}

/** Progression 0 → 1, pour l'affichage. */
export function progression(plages: Plage[], taille: number): number {
  if (!taille) return 0;
  return Math.min(1, octetsCouverts(plages) / taille);
}

/** Plage demandée par le client, en offsets inclusifs, ou null si absente. */
export function plageDemandee(header: string | null, taille: number): { debut: number; fin: number } | null | "invalide" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return "invalide";
  const [, debutBrut, finBrute] = match;
  if (debutBrut === "" && finBrute === "") return "invalide";

  let debut: number;
  let fin: number;
  if (debutBrut === "") {
    const suffixe = Number(finBrute);
    if (!Number.isFinite(suffixe) || suffixe <= 0) return "invalide";
    debut = Math.max(0, taille - suffixe);
    fin = taille - 1;
  } else {
    debut = Number(debutBrut);
    fin = finBrute === "" ? taille - 1 : Math.min(Number(finBrute), taille - 1);
  }
  if (!Number.isFinite(debut) || !Number.isFinite(fin) || debut > fin || debut >= taille) return "invalide";
  return { debut, fin };
}
