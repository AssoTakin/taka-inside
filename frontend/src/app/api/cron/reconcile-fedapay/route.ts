import { NextRequest, NextResponse } from "next/server";
import { settleFedapayTransaction } from "@/lib/fedapay-settlement";

/**
 * Réconciliation FedaPay — filet de sécurité si le webhook n'arrive pas
 * (URL non déclarée dans le dashboard, coupure réseau, 500 transitoire).
 *
 * Liste les transactions récentes et rejoue celles qui sont approuvées mais
 * qui n'ont pas encore produit de commande / don (idempotent).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FEDAPAY_API = "https://api.fedapay.com/v1";

async function listRecentTransactions(limit = 30) {
  const key = process.env.FEDAPAY_SECRET_KEY;
  if (!key) throw new Error("FEDAPAY_SECRET_KEY manquante");

  // `/v1/transactions` sans `/search` répond `400 — Invoquer /v1/transactions
  // est obsolète` : la liste paginée vit sur `/transactions/search`.
  // Le filtre `status` y est ignoré (on reçoit tous les états) : le tri par
  // statut reste fait côté code, juste en dessous.
  const res = await fetch(`${FEDAPAY_API}/transactions/search?per_page=${limit}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`FedaPay ${res.status}`);
  const json = await res.json();
  const list = json?.transactions ?? json?.data ?? json?.["v1/transactions"] ?? [];
  return Array.isArray(list) ? list : [];
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const provided =
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    req.nextUrl.searchParams.get("secret");

  if (secret && provided !== secret) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    const transactions = await listRecentTransactions(30);
    const results: any[] = [];

    for (const tx of transactions) {
      if (String(tx.status).toLowerCase() !== "approved") continue;
      const outcome = await settleFedapayTransaction(tx.id);
      if (outcome.created) results.push(outcome);
    }

    return NextResponse.json({ checked: transactions.length, settled: results.length, results });
  } catch (err) {
    console.error("[Cron FedaPay]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur" },
      { status: 500 }
    );
  }
}
