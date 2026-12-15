import { Suspense } from "react";
import type { Metadata } from "next";
import SiteLayout from "@/components/layout/SiteLayout";
import CheckoutClient from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Commande",
  description: "Finalisez votre commande Taka Inside en toute sécurité.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <SiteLayout>
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[var(--color-muted)]">
            Chargement du formulaire de commande…
          </div>
        }
      >
        <CheckoutClient />
      </Suspense>
    </SiteLayout>
  );
}
