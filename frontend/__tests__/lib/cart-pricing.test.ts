import {
  assertTotalsMatch,
  buildPricedItems,
  cartTotal,
  CartPricingError,
  normalizeProduct,
  parseItemKey,
  type CatalogProduct,
} from "@/lib/cart-pricing";

const kikoko: CatalogProduct = {
  id: 23,
  documentId: "h96ocx4d1x2z8m3k7p5q0r9s",
  slug: "kikoko",
  titre: "KIKOKO",
  prix: 4,
  type: "digital",
  hasDigitalFile: true,
  soutienMinSupplement: 5,
};

const tshirt: CatalogProduct = {
  id: 24,
  documentId: "t2sh1rt0000000000000000",
  slug: "t-shirt",
  titre: "T-Shirt Taka Inside",
  prix: 25,
  type: "merch",
  hasDigitalFile: false,
  soutienMinSupplement: 5,
};

const catalog = new Map<string, CatalogProduct>([
  ["23", kikoko],
  [kikoko.documentId, kikoko],
  ["kikoko", kikoko],
  ["24", tshirt],
  ["t-shirt", tshirt],
]);

const lookup = (key: string) => catalog.get(key);

describe("buildPricedItems — prix serveur", () => {
  it("ignore le prix envoyé par le navigateur", () => {
    const [item] = buildPricedItems(
      [{ id: "23", name: "KIKOKO", price: 0.01, quantity: 1, productType: "merch" }],
      lookup
    );
    expect(item.price).toBe(4);
    expect(item.name).toBe("KIKOKO");
    expect(item.productType).toBe("digital");
    expect(item.isDigital).toBe(true);
  });

  it("accepte un id documentId ou un ancien slug", () => {
    expect(buildPricedItems([{ id: kikoko.documentId, quantity: 1 }], lookup)[0].price).toBe(4);
    expect(buildPricedItems([{ id: "t-shirt", quantity: 1 }], lookup)[0].price).toBe(25);
  });

  it("refuse un produit inconnu", () => {
    expect(() => buildPricedItems([{ id: "999999", quantity: 1 }], lookup)).toThrow(CartPricingError);
  });

  it("refuse un produit numérique sans fichier livrable", () => {
    const single = { ...kikoko, id: 30, type: "single", hasDigitalFile: false };
    expect(() =>
      buildPricedItems([{ id: "30", quantity: 1 }], (k) => (k === "30" ? single : undefined))
    ).toThrow(/pas encore disponible/);
  });

  it("borne le prix de soutien au minimum produit + supplément", () => {
    expect(() =>
      buildPricedItems([{ id: "23", price: 5, quantity: 1, isSupport: true }], lookup)
    ).toThrow(/au moins 9\.00 €/);
    expect(
      buildPricedItems([{ id: "23", price: 12, quantity: 1, isSupport: true }], lookup)[0].price
    ).toBe(12);
  });

  it("plafonne la quantité et ignore une quantité absurde", () => {
    expect(buildPricedItems([{ id: "23", quantity: 999 }], lookup)[0].quantity).toBe(20);
    expect(buildPricedItems([{ id: "23", quantity: "x" }], lookup)[0].quantity).toBe(1);
  });
});

describe("totaux", () => {
  it("calcule le total panier + livraison", () => {
    expect(cartTotal([{ price: 25, quantity: 2 }], 8)).toBe(58);
  });

  it("refuse un total différent de celui affiché", () => {
    expect(() => assertTotalsMatch(4.0, 25.0)).toThrow(CartPricingError);
    try {
      assertTotalsMatch(4.0, 25.0);
    } catch (err) {
      expect((err as CartPricingError).status).toBe(409);
    }
    expect(() => assertTotalsMatch(25.0, 25.02)).not.toThrow();
  });
});

describe("helpers", () => {
  it("reconnaît une ligne soutien", () => {
    expect(parseItemKey({ id: "23-support", isSupport: true })).toEqual({ key: "23", isSupport: true });
    expect(parseItemKey({ id: "23" })).toEqual({ key: "23", isSupport: false });
  });

  it("normalise un produit Strapi v5", () => {
    const p = normalizeProduct({
      id: 7,
      documentId: "abc",
      titre: "Album",
      prix: "12.50",
      type: "album",
      fichier_numerique: { id: 1 },
      soutien_min_supplement: "3",
    });
    expect(p).toMatchObject({ id: 7, titre: "Album", prix: 12.5, hasDigitalFile: true, soutienMinSupplement: 3 });
  });
});
