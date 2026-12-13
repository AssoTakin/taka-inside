import {
  buildPricedItems,
  CartPricingError,
  normalizeProduct,
  parseItemKey,
  type CartItemInput,
  type CatalogProduct,
  type PricedItem,
} from "./cart-pricing";

const STRAPI_URL =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  process.env.STRAPI_API_URL ||
  "https://taka-inside-production.up.railway.app";

const STRAPI_TOKEN =
  process.env.STRAPI_API_TOKEN || process.env.NEXT_PUBLIC_STRAPI_API_TOKEN || "";

const TIMEOUT_MS = 8000;

async function strapiGet(path: string): Promise<unknown> {
  const res = await fetch(`${STRAPI_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new CartPricingError(
      "Le catalogue est momentanément indisponible. Réessayez dans un instant.",
      503
    );
  }
  return res.json();
}

function firstProduct(payload: unknown): CatalogProduct | null {
  const data = (payload as { data?: unknown })?.data;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  for (const row of rows) {
    const product = normalizeProduct(row as Record<string, unknown>);
    if (product) return product;
  }
  return null;
}

async function fetchProductByKey(key: string): Promise<CatalogProduct | null> {
  const base =
    "?populate[fichier_numerique]=true&pagination[pageSize]=1&status=published";

  if (/^\d+$/.test(key)) {
    return firstProduct(await strapiGet(`/api/produits${base}&filters[id][$eq]=${key}`));
  }

  const byDocumentId = firstProduct(
    await strapiGet(`/api/produits${base}&filters[documentId][$eq]=${encodeURIComponent(key)}`)
  );
  if (byDocumentId) return byDocumentId;

  // Anciens paniers : l'id stocké était le slug.
  return firstProduct(
    await strapiGet(`/api/produits${base}&filters[slug][$eq]=${encodeURIComponent(key)}`)
  );
}

/**
 * Rapproche chaque ligne du panier du catalogue Strapi et renvoie des lignes
 * dont le prix, le nom et le type ne peuvent plus être falsifiés par le client.
 */
export async function resolveCartItems(items: CartItemInput[]): Promise<PricedItem[]> {
  const keys = Array.from(
    new Set(
      items
        .map((item) => parseItemKey(item).key)
        .filter((key) => key.length > 0)
    )
  );

  const catalog = new Map<string, CatalogProduct>();

  await Promise.all(
    keys.map(async (key) => {
      try {
        const product = await fetchProductByKey(key);
        if (!product) return;
        catalog.set(key, product);
        catalog.set(String(product.id), product);
        if (product.documentId) catalog.set(product.documentId, product);
        if (product.slug) catalog.set(product.slug, product);
      } catch (err) {
        if (err instanceof CartPricingError) throw err;
        throw new CartPricingError(
          "Le catalogue est momentanément indisponible. Réessayez dans un instant.",
          503
        );
      }
    })
  );

  return buildPricedItems(items, (key) => catalog.get(key));
}
