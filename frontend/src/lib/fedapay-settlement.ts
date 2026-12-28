/**
 * Dénouement d'un paiement FedaPay — point unique partagé par :
 *  - la page de retour (`/api/fedapay/verify`),
 *  - le webhook (`/api/webhooks/fedapay`),
 *  - le cron de réconciliation (`/api/cron/reconcile-fedapay`).
 *
 * Le contexte (articles, donateur, livraison) voyage dans `custom_metadata`
 * posé à la création de la transaction : l'URL de retour n'est jamais crue,
 * puisqu'elle est modifiable par le client.
 */
import {
  getTransaction,
  normalizeStatus,
  xofToEur,
  type FedaPayTransaction,
  type PaymentState,
} from "@/lib/fedapay";
import { fulfilOrder, type OrderContext } from "@/lib/order-fulfillment";
import { createDonation } from "@/lib/donations";

export type SettleOutcome = {
  state: PaymentState;
  kind: "don" | "commande" | "inconnu";
  transactionId: string;
  orderId?: number | string;
  donId?: number | string;
  created?: boolean;
  email?: string;
  message: string;
};

type Metadata = Record<string, any>;

function readMetadata(tx: FedaPayTransaction): Metadata {
  const raw = tx.custom_metadata;
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw as Metadata;
}

function customerPhone(tx: FedaPayTransaction): string {
  const phone = tx.customer?.phone_number;
  if (typeof phone === "string") return phone;
  if (phone && typeof phone === "object") return String(phone.number || "");
  return "";
}

/**
 * Relit la transaction auprès de FedaPay puis crée la commande ou le don.
 * Idempotent : un paiement déjà traité renvoie `created: false`.
 */
export async function settleFedapayTransaction(
  transactionId: string | number
): Promise<SettleOutcome> {
  let tx: FedaPayTransaction;
  try {
    tx = await getTransaction(transactionId);
  } catch (err) {
    return {
      state: "pending",
      kind: "inconnu",
      transactionId: String(transactionId),
      message: `Transaction illisible: ${err instanceof Error ? err.message : "erreur FedaPay"}`,
    };
  }

  const state = normalizeStatus(tx.status);
  const meta = readMetadata(tx);
  const isDonation = String(meta.type || "").toLowerCase() === "don";
  const kind: SettleOutcome["kind"] = isDonation
    ? "don"
    : tx.id && meta.produits
      ? "commande"
      : "inconnu";

  const email = String(meta.email || tx.customer?.email || "").trim();
  const amountXof = Number(tx.amount) || 0;

  if (state !== "paid") {
    return {
      state,
      kind,
      transactionId: String(tx.id || transactionId),
      email,
      message:
        state === "failed"
          ? "Paiement refusé ou annulé"
          : "Paiement en attente de confirmation de l'opérateur",
    };
  }

  if (kind === "inconnu") {
    console.warn(
      `[FedaPay] Transaction ${tx.id} payée sans contexte exploitable (custom_metadata absent) — intervention manuelle requise`
    );
    return {
      state,
      kind,
      transactionId: String(tx.id || transactionId),
      email,
      message: "Paiement confirmé mais contexte manquant : vérifier la transaction dans FedaPay",
    };
  }

  const transactionRef = String(tx.id || transactionId);

  if (isDonation) {
    const result = await createDonation({
      transactionId: `fedapay_${transactionRef}`,
      provider: "fedapay",
      montantEur: Number(meta.total) || xofToEur(amountXof),
      montantXof: amountXof,
      frequence: meta.frequence === "mensuel" ? "mensuel" : "ponctuel",
      email,
      prenom: meta.prenom || tx.customer?.firstname || "",
      nom: meta.nom || tx.customer?.lastname || "",
      telephone: meta.telephone || customerPhone(tx),
      adresse: meta.adresse,
      code_postal: meta.code_postal,
      ville: meta.ville,
      pays: meta.pays,
      message: meta.message,
      newsletter: meta.newsletter === true,
    });

    if (!result) {
      return {
        state,
        kind,
        transactionId: transactionRef,
        email,
        message: "Paiement confirmé mais enregistrement du don impossible (CMS)",
      };
    }

    return {
      state,
      kind,
      transactionId: transactionRef,
      donId: result.don?.documentId || result.don?.id,
      created: result.created,
      email,
      message: result.created ? "Don enregistré et remerciement envoyé" : "Don déjà enregistré",
    };
  }

  const produits = Array.isArray(meta.produits) ? meta.produits : [];
  const ctx: OrderContext = {
    transactionId: `fedapay_${transactionRef}`,
    methode: "fedapay",
    methodeLabel: "Mobile Money (FedaPay)",
    eventId: `fedapay_${transactionRef}`,
    email,
    prenom: meta.prenom || tx.customer?.firstname || "",
    nom: meta.nom || tx.customer?.lastname || "",
    telephone: meta.telephone || customerPhone(tx),
    adresse: meta.adresse,
    code_postal: meta.code_postal,
    ville: meta.ville,
    pays: meta.pays,
    produits,
    total: Number(meta.total) || xofToEur(amountXof),
    montantPayeLocal: amountXof,
    deviseLocale: "XOF",
    coutLivraison: Number(meta.cout_livraison) || 0,
    poidsKg: Number(meta.poids_kg) || 0,
    shippingType: meta.shipping_type,
    typeLivraison: meta.type_livraison,
    needsInvoice: meta.needs_invoice === true || meta.type_livraison === "physique",
    adresseFacturation: null,
  };

  const { order, created } = await fulfilOrder(ctx);

  return {
    state,
    kind,
    transactionId: transactionRef,
    orderId: order?.documentId || order?.id,
    created,
    email,
    message: created ? "Commande créée et e-mail envoyé" : "Commande déjà existante",
  };
}
