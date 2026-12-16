import {
  FAB_MARGIN,
  FAB_SIZE,
  clampFabPosition,
  defaultFabPosition,
  parseFabPosition,
} from "@/lib/floating-fab";

describe("clampFabPosition", () => {
  const viewport = { width: 1280, height: 800 };

  it("garde une position intérieure inchangée", () => {
    expect(clampFabPosition({ x: 400, y: 300 }, viewport)).toEqual({ x: 400, y: 300 });
  });

  it("ramène le bouton dans le viewport s'il déborde à droite et en bas", () => {
    expect(clampFabPosition({ x: 5000, y: 5000 }, viewport)).toEqual({
      x: 1280 - FAB_SIZE - FAB_MARGIN,
      y: 800 - FAB_SIZE - FAB_MARGIN,
    });
  });

  it("ramène le bouton dans le viewport s'il déborde à gauche et en haut", () => {
    expect(clampFabPosition({ x: -300, y: -50 }, viewport)).toEqual({
      x: FAB_MARGIN,
      y: FAB_MARGIN,
    });
  });

  it("reste dans le viewport sur un écran plus petit que le bouton", () => {
    expect(clampFabPosition({ x: 200, y: 200 }, { width: 40, height: 40 })).toEqual({
      x: FAB_MARGIN,
      y: FAB_MARGIN,
    });
  });
});

describe("defaultFabPosition", () => {
  it("place le bouton en bas à droite avec la marge demandée", () => {
    expect(defaultFabPosition({ width: 390, height: 844 }, FAB_SIZE, 16)).toEqual({
      x: 390 - FAB_SIZE - 16,
      y: 844 - FAB_SIZE - 16,
    });
  });
});

describe("parseFabPosition", () => {
  it("relit une position valide", () => {
    expect(parseFabPosition('{"x":12,"y":34}')).toEqual({ x: 12, y: 34 });
  });

  it("ignore une valeur absente, corrompue ou incomplète", () => {
    expect(parseFabPosition(null)).toBeNull();
    expect(parseFabPosition("pas du json")).toBeNull();
    expect(parseFabPosition('{"x":12}')).toBeNull();
    expect(parseFabPosition('{"x":"12","y":34}')).toBeNull();
    expect(parseFabPosition('{"x":null,"y":34}')).toBeNull();
  });
});
