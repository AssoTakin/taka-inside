import { NextResponse } from "next/server";

/**
 * Route désactivée.
 *
 * Elle créait une commande Strapi à partir d'un panier et d'un montant fournis
 * par le navigateur, sans preuve de paiement : n'importe qui pouvait générer un
 * token de téléchargement valable 7 jours pour un produit numérique sans payer.
 *
 * Les commandes sont désormais créées uniquement par les webhooks de paiement
 * (`/api/webhooks/stripe`, `/api/webhooks/fedapay`), après vérification de la
 * signature et du statut de la transaction.
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Cette route est désactivée. Les commandes sont créées par le webhook du prestataire de paiement.",
      code: "GONE",
    },
    { status: 410, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET() {
  return NextResponse.json(
    { error: "Méthode non autorisée.", code: "GONE" },
    { status: 410, headers: { "Cache-Control": "no-store" } }
  );
}
