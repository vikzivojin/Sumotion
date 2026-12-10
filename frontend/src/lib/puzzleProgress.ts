import type { ShapeKind } from "../components/ShapeIcon";
import type { AnyPuzzle } from "./puzzleLoader";

/** In-progress state for one (shape, level): every filled cell and the
 * elapsed timer, so leaving mid-puzzle (closing the tab, navigating away,
 * even an abrupt close) and coming back restores exactly where the player
 * left off. Saved continuously (every fill/clear and every timer tick),
 * not just on a clean exit. */
interface StoredProgress {
  /** Identifies the exact puzzle this progress belongs to (its solution,
   * joined) -- if the shipped puzzle for this shape/level ever changes
   * (e.g. regenerated data), a stale save for the old puzzle is detected
   * and discarded instead of corrupting the new one. */
  fingerprint: string;
  values: (number | null)[];
  seconds: number;
}

function progressKey(shape: ShapeKind, level: number): string {
  return `sumotion.progress.${shape}.${level}`;
}

function fingerprintOf(puzzle: AnyPuzzle): string {
  return puzzle.solution.join(",");
}

export function readProgress(
  shape: ShapeKind,
  level: number,
  puzzle: AnyPuzzle
): { values: (number | null)[]; seconds: number } | null {
  try {
    const raw = window.localStorage.getItem(progressKey(shape, level));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !Array.isArray((parsed as StoredProgress).values) ||
      typeof (parsed as StoredProgress).seconds !== "number" ||
      typeof (parsed as StoredProgress).fingerprint !== "string"
    ) {
      return null;
    }
    const stored = parsed as StoredProgress;
    if (stored.fingerprint !== fingerprintOf(puzzle)) return null;
    if (stored.values.length !== puzzle.solution.length) return null;
    return { values: stored.values, seconds: stored.seconds };
  } catch {
    return null;
  }
}

export function writeProgress(
  shape: ShapeKind,
  level: number,
  puzzle: AnyPuzzle,
  values: (number | null)[],
  seconds: number
): void {
  try {
    const payload: StoredProgress = { fingerprint: fingerprintOf(puzzle), values, seconds };
    window.localStorage.setItem(progressKey(shape, level), JSON.stringify(payload));
  } catch {
    // Best-effort persistence only.
  }
}

export function clearProgress(shape: ShapeKind, level: number): void {
  try {
    window.localStorage.removeItem(progressKey(shape, level));
  } catch {
    // Best-effort only.
  }
}

/** Removes every saved in-progress puzzle, across all shapes and levels --
 * used by the homepage options menu's "Clear All Progress". */
export function clearAllStoredProgress(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("sumotion.progress.")) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Best-effort only.
  }
}
