import type { Metadata } from "next";
import SiteLayout from "@/components/layout/SiteLayout";
import CheckoutClient from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Commande",
  description: "Finalisez votre commande Taka Inside en toute sécurité.",
  robots: { index: false, follow: false },
};

// Le statut de retour (`?status=cancelled`) est lu côté serveur : pas de
// `useSearchParams` donc pas de `Suspense`, et le formulaire complet figure
// dans le HTML initial au lieu d'un état « chargement ».
export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;

  return (
    <SiteLayout>
      <CheckoutClient cancelled={status === "cancelled"} />
    </SiteLayout>
  );
}
