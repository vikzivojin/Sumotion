import type { Point } from "./types";

/** Shared cube-coordinate -> pixel mapping, used by both the hexagon grid
 * (cube coords are cell centers) and the triangle grid (cube coords are
 * the vertex lattice triangles are built from). Three unit vectors at
 * 0/120/240 degrees, one per cube axis -- this is the same "3 vectors
 * summing to zero" trick the Python generator's symmetry group relies on
 * (x+y+z=0), just realized in 2D pixel space instead of abstract cube
 * coordinates.
 *
 * Axis-to-angle assignment (x->240, y->120, z->0) is an arbitrary but
 * fixed choice -- what matters is the three vectors are 120 degrees apart
 * and sum to zero, which keeps the induced lattice a proper triangular
 * lattice with uniform nearest-neighbor spacing. */
const VEC_X: Point = [-0.5, -Math.sqrt(3) / 2];
const VEC_Y: Point = [-0.5, Math.sqrt(3) / 2];
const VEC_Z: Point = [1, 0];

export const AXIS_VECTORS: Record<"x" | "y" | "z", Point> = {
  x: VEC_X,
  y: VEC_Y,
  z: VEC_Z,
};

/** Pixel position of a cube-coordinate vertex/cell-center, scaled by `size`. */
export function cubeToPixel(cube: readonly number[], size: number): Point {
  const [x, y, z] = cube;
  return [
    size * (x * VEC_X[0] + y * VEC_Y[0] + z * VEC_Z[0]),
    size * (x * VEC_X[1] + y * VEC_Y[1] + z * VEC_Z[1]),
  ];
}

export function addPoints(a: Point, b: Point): Point {
  return [a[0] + b[0], a[1] + b[1]];
}

export function scalePoint(a: Point, s: number): Point {
  return [a[0] * s, a[1] * s];
}

export function dot(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1];
}

export function centroid(points: Point[]): Point {
  const n = points.length;
  const sx = points.reduce((s, p) => s + p[0], 0);
  const sy = points.reduce((s, p) => s + p[1], 0);
  return [sx / n, sy / n];
}

/** Rotate a unit vector 90 degrees counter-clockwise -- used to find the
 * "travel direction" of a line family from its "stacking direction"
 * (they are perpendicular by construction; see computeAxisClues). */
export function perp(v: Point): Point {
  return [-v[1], v[0]];
}
