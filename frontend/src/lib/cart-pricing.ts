/**
 * Tarification serveur du panier.
 *
 * Le prix ne doit JAMAIS venir du navigateur : un panier modifié (localStorage,
 * requête forgée) permettait d'acheter un produit au montant de son choix.
 * Ici, chaque ligne est rapprochée du catalogue Strapi et le prix, le nom et le
 * type sont réécrits avec les valeurs de la base. Seul le prix « soutien » reste
 * libre, et il est borné au minimum configuré sur le produit.
 */

export const DIGITAL_TYPES = ["digital", "album", "single"] as const;

export interface CartItemInput {
  id?: string | number;
  documentId?: string;
  name?: string;
  price?: number | string;
  quantity?: number | string;
  productType?: string;
  isSupport?: boolean;
}

export interface CatalogProduct {
  id: number;
  documentId: string;
  slug: string;
  titre: string;
  prix: number;
  type: string;
  hasDigitalFile: boolean;
  soutienMinSupplement: number;
}

export interface PricedItem {
  id: string;
  documentId: string;
  name: string;
  price: number;
  quantity: number;
  productType: string;
  isDigital: boolean;
  isSupport: boolean;
}

export class CartPricingError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "CartPricingError";
    this.status = status;
  }
}

export function isDigitalType(type: unknown): boolean {
  return DIGITAL_TYPES.includes(String(type).toLowerCase() as (typeof DIGITAL_TYPES)[number]);
}

/** Nettoie un id de panier : `123`, `h96ocx4d…`, `h96ocx4d…-support`. */
export function parseItemKey(item: CartItemInput): { key: string; isSupport: boolean } {
  const raw = String(item.documentId || item.id || "").trim();
  const isSupport = Boolean(item.isSupport) || raw.endsWith("-support");
  const key = raw.replace(/-support$/, "");
  return { key, isSupport };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Construit les lignes facturables à partir du catalogue (fonction pure,
 * testée sans réseau). `lookup` reçoit la clé de panier et renvoie le produit
 * Strapi correspondant, ou undefined s'il n'existe pas / n'est pas publié.
 */
export function buildPricedItems(
  items: CartItemInput[],
  lookup: (key: string) => CatalogProduct | undefined
): PricedItem[] {
  if (!Array.isArray(items) || items.length === 0) {
    throw new CartPricingError("Panier vide", 400);
  }
  if (items.length > 20) {
    throw new CartPricingError("Panier trop volumineux", 400);
  }

  return items.map((item) => {
    const { key, isSupport } = parseItemKey(item);
    if (!key) throw new CartPricingError("Ligne de panier invalide", 400);

    const product = lookup(key);
    if (!product) {
      throw new CartPricingError(
        `Produit introuvable ou indisponible dans le catalogue (réf. ${key}). Rechargez la boutique puis réessayez.`,
        400
      );
    }

    const isDigital = isDigitalType(product.type);
    if (isDigital && !product.hasDigitalFile) {
      throw new CartPricingError(
        `« ${product.titre} » n'est pas encore disponible au téléchargement.`,
        400
      );
    }

    const quantity = Math.min(20, Math.max(1, Math.round(Number(item.quantity) || 1)));
    const cataloguePrice = round2(Math.max(0, Number(product.prix) || 0));

    let price = cataloguePrice;
    if (isSupport) {
      const minSupport = round2(
        cataloguePrice + Math.max(0, Number(product.soutienMinSupplement) || 0)
      );
      const proposed = round2(Number(item.price));
      if (!Number.isFinite(proposed) || proposed < minSupport) {
        throw new CartPricingError(
          `Le montant de soutien pour « ${product.titre} » doit être d'au moins ${minSupport.toFixed(2)} €.`,
          400
        );
      }
      price = proposed;
    }

    return {
      id: String(product.id),
      documentId: product.documentId,
      name: product.titre,
      price,
      quantity,
      productType: product.type,
      isDigital,
      isSupport,
    };
  });
}

/**
 * Le montant affiché au client doit correspondre au montant recalculé.
 * Un écart signale un panier périmé ou falsifié : on refuse plutôt que de
 * débiter un montant différent de celui que la personne a vu.
 */
export function assertTotalsMatch(
  clientTotal: number,
  serverTotal: number,
  tolerance = 0.05
): void {
  if (!Number.isFinite(clientTotal) || Math.abs(clientTotal - serverTotal) > tolerance) {
    throw new CartPricingError(
      "Le montant du panier a changé (prix ou livraison). Rechargez la boutique puis recommencez la commande.",
      409
    );
  }
}

export function cartTotal(items: CartItemInput[], shippingCost = 0): number {
  const total = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * Math.max(1, Math.round(Number(item.quantity) || 1)),
    0
  );
  return round2(total + Math.max(0, Number(shippingCost) || 0));
}

/** Normalise un produit Strapi v5 (attributs à plat) en produit catalogue. */
export function normalizeProduct(raw: Record<string, unknown>): CatalogProduct | null {
  if (!raw) return null;
  const attrs = (raw.attributes as Record<string, unknown>) || raw;
  const id = Number(attrs.id ?? raw.id);
  const documentId = String(attrs.documentId ?? raw.documentId ?? "");
  const titre = String(attrs.titre ?? attrs.nom ?? "").trim();
  if (!Number.isFinite(id) || !titre) return null;

  return {
    id,
    documentId,
    slug: String(attrs.slug ?? ""),
    titre,
    prix: Number(attrs.prix) || 0,
    type: String(attrs.type ?? "merch"),
    hasDigitalFile: Boolean(attrs.fichier_numerique),
    soutienMinSupplement: Number(attrs.soutien_min_supplement ?? 5),
  };
}
