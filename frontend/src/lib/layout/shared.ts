import type { Point, CellShape, ClueShape } from "./types";
import { AXIS_VECTORS, centroid, dot, perp, addPoints, scalePoint } from "./cubeAxes";

export interface ClueAnchor {
  direction: string;
  lineKey: string;
  cellIds: number[];
  target: number;
  /** Center the clue cell should be drawn at. */
  position: Point;
}

/** Computes one clue anchor per line-family entry for an axis-based grid
 * (hexagon or triangle), placed so the clue cell sits exactly one lattice
 * step beyond the line's own outermost cell -- a true continuation of the
 * tiling rather than a floating box, so it ends up edge-to-edge with both
 * the grid and its neighboring clues (this is a standard property of
 * hexagonal lattices: one extra ring is itself a straight row of cells).
 *
 * For a line family on axis A (e.g. all cells with cube x == k), every
 * cell in the line shares the same component along AXIS_VECTORS[A] --
 * only the two OTHER cube coordinates vary along the line. So:
 *  - the component along AXIS_VECTORS[A] ("stackDir") is what separates
 *    one line's clue from the next, and is simply read off any cell
 *    in the line unchanged.
 *  - the component along the perpendicular direction ("travelDir", the
 *    direction an individual line itself runs in) varies within the line;
 *    taking the line's own maximum and stepping exactly one lattice hop
 *    (`stepLength`) further places the clue flush against that line's
 *    own outermost cell.
 */
export function computeAxisClueAnchors(
  centers: Point[],
  lines: Record<string, Record<string, number[]>>,
  sums: Record<string, Record<string, number>>,
  stepLength: number
): ClueAnchor[] {
  const anchors: ClueAnchor[] = [];

  (["x", "y", "z"] as const).forEach((axis) => {
    const lineFamily = lines[axis];
    if (!lineFamily) return;

    const stackDir = AXIS_VECTORS[axis]; // separates different lines
    const travelDir = perp(stackDir); // runs along each individual line

    for (const [key, cellIds] of Object.entries(lineFamily)) {
      const lineCenters = cellIds.map((id) => centers[id]);
      const along = dot(centroid(lineCenters), stackDir);
      const maxTravel = Math.max(...lineCenters.map((c) => dot(c, travelDir)));
      const position = addPoints(
        scalePoint(stackDir, along),
        scalePoint(travelDir, maxTravel + stepLength)
      );
      anchors.push({
        direction: axis,
        lineKey: key,
        cellIds,
        target: sums[axis][key],
        position,
      });
    }
  });

  return anchors;
}

export function computeViewBox(cells: CellShape[], clues: ClueShape[], pad: number) {
  const xs = [
    ...cells.flatMap((c) => c.points.map((p) => p[0])),
    ...clues.flatMap((c) => c.points.map((p) => p[0])),
  ];
  const ys = [
    ...cells.flatMap((c) => c.points.map((p) => p[1])),
    ...clues.flatMap((c) => c.points.map((p) => p[1])),
  ];
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad;
  const minY = Math.min(...ys) - pad;
  const maxY = Math.max(...ys) + pad;
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}
