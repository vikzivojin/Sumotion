import type { ShapeKind } from "../components/ShapeIcon";
import { storageKey } from "../hooks/useShapeLevel";
import { CHAOS_STORAGE_KEY } from "./chaosGame";
import { clearAllStoredProgress } from "./puzzleProgress";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

/** Wipes every bit of this game's locally-stored progress: each shape's
 * unlocked level, the chaos-game point history, and any in-progress
 * puzzle (filled cells + elapsed time). Used by the homepage options
 * menu's "Clear All Progress" action. */
export function clearAllProgress(): void {
  try {
    for (const shape of SHAPES) {
      window.localStorage.removeItem(storageKey(shape));
    }
    window.localStorage.removeItem(CHAOS_STORAGE_KEY);
  } catch {
    // Best-effort only -- if storage is unavailable there's nothing to clear.
  }
  clearAllStoredProgress();
}
