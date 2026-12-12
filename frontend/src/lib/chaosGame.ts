import type { ShapeKind } from "../components/ShapeIcon";

/** Barycentric weights [triangle, square, hexagon] relative to the 3
 * corners of the homepage's chaos-game triangle. Always sums to 1 -- this
 * single representation drives both a point's position (as a convex
 * combination of the 3 corners) and its color (as the same combination of
 * the 3 corner colors, Maxwell-triangle style). */
export type BarycentricPoint = [number, number, number];

export const CENTER_POINT: BarycentricPoint = [1 / 3, 1 / 3, 1 / 3];

const SHAPE_VERTEX: Record<ShapeKind, BarycentricPoint> = {
  triangle: [1, 0, 0],
  square: [0, 1, 0],
  hexagon: [0, 0, 1],
};

// Same brand colors as SHAPE_COLORS in components/ShapeCard.tsx.
const VERTEX_RGB: Record<ShapeKind, [number, number, number]> = {
  triangle: [220, 38, 38], // #dc2626
  square: [22, 163, 74], // #16a34a
  hexagon: [37, 99, 235], // #2563eb
};

export const CHAOS_STORAGE_KEY = "sumotion.chaos.points";
// Caps how much history localStorage keeps; plenty for the fractal to read
// as dense while staying a tiny, bounded amount of JSON.
const MAX_POINTS = 5000;

/** Fired on `window` whenever the chaos-point history changes, mirroring
 * score.ts's SCORE_EVENT -- lets a persistently-mounted component (e.g.
 * RankBadge, which colors its rank icon off the latest chaos point) pick
 * up a new point the instant a puzzle completes, without needing to
 * remount the way Home.tsx's own chaos-triangle/title-color do. */
const CHAOS_EVENT = "sumotion:chaos-changed";

function isBarycentricPoint(value: unknown): value is BarycentricPoint {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

export function readChaosPoints(): BarycentricPoint[] {
  try {
    const raw = window.localStorage.getItem(CHAOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isBarycentricPoint);
  } catch {
    // Corrupt/unavailable storage -- start fresh rather than crash the page.
    return [];
  }
}

/** Overwrites the whole chaos-point history -- used only to restore a
 * cloud save on sign-in, or to seed a brand-new account's cloud doc from
 * the player's current local (Guest) progress. */
export function restoreChaosPoints(points: BarycentricPoint[]): void {
  const valid = points.filter(isBarycentricPoint).slice(-MAX_POINTS);
  try {
    window.localStorage.setItem(CHAOS_STORAGE_KEY, JSON.stringify(valid));
  } catch {
    // Best-effort persistence only.
  }
  window.dispatchEvent(new CustomEvent(CHAOS_EVENT));
}

/** Records one chaos-game step for completing a puzzle of `shape`: moves
 * halfway from the current point toward that shape's corner, then appends
 * the result to the stored history. This is the classic chaos-game
 * construction of a Sierpinski triangle (pick a corner, jump halfway to
 * it, repeat) -- here the "pick" is simply which shape the player just
 * finished, instead of a random draw. */
export function addChaosPoint(shape: ShapeKind): BarycentricPoint {
  const points = readChaosPoints();
  const last = points.length > 0 ? points[points.length - 1] : CENTER_POINT;
  const vertex = SHAPE_VERTEX[shape];
  const next: BarycentricPoint = [
    (last[0] + vertex[0]) / 2,
    (last[1] + vertex[1]) / 2,
    (last[2] + vertex[2]) / 2,
  ];
  const updated = [...points, next].slice(-MAX_POINTS);
  try {
    window.localStorage.setItem(CHAOS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Best-effort persistence only.
  }
  window.dispatchEvent(new CustomEvent(CHAOS_EVENT));
  return next;
}

/** Subscribes to every future chaos-point change (this tab's own
 * addChaosPoint/restoreChaosPoints calls, plus another tab's via the
 * native `storage` event) -- mirrors score.ts's subscribeScore. Returns
 * an unsubscribe function. */
export function subscribeChaosPoints(onChange: () => void): () => void {
  window.addEventListener(CHAOS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHAOS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Barycentric-weighted blend of the 3 corner colors -- the point's
 * position in the triangle IS its color, same idea as a Maxwell color
 * triangle. */
export function barycentricToColor(p: BarycentricPoint): string {
  const [bTri, bSq, bHex] = p;
  const r =
    bTri * VERTEX_RGB.triangle[0] + bSq * VERTEX_RGB.square[0] + bHex * VERTEX_RGB.hexagon[0];
  const g =
    bTri * VERTEX_RGB.triangle[1] + bSq * VERTEX_RGB.square[1] + bHex * VERTEX_RGB.hexagon[1];
  const b =
    bTri * VERTEX_RGB.triangle[2] + bSq * VERTEX_RGB.square[2] + bHex * VERTEX_RGB.hexagon[2];
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

/** Converts a barycentric point to a pixel position given the 3 corners'
 * own pixel coordinates -- the same "convex combination of corner
 * vectors" idea the puzzle generator's own hex/triangle layouts use, just
 * with 3 arbitrary 2D points instead of 3 lattice unit vectors. */
export function barycentricToPixel(
  p: BarycentricPoint,
  corners: Record<ShapeKind, [number, number]>
): [number, number] {
  const [bTri, bSq, bHex] = p;
  const x = bTri * corners.triangle[0] + bSq * corners.square[0] + bHex * corners.hexagon[0];
  const y = bTri * corners.triangle[1] + bSq * corners.square[1] + bHex * corners.hexagon[1];
  return [x, y];
}
