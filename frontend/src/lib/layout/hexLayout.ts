import type { GridLayout, CellShape, ClueShape, Point } from "./types";
import { cubeToPixel } from "./cubeAxes";
import { computeAxisClueAnchors, computeViewBox } from "./shared";

/** Circumradius of each hexagon cell, in px. Also the center-to-center
 * spacing basis fed into cubeToPixel, so hexagons tile edge-to-edge with
 * no gaps (verified: neighbor center distance = sqrt(3)*CELL = the edge
 * length of a regular hexagon of circumradius CELL times sqrt(3)). */
const CELL = 40;

/** Pixel distance between adjacent hex centers (see module docstring). */
const NEIGHBOR_STEP = Math.sqrt(3) * CELL;

/** Corner angles (degrees) of a single hex cell relative to its center,
 * verified visually against the honeycomb tiling (flat corners left/right
 * rather than top/bottom). */
const CORNER_ANGLES_DEG = [0, 60, 120, 180, 240, 300];

function hexCorners(center: Point, r: number): Point[] {
  return CORNER_ANGLES_DEG.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return [center[0] + r * Math.cos(rad), center[1] + r * Math.sin(rad)] as Point;
  });
}

export interface HexPuzzleLike {
  cells: number[][]; // each cell is a cube coordinate [x, y, z]
  lines: Record<string, Record<string, number[]>>; // "x" | "y" | "z"
  sums: Record<string, Record<string, number>>;
}

export function computeHexLayout(puzzle: HexPuzzleLike): GridLayout {
  const centers: Point[] = puzzle.cells.map((cube) => cubeToPixel(cube, CELL));

  const cells: CellShape[] = centers.map((center, id) => ({
    id,
    points: hexCorners(center, CELL),
    center,
  }));

  const anchors = computeAxisClueAnchors(centers, puzzle.lines, puzzle.sums, NEIGHBOR_STEP);
  const clues: ClueShape[] = anchors.map((a) => ({
    direction: a.direction,
    lineKey: a.lineKey,
    cellIds: a.cellIds,
    target: a.target,
    position: a.position,
    points: hexCorners(a.position, CELL),
  }));

  const viewBox = computeViewBox(cells, clues, CELL * 0.8);

  return { viewBox, cells, clues };
}
