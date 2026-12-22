import { notFound } from 'next/navigation';
import SiteLayout from '@/components/layout/SiteLayout';
import { formatPrice } from '@/lib/price';
import { downloadPolicyShort } from '@/lib/digital-policy';

interface OrderPageProps {
  params: Promise<{ commandeId: string }>;
}

const strapiUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://localhost:1337';
const strapiToken = process.env.STRAPI_API_TOKEN;

async function fetchCommande(commandeId: string) {
  try {
    const res = await fetch(
      `${strapiUrl}/api/commandes?filters[documentId][$eq]=${commandeId}&populate=*`,
      {
        headers: {
          'Content-Type': 'application/json',
          ...(strapiToken ? { 'Authorization': `Bearer ${strapiToken}` } : {}),
        },
        next: { revalidate: 30 },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.[0] || null;
  } catch {
    return null;
  }
}

const statusLabels: Record<string, { label: string; color: string; description: string }> = {
  en_attente: { label: 'En attente', color: 'bg-yellow-100 text-yellow-800', description: 'Votre commande est enregistrée et en attente de paiement.' },
  paye: { label: 'Payée', color: 'bg-blue-100 text-blue-800', description: 'Paiement confirmé. Préparation en cours.' },
  expedie: { label: 'Expédiée', color: 'bg-purple-100 text-purple-800', description: 'Votre colis est en route !' },
  livre: { label: 'Livrée', color: 'bg-green-100 text-green-800', description: 'Commande livrée. Merci !' },
  annule: { label: 'Annulée', color: 'bg-red-100 text-red-800', description: 'Cette commande a été annulée.' },
  rembourse: { label: 'Remboursée', color: 'bg-gray-100 text-gray-800', description: 'Remboursement effectué.' },
};

export default async function OrderPage({ params }: OrderPageProps) {
  const { commandeId } = await params;
  const commande = await fetchCommande(commandeId);

  if (!commande) {
    notFound();
  }

  const attrs = commande.attributes || commande;
  const status = statusLabels[attrs.statut] || statusLabels.en_attente;

  return (
    <SiteLayout>
      <section className="py-16 md:py-24 bg-[var(--color-background)]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[var(--color-card)] rounded-2xl p-8 border border-[var(--color-border)]">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="font-display text-2xl font-bold">Commande #{String(commandeId).slice(-6).toUpperCase()}</h1>
                <p className="text-sm text-[var(--color-muted)] mt-1">
                  Passée le {attrs.createdAt ? new Date(attrs.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Date inconnue'}
                </p>
              </div>
              <span className={`px-3 py-1 rounded-lg text-sm font-medium ${status.color}`}>{status.label}</span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-background)] mb-8">
              <p className="text-sm">{status.description}</p>
            </div>

            {/* Timeline */}
            <div className="space-y-4 mb-8">
              {[
              { id: 'en_attente', label: 'Commande reçue', icon: 'inbox' },
              { id: 'paye', label: 'Paiement confirmé', icon: 'check' },
              { id: 'expedie', label: 'Expédition', icon: 'truck' },
              { id: 'livre', label: 'Livraison', icon: 'package' },
              ].map((step, index) => {
              const isActive = attrs.statut === step.id;
              const isPast = ['en_attente', 'paye', 'expedie', 'livre'].indexOf(attrs.statut) >= index;
              const iconSvg = {
                inbox: 'M20 13V5a2 2 0 00-2-2H6a2 2 0 00-2 2v8l4 4h8l4-4z M12 13V7',
                check: 'M5 13l4 4L19 7',
                truck: 'M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z M13 16V3a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1',
                package: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
              }[step.icon];
              return (
                <div key={step.id} className={`flex items-center gap-4 ${isPast ? '' : 'opacity-40'}`}>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm ${isActive ? 'bg-[var(--color-inverse)] text-[var(--color-inverse-foreground)]' : isPast ? 'bg-taka-green/20 text-taka-green' : 'bg-[var(--color-muted-bg)]'}`}>
                    {isPast && !isActive ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/>
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={iconSvg} />
                      </svg>
                    )}
                  </div>
                  <span className={`text-sm font-medium ${isActive ? 'font-bold' : ''}`}>{step.label}</span>
                </div>
              );
              })}
            </div>

            {/* Récapitulatif commande */}
            <div className="border-t border-[var(--color-border)] pt-6">
              <h2 className="font-display text-lg font-bold mb-4">Détails de la commande</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-[var(--color-muted)]">Client</span><span>{attrs.nomClient}</span></div>
                <div className="flex justify-between"><span className="text-[var(--color-muted)]">Email</span><span>{attrs.email}</span></div>
                {attrs.telephone && <div className="flex justify-between"><span className="text-[var(--color-muted)]">Téléphone</span><span>{attrs.telephone}</span></div>}
              </div>

              <div className="mt-6 space-y-2">
                <div className="flex justify-between font-bold">
                  <span>Total</span>
                  <span>{formatPrice(Number(attrs.total || 0))}</span>
                </div>
                {attrs.cout_livraison > 0 && (
                  <div className="flex justify-between text-sm text-[var(--color-muted)]">
                    <span>Dont livraison</span>
                    <span>{formatPrice(Number(attrs.cout_livraison))}</span>
                  </div>
                )}
              </div>
            </div>

            {attrs.token_telechargement && attrs.statut === 'paye' && (
              <div className="mt-8 p-4 bg-taka-green/10 rounded-xl border border-taka-green/30">
                <p className="text-sm font-medium mb-2">Votre contenu digital est prêt</p>
                <a
                  href={`/telecharger/${attrs.token_telechargement}`}
                  className="btn btn-primary"
                >
                  Télécharger maintenant
                </a>
                <p className="text-xs text-[var(--color-muted)] mt-2">{downloadPolicyShort()}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
