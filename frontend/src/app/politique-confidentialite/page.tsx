import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Politique de Confidentialité",
  description:
    "Données personnelles, finalités, durées de conservation et droits RGPD chez Taka Inside.",
};

export default function PolitiqueConfidentialitePage() {
  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="sm" overflow="visible">
        <SectionHeader
          as="h1"
          eyebrow="Informations légales"
          title="Politique de Confidentialité"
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

            <article>
              <h2 className="font-display text-xl font-bold mb-3">1. Responsable du traitement</h2>
              <p className="text-[var(--color-muted)]">
                <strong>Taka Inside</strong>, association déclarée loi 1901 (RNA W133035692, SIREN
                914 156 666), 1 boulevard de la Pérouse, 13008 Marseille, France, est responsable
                des traitements décrits ci-dessous. Contact : kwabo@takainside.org. Aucun délégué à
                la protection des données (DPO) n&apos;a été désigné ; les demandes sont traitées
                par le responsable de l&apos;association.
              </p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">2. Données collectées</h2>
              <ul className="text-[var(--color-muted)] list-disc pl-5 space-y-2">
                <li>
                  <strong>Commandes</strong> : nom, prénom, e-mail, téléphone, adresse de livraison
                  et de facturation, pays, contenu du panier, montant.
                </li>
                <li>
                  <strong>Dons</strong> : nom, e-mail, montant, moyen de paiement choisi (aucune
                  donnée de carte n&apos;est stockée par Taka Inside).
                </li>
                <li>
                  <strong>Formulaires</strong> (contact, bénévolat, newsletter) : nom, e-mail,
                  message et informations que vous choisissez de transmettre.
                </li>
                <li>
                  <strong>Technique</strong> : journaux de connexion et d&apos;erreurs (adresse IP,
                  horodatage, navigateur) conservés par l&apos;hébergeur pour la sécurité du site.
                </li>
              </ul>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">3. Finalités et bases légales</h2>
              <ul className="text-[var(--color-muted)] list-disc pl-5 space-y-2">
                <li>
                  Gérer les commandes, la livraison et les contenus numériques — exécution du
                  contrat.
                </li>
                <li>Traiter les dons et délivrer les reçus fiscaux — exécution du contrat et obligations légales.</li>
                <li>Répondre aux messages et demandes de bénévolat — intérêt légitime.</li>
                <li>
                  Envoyer la newsletter et les informations sur nos activités — consentement, que
                  vous pouvez retirer à tout moment.
                </li>
                <li>Conserver les pièces comptables — obligation légale.</li>
                <li>Assurer la sécurité du site et prévenir la fraude — intérêt légitime.</li>
              </ul>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">4. Destinataires et sous-traitants</h2>
              <p className="text-[var(--color-muted)] mb-3">
                Vos données ne sont jamais vendues. Elles sont accessibles aux membres habilités de
                Taka Inside et aux prestataires suivants, agissant sur instruction :
              </p>
              <ul className="text-[var(--color-muted)] list-disc pl-5 space-y-2">
                <li>
                  <strong>Vercel Inc.</strong> — hébergement du site (États-Unis / Union européenne).
                </li>
                <li>
                  <strong>Railway Corp.</strong> — hébergement du CMS Strapi et de la base de
                  données.
                </li>
                <li>
                  <strong>Stripe Payments Europe Ltd.</strong> — paiements par carte bancaire.
                </li>
                <li>
                  <strong>FedaPay</strong> — paiements Mobile Money.
                </li>
                <li>
                  <strong>Resend (Plus Five Five, Inc.)</strong> — envoi des e-mails transactionnels
                  (confirmations, liens de téléchargement, reçus).
                </li>
                <li>
                  <strong>Cloudflare, Inc.</strong> — stockage des fichiers numériques (R2).
                </li>
                <li>
                  <strong>BeniExpress</strong> et services postaux — livraison des produits
                  physiques (nom, adresse, téléphone).
                </li>
              </ul>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">5. Transferts hors Union européenne</h2>
              <p className="text-[var(--color-muted)]">
                Certains prestataires (Vercel, Railway, Resend, Cloudflare, Stripe) peuvent traiter
                des données aux États-Unis. Ces transferts sont encadrés par les clauses
                contractuelles types de la Commission européenne et, le cas échéant, par le Data
                Privacy Framework UE–États-Unis.
              </p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">6. Durées de conservation</h2>
              <ul className="text-[var(--color-muted)] list-disc pl-5 space-y-2">
                <li>Commandes et factures : 10 ans (obligation comptable).</li>
                <li>Dons et reçus fiscaux : 10 ans.</li>
                <li>Messages de contact et candidatures bénévoles : 3 ans après le dernier échange.</li>
                <li>Newsletter : jusqu&apos;au retrait du consentement, puis suppression sous 30 jours.</li>
                <li>Journaux techniques : 12 mois maximum.</li>
              </ul>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">7. Vos droits</h2>
              <p className="text-[var(--color-muted)] mb-3">
                Conformément au RGPD et à la loi Informatique et Libertés, vous disposez des droits
                d&apos;accès, de rectification, d&apos;effacement, de limitation, d&apos;opposition
                et de portabilité, ainsi que du droit de retirer votre consentement à tout moment.
              </p>
              <p className="text-[var(--color-muted)]">
                Pour exercer ces droits :{" "}
                <a className="underline" href="mailto:kwabo@takainside.org">
                  kwabo@takainside.org
                </a>
                . Une réponse est apportée sous un mois. En cas de désaccord, vous pouvez saisir la
                CNIL (www.cnil.fr) ou l&apos;autorité de protection des données de votre pays.
              </p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">8. Cookies et stockage local</h2>
              <p className="text-[var(--color-muted)]">
                Le site n&apos;utilise aucun cookie publicitaire ni outil de mesure d&apos;audience.
                Seuls des stockages strictement nécessaires au fonctionnement sont utilisés :
                panier, préférence de thème et session d&apos;administration. Ils ne nécessitent pas
                de consentement préalable.
              </p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">9. Sécurité</h2>
              <p className="text-[var(--color-muted)]">
                Les échanges sont chiffrés (HTTPS). L&apos;accès aux données est restreint aux
                personnes habilitées et protégé par authentification. Les paiements sont traités
                exclusivement par Stripe et FedaPay : aucune donnée bancaire ne transite ni
                n&apos;est stockée sur nos serveurs.
              </p>
            </article>

            <article>
              <h2 className="font-display text-xl font-bold mb-3">10. Modifications</h2>
              <p className="text-[var(--color-muted)]">
                Cette politique peut être mise à jour pour refléter un changement de service ou de
                réglementation. La date de dernière révision figure en tête de page.
              </p>
            </article>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
