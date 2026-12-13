import type { ReactNode } from "react";
import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conditions Générales de Vente",
  description:
    "CGV de la boutique Taka Inside : produits, prix, livraison, droit de rétractation et réclamations.",
};

const articles: { title: string; body: ReactNode }[] = [
  {
    title: "1. Objet et identité du vendeur",
    body: (
      <>
        Les présentes Conditions Générales de Vente (CGV) régissent les ventes conclues sur la
        boutique en ligne de <strong>Taka Inside</strong>, association déclarée loi 1901 (RNA
        W133035692, SIREN 914 156 666), dont le siège est situé 1 boulevard de la Pérouse, 13008
        Marseille, France. Contact : kwabo@takainside.org. Elles s&apos;appliquent à toute commande
        passée sur takainside.org.
      </>
    ),
  },
  {
    title: "2. Produits",
    body: (
      <>
        Les produits proposés (albums et singles numériques, textile, objets culturels) sont décrits
        avec la plus grande exactitude possible. Les photographies sont illustratives ; de légères
        variations de couleur ou de finition peuvent exister. Les offres sont valables dans la
        limite des stocks disponibles. Un contenu numérique dont le fichier n&apos;est pas encore
        disponible est signalé « Bientôt disponible » et ne peut pas être commandé.
      </>
    ),
  },
  {
    title: "3. Prix",
    body: (
      <>
        Les prix sont indiqués en euros, toutes taxes comprises, hors frais de livraison. Les frais
        de livraison sont affichés avant validation du paiement. Taka Inside se réserve le droit de
        modifier ses prix à tout moment ; le prix applicable est celui affiché au moment de la
        commande. Une facture peut être obtenue sur demande à kwabo@takainside.org.
      </>
    ),
  },
  {
    title: "4. Commande et acceptation des CGV",
    body: (
      <>
        La commande n&apos;est définitive qu&apos;après acceptation expresse des présentes CGV (case
        à cocher) et confirmation du paiement. Un e-mail de confirmation est envoyé à
        l&apos;adresse indiquée. Taka Inside se réserve le droit de refuser une commande en cas de
        litige antérieur, de suspicion de fraude ou d&apos;indisponibilité du produit.
      </>
    ),
  },
  {
    title: "5. Paiement",
    body: (
      <>
        Le paiement est sécurisé et réalisé via <strong>Stripe</strong> (carte bancaire) ou{" "}
        <strong>FedaPay</strong> (Mobile Money). Aucune donnée bancaire n&apos;est stockée par Taka
        Inside. La commande est validée après confirmation du paiement par le prestataire.
      </>
    ),
  },
  {
    title: "6. Livraison",
    body: (
      <>
        <p className="mb-3">
          <strong>Produits physiques</strong> : expédition via BeniExpress au Bénin ou par services
          postaux à l&apos;international, sous 2 à 5 jours ouvrés au Bénin et 7 à 21 jours à
          l&apos;international après confirmation du paiement. Les frais et le mode de livraison
          sont calculés avant paiement. En cas de retard, le client est informé par e-mail.
        </p>
        <p>
          <strong>Contenus numériques</strong> : livrés par e-mail avec un lien de téléchargement
          sécurisé dès confirmation du paiement. Le lien est valable 30 jours et permet trois
          téléchargements.
        </p>
      </>
    ),
  },
  {
    title: "7. Droit de rétractation",
    body: (
      <>
        <p className="mb-3">
          <strong>Produits physiques</strong> : conformément aux articles L221-18 et suivants du
          code de la consommation, le consommateur dispose de <strong>quatorze (14) jours</strong> à
          compter de la réception du produit pour exercer son droit de rétractation, sans motif ni
          pénalité. Le produit doit être retourné dans son état d&apos;origine, non porté et non
          lavé ; les frais de retour sont à la charge du client. Le remboursement intervient dans
          les 14 jours suivant la réception du retour.
        </p>
        <p>
          <strong>Contenus numériques</strong> : conformément à l&apos;article L221-28 13° du code
          de la consommation, le droit de rétractation ne peut être exercé lorsque
          l&apos;exécution a commencé avec l&apos;accord préalable exprès du consommateur et son
          renoncement exprès à ce droit. Ce renoncement est recueilli au moment du paiement, par une
          case dédiée, pour tout panier contenant un contenu numérique.
        </p>
      </>
    ),
  },
  {
    title: "8. Garanties et réclamations",
    body: (
      <>
        Les produits bénéficient de la garantie légale de conformité et de la garantie des vices
        cachés. Toute réclamation doit être adressée à kwabo@takainside.org avec le numéro de
        commande ; une réponse est apportée sous 15 jours ouvrés. En cas de désaccord persistant, le
        client peut recourir gratuitement à un médiateur de la consommation ou, à défaut, aux
        juridictions compétentes.
      </>
    ),
  },
  {
    title: "9. Responsabilité et force majeure",
    body: (
      <>
        Taka Inside ne saurait être tenue responsable des retards dus à un cas de force majeure, à
        une adresse erronée communiquée par le client ou à une indisponibilité temporaire des
        services de paiement ou de livraison.
      </>
    ),
  },
  {
    title: "10. Droit applicable",
    body: (
      <>
        Les présentes CGV sont soumises au droit français. Les dispositions impératives protégeant
        les consommateurs du pays de résidence du client demeurent applicables. Le texte de
        référence est celui publié sur cette page à la date de la commande.
      </>
    ),
  },
];

export default function CGVPage() {
  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="sm" overflow="visible">
        <SectionHeader
          as="h1"
          eyebrow="Informations légales"
          title="Conditions Générales de Vente"
          titleSize="md"
          rule
        />
      </SectionRoot>

      <section className="py-12 md:py-16 bg-[var(--color-background)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[var(--color-card)] rounded-2xl p-6 md:p-8 border border-[var(--color-border)] space-y-8">
            <p className="text-sm text-[var(--color-muted)]">
              Dernière mise à jour : 7 décembre 2026.
            </p>

            {articles.map((article) => (
              <article key={article.title}>
                <h2 className="font-display text-xl font-bold mb-3">{article.title}</h2>
                <div className="text-[var(--color-muted)] space-y-2">{article.body}</div>
              </article>
            ))}

            <article>
              <h2 className="font-display text-xl font-bold mb-3">11. Contact</h2>
              <p className="text-[var(--color-muted)]">
                Taka Inside — 1 boulevard de la Pérouse, 13008 Marseille, France.
                <br />
                E-mail :{" "}
                <a className="underline" href="mailto:kwabo@takainside.org">
                  kwabo@takainside.org
                </a>
              </p>
            </article>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
