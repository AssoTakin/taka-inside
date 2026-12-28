/**
 * Client FedaPay (mobile money Bénin / Togo / Côte d'Ivoire).
 *
 * Règles tenues ici :
 *  - la clé secrète vit uniquement dans les variables d'environnement ;
 *  - l'état d'une transaction est TOUJOURS relu auprès de l'API FedaPay
 *    (`GET /v1/transactions/:id`), jamais déduit d'un paramètre d'URL :
 *    un utilisateur peut appeler l'URL de retour avec `?status=approved`.
 */
import crypto from "crypto";

const FEDAPAY_API = "https://api.fedapay.com/v1";

/** Parité fixe du franc CFA. */
export const EUR_TO_XOF = 655.957;

export type FedaPayTransaction = {
  id: number;
  reference?: string;
  amount?: number;
  status?: string;
  merchant_reference?: string | null;
  custom_metadata?: Record<string, unknown> | null;
  callback_url?: string | null;
  currency?: { iso?: string } | null;
  customer?: {
    firstname?: string | null;
    lastname?: string | null;
    email?: string | null;
    phone_number?: { number?: string | null } | string | null;
  } | null;
  mode?: string | null;
  created_at?: string | null;
  approved_at?: string | null;
};

export type PaymentState = "paid" | "pending" | "failed";

export class FedaPayError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "FedaPayError";
    this.status = status;
  }
}

export function fedapayConfigured(): boolean {
  return Boolean(process.env.FEDAPAY_SECRET_KEY);
}

async function fedapayRequest<T>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<T> {
  const key = process.env.FEDAPAY_SECRET_KEY;
  if (!key) throw new FedaPayError("FEDAPAY_SECRET_KEY manquante", 503);

  // FedaPay passe par Cloudflare : un 502/504 isolé arrive sans que la requête
  // soit invalide. On retente deux fois avant de déclarer l'échec, sinon un
  // incident réseau passager se transforme en « paiement impossible ».
  let res: Response | null = null;
  let text = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    res = await fetch(`${FEDAPAY_API}${path}`, {
      method: init.method || "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "TakaInside/1.0 (+https://takainside.org)",
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    text = await res.text();
    if (res.ok || ![429, 502, 503, 504].includes(res.status)) break;
    if (attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  if (!res) throw new FedaPayError("FedaPay injoignable", 502);
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const detail =
      json?.message || json?.error?.message || text?.slice(0, 200) || res.statusText;
    throw new FedaPayError(`FedaPay ${res.status} — ${detail}`, res.status);
  }

  return json as T;
}

function unwrapTransaction(json: any): FedaPayTransaction {
  const payload = json?.["v1/transaction"] ?? json?.transaction ?? json?.data ?? json;
  if (!payload || typeof payload !== "object") {
    throw new FedaPayError("Réponse FedaPay inattendue", 502);
  }
  return payload as FedaPayTransaction;
}

export async function createTransaction(body: Record<string, unknown>): Promise<FedaPayTransaction> {
  // L'API FedaPay attend les champs **à la racine** : l'enveloppe
  // `{ transaction: … }` fait répondre « Paramètre manquant currency ».
  try {
    const json = await fedapayRequest<any>("/transactions", { method: "POST", body });
    return unwrapTransaction(json);
  } catch (err) {
    // `merchant_reference` est unique côté FedaPay. Si la réponse d'une création
    // réussie se perd (502 Cloudflare, délai dépassé), la reprise se solde par
    // un `400 — merchant_reference n'est pas disponible` : le client verrait un
    // échec alors qu'une transaction l'attend. On retrouve celle-ci par
    // référence et on la réutilise.
    const ref = typeof body.merchant_reference === "string" ? body.merchant_reference : null;
    if (!ref || !(err instanceof FedaPayError) || err.status !== 400) throw err;
    const existing = await findTransactionByMerchantReference(ref).catch(() => null);
    if (existing) {
      console.warn(`[FedaPay] Création rejouée, transaction ${existing.id} réutilisée (${ref})`);
      return existing;
    }
    throw err;
  }
}

/**
 * Retrouve une transaction par `merchant_reference`
 * (`GET /transactions/search?merchant_reference=…` → `{ "v1/transactions": […] }`).
 * `/v1/transactions` sans `/search` répond `400 — Invoquer /v1/transactions est
 * obsolète`.
 */
export async function findTransactionByMerchantReference(
  ref: string
): Promise<FedaPayTransaction | null> {
  const json = await fedapayRequest<any>(
    `/transactions/search?merchant_reference=${encodeURIComponent(ref)}`
  );
  const list = json?.["v1/transactions"] ?? json?.transactions ?? json?.data;
  const first = Array.isArray(list) ? list[0] : null;
  if (!first || typeof first !== "object") return null;
  return unwrapTransaction({ "v1/transaction": first });
}

export async function getTransaction(id: number | string): Promise<FedaPayTransaction> {
  const json = await fedapayRequest<any>(`/transactions/${encodeURIComponent(String(id))}`);
  return unwrapTransaction(json);
}

export async function updateTransaction(
  id: number | string,
  body: Record<string, unknown>
): Promise<FedaPayTransaction> {
  const json = await fedapayRequest<any>(`/transactions/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    body,
  });
  return unwrapTransaction(json);
}

/**
 * Jeton de paiement : `/transactions/:id/token` renvoie `{ token, url }`.
 * On renvoie l'**URL** (`https://process.fedapay.com/<token>`) : le jeton seul
 * n'est pas une adresse de paiement.
 */
export async function getPaymentUrl(id: number | string): Promise<string | null> {
  try {
    const json = await fedapayRequest<any>(`/transactions/${encodeURIComponent(String(id))}/token`, {
      method: "POST",
    });
    const url = json?.url || json?.["v1/transaction"]?.url;
    if (url) return url;
    const token = json?.token || json?.["v1/transaction"]?.token;
    return token ? `https://process.fedapay.com/${token}` : null;
  } catch (err) {
    console.error("[FedaPay] Jeton de paiement indisponible:", err);
    return null;
  }
}

/** Normalise les statuts FedaPay vers trois états utilisables. */
export function normalizeStatus(status: unknown): PaymentState {
  const value = String(status || "").toLowerCase();
  if (["approved", "transferred", "paid", "success", "succeeded"].includes(value)) return "paid";
  if (["declined", "canceled", "cancelled", "failed", "expired", "refunded"].includes(value)) {
    return "failed";
  }
  return "pending";
}

/**
 * Vérifie l'en-tête X-FEDAPAY-SIGNATURE.
 *
 * FedaPay peut envoyer `t=<timestamp>,s=<hmac>` (HMAC-SHA256 de `t.body`)
 * ou l'empreinte seule. On accepte les deux formes ; en cas d'échec, le
 * webhook ne fait pas foi : la transaction est de toute façon relue auprès
 * de l'API avant tout traitement.
 */
export function verifyWebhookSignature(
  rawBody: string,
  header: string | null,
  secret: string | null | undefined
): boolean {
  if (!secret || !header) return false;

  const parts = header.split(",").reduce<Record<string, string>>((acc, chunk) => {
    const [k, v] = chunk.split("=");
    if (k && v) acc[k.trim()] = v.trim();
    return acc;
  }, {});

  const timestamp = parts.t || parts.timestamp;
  const signature = parts.s || parts.signature || (header.includes("=") ? "" : header.trim());
  if (!signature) return false;

  const candidates = [
    timestamp ? `${timestamp}.${rawBody}` : null,
    rawBody,
  ].filter(Boolean) as string[];

  for (const payload of candidates) {
    const digest = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
    try {
      if (
        digest.length === signature.length &&
        crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature))
      ) {
        return true;
      }
    } catch {
      /* longueurs différentes : on essaie la variante suivante */
    }
  }

  return false;
}

export function eurToXof(amountEur: number): number {
  return Math.round(amountEur * EUR_TO_XOF);
}

export function xofToEur(amountXof: number): number {
  return Math.round((amountXof / EUR_TO_XOF) * 100) / 100;
}
