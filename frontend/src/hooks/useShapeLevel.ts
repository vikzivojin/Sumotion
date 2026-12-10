import { useEffect, useState } from "react";
import type { ShapeKind } from "../components/ShapeIcon";

function storageKey(shape: ShapeKind): string {
  return `sumotion.level.${shape}`;
}

function readStoredLevel(shape: ShapeKind): number {
  try {
    const stored = window.localStorage.getItem(storageKey(shape));
    const parsed = stored ? parseInt(stored, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    // localStorage can throw (private browsing, disabled storage, etc.) --
    // fall back to the default rather than crashing the homepage over it.
    return 1;
  }
}

/** The player's current level for a shape (defaults to 1), persisted in
 * localStorage. Progression (unlocking level N+1 on completing level N)
 * isn't wired up yet -- this hook just reads/writes the stored value so
 * that piece can be added later without changing the homepage. */
export function useShapeLevel(shape: ShapeKind): number {
  const [level, setLevel] = useState<number>(() => readStoredLevel(shape));

  useEffect(() => {
    setLevel(readStoredLevel(shape));
  }, [shape]);

  return level;
}
