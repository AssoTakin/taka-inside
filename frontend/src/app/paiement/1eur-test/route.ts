import { NextResponse } from "next/server";

/**
 * Lien court pour le test technique de bout en bout (1 EUR remboursé).
 *
 * Stripe renvoie des URL de la forme `https://checkout.stripe.com/g/pay/cs_live_…#…`
 * dont le fragment porte le jeton de session : tronqué par certains clients de
 * messagerie, le paiement devient impossible (« This link is incomplete »).
 * Cette route fabrique une session fraîche côté serveur puis redirige vers
 * l'URL complète. Elle disparaît une fois le test terminé.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;

  const payload = {
    items: [
      {
        documentId: "x8zikwippj56e30hspsuk35k",
        quantity: 1,
        price: 1,
        name: "Test technique 1 EUR — ne pas commander",
        productType: "digital",
      },
    ],
    customer: {
      email: "kwabo@takainside.org",
      nom: "Dokponou",
      prenom: "Samuel",
      telephone: "+33756987473",
      pays: "FR",
    },
    legal: { cgvAccepted: true, digitalWaiver: true },
    hasDigital: true,
    shipping: { cost: 0, type: "standard" },
  };

  try {
    const res = await fetch(`${origin}/api/create-checkout-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const data = (await res.json()) as { url?: string };
    if (!res.ok || !data.url) {
      return NextResponse.json(
        { error: "Session de paiement indisponible", detail: data },
        { status: 502 }
      );
    }
    return NextResponse.redirect(data.url, 303);
  } catch (error) {
    return NextResponse.json(
      { error: "Erreur technique", detail: String(error) },
      { status: 500 }
    );
  }
}
