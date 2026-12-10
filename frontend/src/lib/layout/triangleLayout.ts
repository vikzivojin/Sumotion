import type { GridLayout, CellShape, ClueShape, Point } from "./types";
import { cubeToPixel, centroid, dot, perp, AXIS_VECTORS } from "./cubeAxes";
import { computeViewBox } from "./shared";

/** Vertex-to-vertex edge length scale, in px. Triangle cells are built
 * from 3 mutually-adjacent points of the same cube-coordinate lattice
 * used for hexagon cell centers, so cubeToPixel is reused directly on
 * each vertex -- no separate triangle-specific geometry is needed. */
const CELL = 46;

export interface TrianglePuzzleLike {
  cells: number[][][]; // each cell is 3 vertices, each vertex a cube coordinate
  lines: Record<string, Record<string, number[]>>; // "x" | "y" | "z"
  sums: Record<string, Record<string, number>>;
}

/** Reflects point p across the line through a and b. Triangles in this grid
 * alternate up/down orientation, so the real lattice neighbor across a
 * triangle's outward-facing edge is a mirror image of it, not a plain
 * translation -- reflecting the "inner" vertex across that shared edge
 * reconstructs that neighbor exactly, so the clue tiles flush with it. */
function reflectAcrossLine(p: Point, a: Point, b: Point): Point {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const apx = p[0] - a[0];
  const apy = p[1] - a[1];
  const abLenSq = abx * abx + aby * aby;
  const t = (apx * abx + apy * aby) / abLenSq;
  const projX = a[0] + t * abx;
  const projY = a[1] + t * aby;
  return [2 * projX - p[0], 2 * projY - p[1]];
}

export function computeTriangleLayout(puzzle: TrianglePuzzleLike): GridLayout {
  const cellPoints: Point[][] = puzzle.cells.map((tri) =>
    tri.map((vertex) => cubeToPixel(vertex, CELL))
  );
  const centers: Point[] = cellPoints.map((points) => centroid(points));

  const cells: CellShape[] = cellPoints.map((points, id) => ({
    id,
    points,
    center: centers[id],
  }));

  const clues: ClueShape[] = [];

  (["x", "y", "z"] as const).forEach((axis) => {
    const lineFamily = puzzle.lines[axis];
    if (!lineFamily) return;
    const travelDir = perp(AXIS_VECTORS[axis]);

    for (const [key, cellIds] of Object.entries(lineFamily)) {
      // The outermost triangle of this line: the one whose centroid sits
      // furthest along the line's own travel direction.
      let extremeId = cellIds[0];
      let bestTravel = -Infinity;
      for (const id of cellIds) {
        const t = dot(centers[id], travelDir);
        if (t > bestTravel) {
          bestTravel = t;
          extremeId = id;
        }
      }

      // Split its 3 vertices into the outward-facing edge (the 2 vertices
      // furthest along travelDir) and the inner apex (the 1 left over).
      const withTravel = cellPoints[extremeId]
        .map((v) => ({ v, t: dot(v, travelDir) }))
        .sort((a, b) => b.t - a.t);
      const [edgeA, edgeB, inner] = withTravel.map((w) => w.v);

      const reflectedApex = reflectAcrossLine(inner, edgeA, edgeB);
      const points: Point[] = [edgeA, edgeB, reflectedApex];
      const position = centroid(points);

      clues.push({
        direction: axis,
        lineKey: key,
        cellIds,
        target: puzzle.sums[axis][key],
        position,
        points,
      });
    }
  });

  const viewBox = computeViewBox(cells, clues, CELL * 0.8);

  return { viewBox, cells, clues };
}
