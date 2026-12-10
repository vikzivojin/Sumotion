import type { GridLayout } from "./types";
import type { PuzzleJSON, TrianglePuzzleJSON } from "../puzzleTypes";
import { computeHexLayout } from "./hexLayout";
import { computeSquareLayout } from "./squareLayout";
import { computeTriangleLayout } from "./triangleLayout";

export type { GridLayout, CellShape, ClueShape, Point } from "./types";

export function computeLayout(puzzle: PuzzleJSON | TrianglePuzzleJSON): GridLayout {
  switch (puzzle.shape) {
    case "hexagon":
      return computeHexLayout(puzzle as PuzzleJSON);
    case "triangle":
      return computeTriangleLayout(puzzle as TrianglePuzzleJSON);
    case "square":
      return computeSquareLayout(puzzle as PuzzleJSON & { size: number });
    default: {
      const exhaustive: never = puzzle.shape;
      throw new Error(`Unknown puzzle shape: ${exhaustive}`);
    }
  }
}
