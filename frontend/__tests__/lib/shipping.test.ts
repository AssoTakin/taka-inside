import { computeShipping, estimateCartWeight, round2 } from "@/lib/shipping";

describe("computeShipping", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("utilise les tarifs par défaut si Strapi est injoignable", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
    const quote = await computeShipping({ pays: "FR", weightKg: 0.3 });
    expect(quote.source).toBe("fallback");
    // base 8 € + 3 €/kg * 0,3 kg
    expect(quote.cost).toBe(8.9);
    expect(quote.days).toBe(5);
  });

  it("applique le coefficient express de l'interface", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"));
    const standard = await computeShipping({ pays: "FR", weightKg: 0.3 });
    const express = await computeShipping({ pays: "FR", weightKg: 0.3, type: "express" });
    expect(express.cost).toBe(round2(standard.cost * 1.8));
    expect(express.type).toBe("express");
  });

  it("convertit les tarifs Strapi (XOF) en euros et applique la part au kilo", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ id: 1, cout_base: 500, cout_par_kg: 1000, delai_estime_jours: 4 }],
      }),
    } as unknown as Response);

    const quote = await computeShipping({ pays: "BJ", weightKg: 0.6 });
    expect(quote.source).toBe("strapi");
    expect(quote.days).toBe(4);
    // (500 + 1000 * 0,6) / 655,957 = 1,68 €
    expect(quote.cost).toBe(round2((500 + 1000 * 0.6) / 655.957));
  });

  it("retombe sur la grille « Autre » pour un pays inconnu", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"));
    const quote = await computeShipping({ pays: "Pays-bas", weightKg: 0.3 });
    expect(quote.cost).toBe(round2(15 + 5 * 0.3));
    expect(quote.days).toBe(14);
  });

  it("estime 0,3 kg par article physique", () => {
    expect(estimateCartWeight(1)).toBe(0.3);
    expect(estimateCartWeight(3)).toBeCloseTo(0.9, 5);
    expect(estimateCartWeight(0)).toBe(0.3);
  });
});
