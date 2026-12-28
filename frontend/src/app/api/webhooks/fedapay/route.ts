import { NextRequest, NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/fedapay";
import { settleFedapayTransaction } from "@/lib/fedapay-settlement";

/**
 * Webhook FedaPay (transaction.approved / declined / canceled).
 *
 * La signature est vérifiée si FEDAPAY_WEBHOOK_SECRET est configurée. Dans
 * tous les cas, l'état est relu auprès de l'API : un webhook forgé ne peut
 * donc pas créer de commande.
 */
export const dynamic = "force-dynamic";

function extractTransactionId(payload: any): string | null {
  const candidate =
    payload?.entity?.id ??
    payload?.["v1/transaction"]?.id ??
    payload?.transaction?.id ??
    payload?.data?.id ??
    payload?.id;
  if (candidate === undefined || candidate === null) return null;
  const value = String(candidate);
  return /^[0-9]+$/.test(value) ? value : null;
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const signature = req.headers.get("x-fedapay-signature");

  const secret = process.env.FEDAPAY_WEBHOOK_SECRET;
  if (secret && !verifyWebhookSignature(raw, signature, secret)) {
    console.warn("[FedaPay] Webhook ignoré : signature invalide");
    return NextResponse.json({ error: "Signature invalide" }, { status: 401 });
  }

  let payload: any = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    return NextResponse.json({ error: "Payload illisible" }, { status: 400 });
  }

  // FedaPay peut être configuré sur « tous les événements » : les événements
  // payout.*, customer.*, payment_request.* portent un entity.id qui n'est PAS
  // une transaction. On ne traite donc que la famille transaction.* pour éviter
  // qu'un identifiant homonyme ne réconcilie la mauvaise transaction.
  const eventName: string = String(payload?.name ?? payload?.event ?? "");
  if (eventName && !eventName.startsWith("transaction.")) {
    return NextResponse.json({ received: true, ignored: eventName });
  }

  const transactionId = extractTransactionId(payload);
  if (!transactionId) {
    console.warn("[FedaPay] Webhook sans identifiant de transaction:", raw.slice(0, 300));
    return NextResponse.json({ received: true, ignored: "transaction absente" });
  }

  const outcome = await settleFedapayTransaction(transactionId);
  console.log(
    `[FedaPay] Webhook ${payload?.name || payload?.event || "?"} tx=${transactionId} → ${outcome.state} (${outcome.message})`
  );

  // Toujours 200 : sinon FedaPay rejoue indéfiniment. Les erreurs sont
  // rattrapées par le cron de réconciliation.
  return NextResponse.json({
    received: true,
    state: outcome.state,
    kind: outcome.kind,
    orderId: outcome.orderId ?? null,
    donId: outcome.donId ?? null,
  });
}
