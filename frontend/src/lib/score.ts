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
 * `points` can be negative (e.g. the cost of using a hint) -- the result is
 * floored at 0 so the score never goes negative. A drop that crosses back
 * below the current rank's threshold demotes the player immediately: rank
 * is always derived fresh from the score (see computeRankStatus), there's
 * no separate "locked in" rank to protect. */
export function addScore(points: number): number {
  const next = Math.max(0, readScore() + points);
  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, String(next));
  } catch {
    // Best-effort persistence only.
  }
  window.dispatchEvent(new CustomEvent(SCORE_EVENT));
  return next;
}

/** Extra points a daily-puzzle completion is worth on top of whatever its
 * shape/size would normally award (see pointsForPuzzle) -- daily puzzles
 * are harder to come back to every day, so they pay a flat bonus. */
export const DAILY_BONUS_POINTS = 15;

/** How many points completing *today's* daily puzzle is worth: the same
 * as a campaign puzzle of that shape/size, plus the daily bonus. */
export function pointsForDaily(shape: Shape, size: number): number {
  return pointsForPuzzle(shape, size) + DAILY_BONUS_POINTS;
}

/** Points deducted from the player's score each time they use a hint. */
export const HINT_COST = 10;

/** Fired on `window` specifically when a hint deducts points, carrying the
 * before/after score in `detail`. Kept separate from SCORE_EVENT so the
 * rank badge can tell "a hint just cost me points" (worth an animated
 * countdown and a highlight) apart from any other score change (which
 * still just updates instantly, as before). */
const HINT_EVENT = "sumotion:hint-used";

/** Deducts HINT_COST points for using a hint and returns the new total
 * (floored at 0, same as addScore). Fires both the hint-specific event
 * (for the animated countdown + highlight on the rank badge) and the
 * regular score-changed event (so any other listener relying on
 * subscribeScore alone still sees the update). */
export function spendOnHint(): number {
  const from = readScore();
  const to = Math.max(0, from - HINT_COST);
  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, String(to));
  } catch {
    // Best-effort persistence only.
  }
  window.dispatchEvent(new CustomEvent(HINT_EVENT, { detail: { from, to } }));
  window.dispatchEvent(new CustomEvent(SCORE_EVENT));
  return to;
}

/** Calls `onHint(from, to)` whenever a hint deducts points in this tab.
 * Returns an unsubscribe function. */
export function subscribeHintUsed(onHint: (from: number, to: number) => void): () => void {
  function handler(e: Event) {
    const { from, to } = (e as CustomEvent<{ from: number; to: number }>).detail;
    onHint(from, to);
  }
  window.addEventListener(HINT_EVENT, handler);
  return () => window.removeEventListener(HINT_EVENT, handler);
}

/** Fired on `window` as the "use a hint?" confirmation dialog opens and
 * closes, so the rank badge can highlight itself for the whole time the
 * player is being asked to spend points -- not just once they've actually
 * confirmed and the cost starts ticking down. */
const HINT_PROMPT_EVENT = "sumotion:hint-prompt";

/** Tells the rank badge whether the hint confirmation dialog is open. Pass
 * `false` both when the player cancels (no hint-used event ever fires, so
 * nothing else would turn the highlight back off) and right before
 * confirming (spendOnHint's own HINT_EVENT takes over the highlight from
 * there, for the duration of the countdown). */
export function setHintPromptOpen(open: boolean): void {
  window.dispatchEvent(new CustomEvent(HINT_PROMPT_EVENT, { detail: { open } }));
}

/** Calls `onChange(open)` whenever the hint confirmation dialog opens or
 * closes in this tab. Returns an unsubscribe function. */
export function subscribeHintPrompt(onChange: (open: boolean) => void): () => void {
  function handler(e: Event) {
    onChange((e as CustomEvent<{ open: boolean }>).detail.open);
  }
  window.addEventListener(HINT_PROMPT_EVENT, handler);
  return () => window.removeEventListener(HINT_PROMPT_EVENT, handler);
}

/** Overwrites the score with an exact value rather than adding a delta --
 * used only to restore a cloud save on sign-in, or to seed a brand-new
 * account's cloud doc from the player's current local (Guest) progress.
 * Floors at 0, same as addScore. */
export function setScore(value: number): number {
  const next = Math.max(0, Math.floor(value));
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
