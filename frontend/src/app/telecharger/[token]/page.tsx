export const dynamic = 'force-dynamic';

import SiteLayout from '@/components/layout/SiteLayout';
import { downloadPolicyDetails } from '@/lib/digital-policy';
import { lireEtat, progression } from '@/lib/digital-state';

// Lien personnel d'un acheteur : jamais indexable. Vaut aussi pour un jeton
// invalide, qui ne doit pas générer de page « soft 404 » dans les moteurs.
export const metadata = {
  title: 'Téléchargement',
  robots: { index: false, follow: false, nocache: true },
};

interface DownloadPageProps {
  params: Promise<{ token: string }>;
}

const strapiUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://localhost:1337';
const strapiToken = process.env.STRAPI_API_TOKEN;

async function fetchCommande(token: string) {
  try {
    const res = await fetch(
      `${strapiUrl}/api/commandes?filters[token_telechargement][$eq]=${encodeURIComponent(token)}&populate=*`,
      {
        headers: {
          'Content-Type': 'application/json',
          ...(strapiToken ? { 'Authorization': `Bearer ${strapiToken}` } : {}),
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.[0] || null;
  } catch {
    return null;
  }
}

const TYPES_NUMERIQUES = ['digital', 'numerique', 'album', 'single', 'mp3', 'zip'];

function lignesNumeriques(produits: unknown): Record<string, unknown>[] {
  if (!Array.isArray(produits)) return [];
  return produits.filter((ligne: Record<string, unknown>) => {
    const valeurs = [ligne.type, ligne.productType, ligne.type_produit, ligne.categorie]
      .filter(Boolean)
      .map((v) => String(v).toLowerCase());
    return valeurs.some((v) => TYPES_NUMERIQUES.includes(v));
  });
}

function tailleLisible(octets: number): string {
  if (!octets) return '';
  const mo = octets / (1024 * 1024);
  return mo >= 1024 ? `${(mo / 1024).toFixed(1)} Go` : `${mo.toFixed(0)} Mo`;
}

function dateFr(value: unknown): string {
  if (!value) return '';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR');
}

export default async function DownloadPage({ params }: DownloadPageProps) {
  const { token } = await params;
  const commande = await fetchCommande(token);

  if (!commande) {
    return (
      <SiteLayout>
        <section className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
          <div className="text-center max-w-md mx-auto px-4">
            <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="font-display text-2xl font-bold mb-4">Lien invalide ou expiré</h1>
            <p className="text-[var(--color-muted)] mb-8">
              Ce lien de téléchargement n&apos;est plus valide. Écrivez-nous à{' '}
              <a className="underline" href="mailto:kwabo@takainside.org">kwabo@takainside.org</a>.
            </p>
            <a href="/" className="surface-dark inline-block bg-[var(--color-inverse)] text-[var(--color-inverse-foreground)] px-8 py-3 rounded-xl font-semibold">
              Retour à l&apos;accueil
            </a>
          </div>
        </section>
      </SiteLayout>
    );
  }

  const attrs = commande.attributes || commande;

  if (!['paye', 'livre'].includes(String(attrs.statut))) {
    const rembourse = String(attrs.statut) === "rembourse";
    return (
      <SiteLayout>
        <section className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
          <div className="text-center max-w-md mx-auto px-4">
            <h1 className="font-display text-2xl font-bold mb-4">
              {rembourse ? "Commande remboursée" : "Paiement non confirmé"}
            </h1>
            <p className="text-[var(--color-muted)]">
              {rembourse
                ? "Cette commande a été remboursée : le lien de téléchargement n'est plus actif."
                : "Votre paiement n'a pas encore été confirmé. Le téléchargement sera disponible prochainement."}{" "}
              Une question ? Écrivez à kwabo@takainside.org.
            </p>
          </div>
        </section>
      </SiteLayout>
    );
  }

  const expired =
    attrs.date_expiration_telechargement &&
    new Date(attrs.date_expiration_telechargement) < new Date();

  const etat = lireEtat(attrs.etat_telechargements);
  const lignes = lignesNumeriques(attrs.produits);

  const fichiers = lignes.map((ligne) => {
    const documentId = String(ligne.documentId ?? ligne.id ?? '');
    const etatFichier = etat.fichiers[documentId];
    return {
      documentId,
      nom: String(ligne.name ?? ligne.nom ?? ligne.titre ?? 'Contenu numérique'),
      termineLe: etatFichier?.termine_le ?? null,
      taille: etatFichier?.taille ?? 0,
      progression: etatFichier ? progression(etatFichier.plages, etatFichier.taille) : 0,
      tentatives: etatFichier?.tentatives ?? 0,
    };
  });

  const tousTermines = fichiers.length > 0 && fichiers.every((f) => f.termineLe);

  return (
    <SiteLayout>
      <section className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
        <div className="max-w-xl mx-auto px-4 w-full">
          <div className="bg-[var(--color-card)] rounded-2xl p-8 border border-[var(--color-border)]">
            <div className="text-center">
              <div className="w-20 h-20 rounded-full bg-taka-green/15 flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-taka-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </div>
              <h1 className="font-display text-2xl font-bold mb-2">
                {tousTermines ? 'Téléchargement effectué' : 'Votre téléchargement'}
              </h1>
              <p className="text-[var(--color-muted)] mb-6">
                Commande #{String(attrs.id || 'N/A').slice(-6).toUpperCase()}
                {attrs.email ? ` — ${attrs.email}` : ''}
              </p>
            </div>

            {expired ? (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
                <p className="text-red-700 font-medium">Lien expiré</p>
                <p className="text-sm text-red-600 mt-1">
                  Ce lien a expiré le {dateFr(attrs.date_expiration_telechargement)}. Écrivez-nous à
                  kwabo@takainside.org pour le réactiver.
                </p>
              </div>
            ) : (
              <div className="space-y-3 mb-6">
                {fichiers.length === 0 && (
                  <p className="text-sm text-[var(--color-muted)]">
                    Aucun contenu numérique dans cette commande.
                  </p>
                )}

                {fichiers.map((fichier) => {
                  if (fichier.termineLe) {
                    return (
                      <div
                        key={fichier.documentId}
                        className="rounded-xl border border-[var(--color-border)] p-4 text-sm"
                      >
                        <p className="font-medium">{fichier.nom}</p>
                        <p className="text-[var(--color-muted)] mt-1">
                          Téléchargé le {dateFr(fichier.termineLe)} — ce lien est désormais désactivé.
                        </p>
                        <p className="text-[var(--color-muted)] mt-1">
                          Archive perdue&nbsp;? Écrivez à kwabo@takainside.org.
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div key={fichier.documentId} className="rounded-xl border border-[var(--color-border)] p-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-medium">{fichier.nom}</p>
                        {fichier.taille ? (
                          <span className="text-xs text-[var(--color-muted)]">{tailleLisible(fichier.taille)}</span>
                        ) : null}
                      </div>
                      {fichier.progression > 0 && fichier.progression < 1 && (
                        <p className="text-xs text-[var(--color-muted)] mt-1">
                          Téléchargement interrompu à {Math.round(fichier.progression * 100)} % — la reprise se fait
                          automatiquement à partir de ce point.
                        </p>
                      )}
                      <a
                        href={
                          fichier.documentId
                            ? `/api/telecharger/${token}?f=${encodeURIComponent(fichier.documentId)}`
                            : `/api/telecharger/${token}`
                        }
                        className="btn btn-primary w-full justify-center mt-3"
                      >
                        {fichier.progression > 0 && fichier.progression < 1
                          ? 'Reprendre le téléchargement'
                          : 'Télécharger'}
                      </a>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="rounded-xl bg-[var(--color-background)] border border-[var(--color-border)] p-4 text-sm text-[var(--color-muted)]">
              <p className="font-medium text-[var(--color-foreground)] mb-2">Comment ça marche</p>
              <ul className="space-y-1 list-disc list-inside">
                {downloadPolicyDetails().map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
                <li>L&apos;archive contient votre contenu et le reçu PDF de la commande.</li>
              </ul>
              {attrs.date_expiration_telechargement && !expired && (
                <p className="mt-3">
                  Lien valable jusqu&apos;au {dateFr(attrs.date_expiration_telechargement)}.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
