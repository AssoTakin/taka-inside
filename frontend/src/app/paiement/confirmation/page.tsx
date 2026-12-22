import type { Metadata } from "next";
import SiteLayout from "@/components/layout/SiteLayout";
import ConfirmationClient from "./ConfirmationClient";

export const metadata: Metadata = {
  title: "Paiement",
  robots: { index: false, follow: false },
};

// Page serveur : SiteLayout/Header/Footer sont des composants serveur asynchrones.
// Le rendu client (query params, vérification Stripe) vit dans ConfirmationClient
// pour éviter l'erreur React #482 « async Client Component ».
export default function ConfirmationPage() {
  return (
    <SiteLayout>
      <ConfirmationClient />
    </SiteLayout>
  );
}
