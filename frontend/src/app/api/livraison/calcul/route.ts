import { NextRequest, NextResponse } from "next/server";
import { computeShipping, estimateCartWeight } from "@/lib/shipping";

// Frais de livraison affiches dans le panier.
// Le calcul vit dans src/lib/shipping.ts : la meme fonction sert a facturer la
// commande, donc le montant affiche et le montant debite coincident toujours.

function quoteResponse(q: Awaited<ReturnType<typeof computeShipping>>) {
  return NextResponse.json({
    pays: q.pays,
    type_livraison: q.type,
    poids_kg: q.weightKg,
    frais_livraison: q.cost,
    delai_estime_jours: q.days,
    currency: "EUR",
    source: q.source,
  });
}

async function handleQuote(pays: string | null, type: string | null, poids: number | null) {
  const weight = poids && poids > 0 ? poids : estimateCartWeight(1);
  try {
    const q = await computeShipping({
      pays: pays || "FR",
      type: type === "express" ? "express" : "standard",
      weightKg: weight,
    });
    return quoteResponse(q);
  } catch (err) {
    console.error("[Livraison] Error:", err);
    return quoteResponse(await computeShipping({ pays: "FR", weightKg: 0.3 }));
  }
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams;
  return handleQuote(
    query.get("pays"),
    query.get("type_livraison"),
    Number(query.get("poids"))
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return handleQuote(
    body.pays ?? body.codePostal ?? "FR",
    body.type_livraison ?? null,
    Number(body.poids)
  );
}
