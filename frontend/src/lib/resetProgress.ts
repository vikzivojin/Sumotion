import type { ShapeKind } from "../components/ShapeIcon";
import { storageKey } from "../hooks/useShapeLevel";
import { tutorialStorageKey } from "./tutorial";
import { CHAOS_STORAGE_KEY } from "./chaosGame";
import { clearAllStoredDailyProgress } from "./dailyProgress";
import { clearAllStoredProgress } from "./puzzleProgress";
import { clearScore } from "./score";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

/** Wipes every bit of this game's locally-stored progress: each shape's
 * unlocked level, the chaos-game point history, the player's score/rank,
 * and any in-progress puzzle (filled cells + elapsed time). Used by the
 * homepage options menu's "Clear All Progress" action. */
export function clearAllProgress(): void {
  try {
    for (const shape of SHAPES) {
      window.localStorage.removeItem(storageKey(shape));
      window.localStorage.removeItem(tutorialStorageKey(shape));
    }
    window.localStorage.removeItem(CHAOS_STORAGE_KEY);
  } catch {
    // Best-effort only -- if storage is unavailable there's nothing to clear.
  }
  clearScore();
  clearAllStoredProgress();
  clearAllStoredDailyProgress();
}
