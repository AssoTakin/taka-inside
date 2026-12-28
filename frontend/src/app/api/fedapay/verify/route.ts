import { NextRequest, NextResponse } from "next/server";
import { settleFedapayTransaction } from "@/lib/fedapay-settlement";

/**
 * Retour de paiement FedaPay.
 *
 * La page de confirmation appelle cette route avec l'identifiant de
 * transaction : l'état est relu auprès de FedaPay (jamais le paramètre
 * `status` de l'URL), puis la commande ou le don est créé si nécessaire.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const tx = req.nextUrl.searchParams.get("tx") || req.nextUrl.searchParams.get("id");
  if (!tx || !/^[0-9]+$/.test(tx)) {
    return NextResponse.json({ error: "Transaction manquante" }, { status: 400 });
  }

  const outcome = await settleFedapayTransaction(tx);
  return NextResponse.json(
    {
      state: outcome.state,
      kind: outcome.kind,
      transactionId: outcome.transactionId,
      orderId: outcome.orderId ?? null,
      donId: outcome.donId ?? null,
      email: outcome.email ?? null,
      message: outcome.message,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
