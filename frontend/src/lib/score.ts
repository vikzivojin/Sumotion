import type { Shape } from "./puzzleTypes";

const SCORE_STORAGE_KEY = "sumotion.score";
/** Fired on `window` whenever the score changes, so the rank badge --
 * mounted once at the app level and otherwise never re-reading localStorage
 * after its initial render -- can update live the moment a puzzle is
 * completed, without needing a page reload or navigation. */
const SCORE_EVENT = "sumotion:score-changed";

/** Points awarded per puzzle solved, by shape and that puzzle's `size`.
 * Each shape cycles through exactly 4 sizes (smallest to largest, per the
 * 1,1,2,2,3,3,4,4-repeating level pattern -- see lib/puzzleLoader.ts), and
 * the 4 point values below apply in that same smallest-to-largest order,
 * regardless of the shapes' differing absolute size numbers. */
const SIZE_POINTS: Record<Shape, Record<number, number>> = {
  triangle: { 2: 5, 3: 10, 4: 20, 5: 35 },
  square: { 3: 5, 4: 10, 5: 20, 6: 35 },
  hexagon: { 3: 5, 4: 10, 5: 20, 6: 35 },
};

/** How many points completing a puzzle of this shape/size is worth. */
export function pointsForPuzzle(shape: Shape, size: number): number {
  return SIZE_POINTS[shape]?.[size] ?? 0;
}

export function readScore(): number {
  try {
    const stored = window.localStorage.getItem(SCORE_STORAGE_KEY);
    const parsed = stored ? parseInt(stored, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    // localStorage can throw (private browsing, disabled storage, etc.) --
    // fall back to the starting score rather than crashing the page.
    return 0;
  }
}

/** Adds `points` to the player's total score and returns the new total.
 * Scores only ever go up -- there's no mechanism for losing points. */
export function addScore(points: number): number {
  const next = readScore() + points;
  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, String(next));
  } catch {
    // Best-effort persistence only.
  }
  window.dispatchEvent(new CustomEvent(SCORE_EVENT));
  return next;
}

/** Resets the score back to 0 -- used by "Clear All Progress". */
export function clearScore(): void {
  try {
    window.localStorage.removeItem(SCORE_STORAGE_KEY);
  } catch {
    // Best-effort only.
  }
  window.dispatchEvent(new CustomEvent(SCORE_EVENT));
}

/** Calls `onChange` whenever the score changes -- either in this tab (via
 * the custom event addScore/clearScore fire) or another one (via the
 * browser's native `storage` event). Returns an unsubscribe function. */
export function subscribeScore(onChange: () => void): () => void {
  window.addEventListener(SCORE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SCORE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
