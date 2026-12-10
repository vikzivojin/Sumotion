import type { GridLayout, CellShape, ClueShape, Point } from "./types";
import { computeViewBox } from "./shared";

/** Side length of each square cell, in px. Clue cells use the same size
 * and are placed exactly one cell-width/height beyond the grid, so they
 * sit flush against row 0 / column 0 instead of floating. */
const CELL = 64;

function squareCorners(center: Point, half: number): Point[] {
  const [cx, cy] = center;
  return [
    [cx - half, cy - half],
    [cx + half, cy - half],
    [cx + half, cy + half],
    [cx - half, cy + half],
  ];
}

export interface SquarePuzzleLike {
  size: number;
  cells: number[][]; // each cell is [row, col]
  lines: Record<string, Record<string, number[]>>; // "row" | "col"
  sums: Record<string, Record<string, number>>;
}

export function computeSquareLayout(puzzle: SquarePuzzleLike): GridLayout {
  const half = CELL / 2;

  const cells: CellShape[] = puzzle.cells.map(([row, col], id) => {
    const center: Point = [col * CELL, row * CELL];
    return { id, points: squareCorners(center, half), center };
  });

  const clues: ClueShape[] = [];

  for (const [key, cellIds] of Object.entries(puzzle.lines.row ?? {})) {
    const row = Number(key);
    const center: Point = [-CELL, row * CELL];
    clues.push({
      direction: "row",
      lineKey: key,
      position: center,
      points: squareCorners(center, half),
      cellIds,
      target: puzzle.sums.row[key],
    });
  }
  for (const [key, cellIds] of Object.entries(puzzle.lines.col ?? {})) {
    const col = Number(key);
    const center: Point = [col * CELL, -CELL];
    clues.push({
      direction: "col",
      lineKey: key,
      position: center,
      points: squareCorners(center, half),
      cellIds,
      target: puzzle.sums.col[key],
    });
  }

  const viewBox = computeViewBox(cells, clues, CELL * 0.5);

  return { viewBox, cells, clues };
}
