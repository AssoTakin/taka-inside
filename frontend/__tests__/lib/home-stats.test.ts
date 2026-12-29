import { resolveHomeStats, type SiteStat, type StatMetrics } from "../../src/lib/site-stats";

const metrics: StatMetrics = {
  projets: { value: "4", label: "Projets", color: "yellow" },
  artistes: { value: "2", label: "Artistes", color: "red" },
  annees: { value: "5", label: "Années d'existence", color: "green" },
  benevoles: null,
};

describe("resolveHomeStats — source par métrique", () => {
  it("prend la valeur calculée quand la métrique est en mode auto", () => {
    const out = resolveHomeStats(
      [{ source: "auto", metrique: "projets", label: "Projets réalisés" }],
      metrics
    );
    expect(out).toEqual([{ value: "4", label: "Projets réalisés", color: "yellow" }]);
  });

  it("conserve la valeur saisie en mode manuel, sans la recalculer", () => {
    const out = resolveHomeStats([{ source: "manuel", value: "50+", label: "Bénévoles" }], metrics);
    expect(out).toEqual([{ value: "50+", label: "Bénévoles", color: "yellow" }]);
  });

  it("traite un bloc sans source comme manuel (rétrocompatibilité)", () => {
    const out = resolveHomeStats([{ value: "10+", label: "Projets" }], metrics);
    expect(out[0].value).toBe("10+");
  });

  it("masque une métrique auto sans donnée au lieu d'afficher zéro", () => {
    const out = resolveHomeStats(
      [
        { source: "auto", metrique: "benevoles", label: "Bénévoles" },
        { source: "auto", metrique: "artistes", label: "Artistes" },
      ],
      metrics
    );
    expect(out).toHaveLength(1);
    expect(out[0].label).toBe("Artistes");
  });

  it("masque un bloc manuel sans valeur", () => {
    expect(resolveHomeStats([{ source: "manuel", value: "  ", label: "Projets" }], metrics)).toEqual([]);
  });

  it("ajoute le suffixe uniquement en mode auto", () => {
    const out = resolveHomeStats([{ source: "auto", metrique: "projets", suffixe: "+" }], metrics);
    expect(out[0].value).toBe("4+");
    expect(out[0].label).toBe("Projets");
  });

  it("mélange auto et manuel dans l'ordre de la section", () => {
    const out = resolveHomeStats(
      [
        { source: "manuel", value: "12", label: "Ateliers" },
        { source: "auto", metrique: "annees" },
      ],
      metrics
    );
    expect(out.map((s: SiteStat) => s.value)).toEqual(["12", "5"]);
  });
});
