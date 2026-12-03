import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conditions Générales de Vente",
  description: "CGV de la boutique Taka Inside.",
};

export default function CGVPage() {
  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="sm" overflow="visible">
        <SectionHeader as="h1" eyebrow="Informations légales" title="Conditions Générales de Vente" titleSize="md" rule />
      </SectionRoot>

      <section className="py-12 md:py-16 bg-[var(--color-background)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[var(--color-card)] rounded-2xl p-6 md:p-8 border border-[var(--color-border)] space-y-8">
            <article>
              <h2 className="font-display text-xl font-bold mb-3">1. Préambule</h2>
              <p className="text-[var(--color-muted)]">Les présentes Conditions Générales de Vente (CGV) régissent les ventes de produits effectuées sur la boutique en ligne de Taka Inside (CDS, t-shirts, produits dérivés, artisanat). En passant commande, vous acceptez sans réserve ces CGV.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">2. Prix et paiement</h2>
              <p className="text-[var(--color-muted)]">Les prix sont indiqués en EUR et sont sujets à modification sans préavis. Le paiement est sécurisé via Stripe ou Mobile Money (FedaPay). La commande est validée après confirmation du paiement.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">3. Livraison</h2>
              <p className="text-[var(--color-muted)]">Les produits physiques sont livrés via BeniExpress au Bénin ou par services postaux à l'international. Les délais estimés sont de 2 à 5 jours ouvrés au Bénin et 7 à 21 jours à l'international. Les frais de livraison sont calculés au moment de la commande.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">4. Livraison numérique</h2>
              <p className="text-[var(--color-muted)]">Les contenus numériques (téléchargements musicaux, fichiers personnalisés) sont livrés par email avec lien de téléchargement sécurisé dès confirmation du paiement. Le lien est valable 30 jours.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">5. Droit de rétractation</h2>
              <p className="text-[var(--color-muted)]">Conformément à la législation en vigueur au Bénin, vous disposez d'un délai de 7 jours pour exercer votre droit de rétractation sur les produits physiques. Les produits numériques téléchargés ne sont pas remboursables une fois livrés.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">6. Contact</h2>
              <p className="text-[var(--color-muted)]">Pour toute question relative à une commande : kwabo@takainside.org</p>
            </article>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
