/**
 * Positionnement du bouton flottant (FAB) : logique pure, testable hors DOM.
 * Coordonnées en pixels, origine = coin supérieur gauche du viewport.
 */
export type FabPosition = { x: number; y: number };
export type Viewport = { width: number; height: number };

export const FAB_SIZE = 56;
export const FAB_MARGIN = 12;

export function clampFabPosition(
  pos: FabPosition,
  viewport: Viewport,
  size: number = FAB_SIZE,
  margin: number = FAB_MARGIN,
): FabPosition {
  const maxX = Math.max(margin, viewport.width - size - margin);
  const maxY = Math.max(margin, viewport.height - size - margin);
  return {
    x: Math.min(Math.max(pos.x, margin), maxX),
    y: Math.min(Math.max(pos.y, margin), maxY),
  };
}

export function defaultFabPosition(
  viewport: Viewport,
  size: number = FAB_SIZE,
  margin: number = 24,
): FabPosition {
  return clampFabPosition(
    {
      x: viewport.width - size - margin,
      y: viewport.height - size - margin,
    },
    viewport,
    size,
  );
}

export function parseFabPosition(raw: string | null): FabPosition | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as FabPosition).x === "number" &&
      typeof (parsed as FabPosition).y === "number" &&
      Number.isFinite((parsed as FabPosition).x) &&
      Number.isFinite((parsed as FabPosition).y)
    ) {
      return { x: (parsed as FabPosition).x, y: (parsed as FabPosition).y };
    }
    return null;
  } catch {
    return null;
  }
}
