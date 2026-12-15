import { NextRequest, NextResponse } from "next/server";
import { computeShippingOptions, estimateCartWeight } from "@/lib/shipping";
import { DEFAULT_COUNTRY } from "@/config/shipping";

// Frais de livraison affiches dans le panier.
// Le calcul vit dans src/lib/shipping.ts : la meme fonction sert a facturer la
// commande, donc le montant affiche et le montant debite coincident toujours.
// La reponse porte les DEUX modes (standard + express), calcules en une seule
// lecture du CMS, pour que la page de commande n'ait pas a multiplier un tarif.

async function handleQuote(pays: string | null, poids: number | null) {
  const weight = poids && poids > 0 ? poids : estimateCartWeight(1);
  const options = await computeShippingOptions({
    pays: pays || DEFAULT_COUNTRY,
    weightKg: weight,
  });

  return NextResponse.json({
    pays: options.standard.pays,
    poids_kg: options.standard.weightKg,
    currency: "EUR",
    source: options.source,
    // Forme historique (compatibilite) : le mode standard.
    type_livraison: "standard",
    frais_livraison: options.standard.cost,
    delai_estime_jours: options.standard.days,
    // Les deux options, telles qu'elles seront facturees.
    standard: {
      frais_livraison: options.standard.cost,
      delai_estime_jours: options.standard.days,
    },
    express: {
      frais_livraison: options.express.cost,
      delai_estime_jours: options.express.days,
    },
  });
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams;
  try {
    return await handleQuote(query.get("pays"), Number(query.get("poids") ?? query.get("poids_kg")));
  } catch (err) {
    console.error("[Livraison] Error:", err);
    return NextResponse.json({ error: "Calcul de livraison indisponible" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  try {
    const poids = Number(body.poids ?? body.poids_kg);
    // Le pays vient du champ `pays` uniquement : un code postal n'est pas un pays.
    return await handleQuote(body.pays ?? null, Number.isFinite(poids) ? poids : null);
  } catch (err) {
    console.error("[Livraison] Error:", err);
    return NextResponse.json({ error: "Calcul de livraison indisponible" }, { status: 503 });
  }
}
