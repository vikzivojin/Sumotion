import type { ShapeKind } from "../components/ShapeIcon";
import type { PuzzleJSON, TrianglePuzzleJSON } from "./puzzleTypes";

export type AnyPuzzle = PuzzleJSON | TrianglePuzzleJSON;

/** Each shape's 200 levels live in one JSON file (level N at index N-1),
 * following the 1,1,2,2,3,3,4,4-repeating size pattern (1=smallest,
 * 4=largest). Dynamic `import()` keeps each shape's data in its own
 * code-split chunk, fetched only when that shape is actually played --
 * a static top-level import here would otherwise pull all three shapes'
 * puzzle data into the homepage's own bundle. */
const LEVEL_IMPORTERS: Record<ShapeKind, () => Promise<{ default: unknown }>> = {
  hexagon: () => import("../data/generated/hexagon_levels.json"),
  square: () => import("../data/generated/square_levels.json"),
  triangle: () => import("../data/generated/triangle_levels.json"),
};

const levelsCache: Partial<Record<ShapeKind, Promise<AnyPuzzle[]>>> = {};

function loadLevels(shape: ShapeKind): Promise<AnyPuzzle[]> {
  let promise = levelsCache[shape];
  if (!promise) {
    promise = LEVEL_IMPORTERS[shape]().then((mod) => mod.default as unknown as AnyPuzzle[]);
    levelsCache[shape] = promise;
  }
  return promise;
}

/** Looks up the puzzle for (shape, level). Resolves to null for a level
 * beyond what's been generated so far, so the viewer can show a "more
 * levels coming soon" placeholder instead of crashing. */
export async function loadPuzzle(shape: ShapeKind, level: number): Promise<AnyPuzzle | null> {
  const levels = await loadLevels(shape);
  return levels[level - 1] ?? null;
}
