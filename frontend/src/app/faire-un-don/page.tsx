import type { Metadata } from "next";
import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import DonationForm from "./DonationForm";
import { fetchStrapiList } from "@/lib/api";
import { groupDonAmounts } from "@/lib/don-amounts";

export const metadata: Metadata = {
  title: "Faire un don",
  description:
    "Soutenez Taka Inside : vos dons financent la promotion des cultures béninoises en France et au Bénin. Paiement sécurisé par carte bancaire ou Mobile Money.",
};

export const dynamic = "force-dynamic";

async function getAmounts() {
  try {
    const raw = await fetchStrapiList("don-configs?sort[0]=ordre:asc", { revalidate: 300 });
    return groupDonAmounts(raw);
  } catch {
    return groupDonAmounts([]);
  }
}

export default async function FaireUnDonPage() {
  const amounts = await getAmounts();
  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="md" overflow="visible">
        <SectionHeader
          as="h1"
          eyebrow="Soutenir l'association"
          title="Faire un don"
          description="Chaque don soutient nos projets culturels au Bénin et la diffusion des artistes que nous accompagnons."
          titleSize="lg"
          rule
        />
      </SectionRoot>

      <section className="bg-[var(--color-background)] py-12 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <DonationForm initialAmounts={amounts} />

          <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-[var(--color-muted)]">
            Taka Inside est une association loi 1901 reconnue d&apos;intérêt général. Vos dons ouvrent droit à
            une réduction d&apos;impôt de 66&nbsp;% dans les conditions prévues par les articles 200 et 238 bis
            du Code général des impôts. Un justificatif de don numéroté vous est envoyé par e-mail
            immédiatement après le paiement&nbsp;; il récapitule le montant, la date et le moyen de paiement.
          </p>
        </div>
      </section>
    </SiteLayout>
  );
}
