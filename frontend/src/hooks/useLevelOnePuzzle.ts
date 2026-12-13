import { useEffect, useState } from "react";
import type { ShapeKind } from "../components/ShapeIcon";
import { loadPuzzle, type AnyPuzzle } from "../lib/puzzleLoader";

/** Loads a shape's real level-1 puzzle data -- the same bundled JSON the
 * game itself plays -- for the rules tutorial's illustrations, so they
 * can never drift out of sync with what a player's actual first puzzle
 * for a shape looks like. Resolves to null while loading (loadPuzzle's
 * own cache makes repeat calls for the same shape effectively instant
 * after the first). */
export function useLevelOnePuzzle(shape: ShapeKind): AnyPuzzle | null {
  const [puzzle, setPuzzle] = useState<AnyPuzzle | null>(null);

  useEffect(() => {
    setPuzzle(null);
    let cancelled = false;
    loadPuzzle(shape, 1).then((data) => {
      if (!cancelled) setPuzzle(data);
    });
    return () => {
      cancelled = true;
    };
  }, [shape]);

  return puzzle;
}
