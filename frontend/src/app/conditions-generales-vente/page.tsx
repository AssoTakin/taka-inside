import SiteLayout from "@/components/layout/SiteLayout";
import { LegalSections } from "@/components/legal/LegalSections";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getLegalPageData } from "@/lib/legal-page-data";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conditions Générales de Vente",
  description:
    "CGV de la boutique Taka Inside : produits, prix, livraison, droit de rétractation et réclamations.",
};

export const revalidate = 300;

export default async function CGVPage() {
  const { title, sections } = await getLegalPageData("conditions-generales-vente");

  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="sm" overflow="visible">
        <SectionHeader
          as="h1"
          eyebrow="Informations légales"
          title={title}
          titleSize="md"
          rule
        />
      </SectionRoot>

      <section className="py-12 md:py-16 bg-[var(--color-background)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[var(--color-card)] rounded-2xl p-6 md:p-8 border border-[var(--color-border)]">
            <LegalSections sections={sections} />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
