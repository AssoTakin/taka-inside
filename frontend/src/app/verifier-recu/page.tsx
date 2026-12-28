import type { Metadata } from "next";
import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import VerifierRecuClient from "@/components/VerifierRecuClient";

export const metadata: Metadata = {
  title: "Vérifier un reçu de don",
  description:
    "Contrôlez l'authenticité d'un reçu de don Taka Inside avec son numéro et son code de contrôle.",
  robots: { index: false, follow: false },
};

export default function VerifierRecuPage() {
  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="sm" overflow="visible">
        <SectionHeader
          as="h1"
          eyebrow="Transparence"
          title="Vérifier un reçu de don"
          titleSize="md"
          rule
        />
      </SectionRoot>

      <section className="py-12 md:py-16 bg-[var(--color-background)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <p className="text-[var(--color-muted)]">
            Chaque reçu fiscal émis par Taka Inside porte un numéro et un code de contrôle. Saisissez
            les deux : nous vérifions dans notre registre des dons que ce reçu correspond bien à un
            versement encaissé.
          </p>

          <div className="bg-[var(--color-card)] rounded-2xl p-6 md:p-8 border border-[var(--color-border)]">
            <VerifierRecuClient />
          </div>

          <p className="text-sm text-[var(--color-muted)]">
            Un reçu dont le code ne correspond pas n&apos;a aucune valeur fiscale. En cas de doute,
            écrivez à{" "}
            <a href="mailto:kwabo@takainside.org" className="underline hover:text-taka-yellow">
              kwabo@takainside.org
            </a>
            .
          </p>
        </div>
      </section>
    </SiteLayout>
  );
}
