import { pageTitle } from "@/lib/seo";

const FALLBACK = "Taka Inside — L'Art au Service de l'Humain";

describe("pageTitle", () => {
  it("laisse un titre simple intact", () => {
    expect(pageTitle("Boutique")).toBe("Boutique");
  });

  it("retire un suffixe « | Taka Inside »", () => {
    expect(pageTitle("Boutique | Taka Inside")).toBe("Boutique");
  });

  it("retire un suffixe marque sans séparateur (Label Musical Taka Inside)", () => {
    expect(pageTitle("MC Takin — Hip-hop engagé | Label Musical Taka Inside")).toBe(
      "MC Takin — Hip-hop engagé | Label Musical"
    );
  });

  it("retire les suffixes marque répétés pour ne jamais produire « | Taka Inside | Taka Inside »", () => {
    expect(pageTitle("KIKOKO — Boutique Taka Inside | Taka Inside")).toBe("KIKOKO — Boutique");
    expect(pageTitle("Boutique | Taka Inside | Taka Inside")).toBe("Boutique");
  });

  it("retombe sur le titre complet si la chaîne n'est que la marque", () => {
    expect(pageTitle("Taka Inside")).toBe(FALLBACK);
    expect(pageTitle("  ")).toBe(FALLBACK);
  });
});
