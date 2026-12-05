import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mentions Légales",
  description: "Mentions légales du site Taka Inside.",
};

export default function MentionsLegalesPage() {
  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="sm" overflow="visible">
        <SectionHeader as="h1" eyebrow="Informations légales" title="Mentions Légales" titleSize="md" rule />
      </SectionRoot>

      <section className="py-12 md:py-16 bg-[var(--color-background)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[var(--color-card)] rounded-2xl p-6 md:p-8 border border-[var(--color-border)] space-y-8">
            <article>
              <h2 className="font-display text-xl font-bold mb-3">1. Éditeur du site</h2>
              <p className="text-[var(--color-muted)]">
                Le site <strong>takainside.org</strong> est édité par l&apos;association culturelle
                <strong> Taka Inside</strong>, association déclarée (loi du 1<sup>er</sup> juillet 1901),
                dont l&apos;objet est la promotion des cultures et des artistes, « L&apos;Art au Service de l&apos;Humain ».
              </p>
              <ul className="mt-4 space-y-1.5 text-[var(--color-muted)]">
                <li><strong className="text-[var(--color-foreground)]">Siège social :</strong> 1 boulevard de la Pérouse, 13008 Marseille, France</li>
                <li><strong className="text-[var(--color-foreground)]">N° RNA :</strong> W133035692</li>
                <li><strong className="text-[var(--color-foreground)]">SIREN :</strong> 914 156 666</li>
                <li><strong className="text-[var(--color-foreground)]">SIRET (siège) :</strong> 914 156 666 00010</li>
                <li><strong className="text-[var(--color-foreground)]">Code APE :</strong> 9001Z — Arts du spectacle vivant</li>
                <li><strong className="text-[var(--color-foreground)]">Contact :</strong> kwabo@takainside.org</li>
              </ul>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">2. Directeur de publication</h2>
              <p className="text-[var(--color-muted)]">Le Directeur de la publication est le Président de l'association Taka Inside.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">3. Hébergement</h2>
              <p className="text-[var(--color-muted)]">Le site est hébergé par Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">4. Propriété intellectuelle</h2>
              <p className="text-[var(--color-muted)]">Tous les contenus (textes, images, logos, vidéos) présents sur ce site sont la propriété exclusive de Taka Inside ou de ses partenaires. Toute reproduction, distribution ou utilisation sans autorisation préalable est interdite.</p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">5. Cookies</h2>
              <p className="text-[var(--color-muted)]">
                Le site n&apos;utilise que des cookies et stockages locaux strictement nécessaires à son
                fonctionnement : contenu du panier, préférence de thème (clair/sombre) et session d&apos;aperçu
                réservée à l&apos;équipe. Aucun cookie publicitaire, de profilage ou de mesure d&apos;audience
                n&apos;est déposé. Vous pouvez supprimer ces données à tout moment depuis les réglages de
                votre navigateur.
              </p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">6. Contact</h2>
              <p className="text-[var(--color-muted)]">Pour toute question relative aux mentions légales : kwabo@takainside.org</p>
            </article>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
