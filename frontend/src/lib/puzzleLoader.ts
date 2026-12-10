import type { ShapeKind } from "../components/ShapeIcon";
import type { PuzzleJSON, TrianglePuzzleJSON } from "./puzzleTypes";
import hexagonLevel1 from "../data/hexagon_level1.json";
import squareLevel1 from "../data/square_level1.json";
import triangleLevel1 from "../data/triangle_level1.json";

export type AnyPuzzle = PuzzleJSON | TrianglePuzzleJSON;

/** Only level 1 exists per shape so far (the generator can produce all four
 * sizes per shape, but wiring "size N puzzle for level N" end-to-end into
 * the frontend is still to come) -- loadPuzzle returns null for anything
 * else so the viewer can show a "more levels coming soon" placeholder
 * instead of crashing. */
const PUZZLES_BY_SHAPE: Record<ShapeKind, Record<number, AnyPuzzle>> = {
  hexagon: { 1: hexagonLevel1 as unknown as PuzzleJSON },
  square: { 1: squareLevel1 as unknown as PuzzleJSON },
  triangle: { 1: triangleLevel1 as unknown as TrianglePuzzleJSON },
};

export function loadPuzzle(shape: ShapeKind, level: number): AnyPuzzle | null {
  return PUZZLES_BY_SHAPE[shape]?.[level] ?? null;
}
