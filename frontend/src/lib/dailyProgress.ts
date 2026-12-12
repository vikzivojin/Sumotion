import type { AnyPuzzle } from "./puzzleLoader";

/** In-progress state for *today's* daily attempt -- mirrors
 * lib/puzzleProgress.ts (same fingerprint-guarded shape), but keyed by
 * date string instead of (shape, level), and tracked in its own
 * localStorage namespace so it never collides with campaign saves. */
interface StoredDailyProgress {
  fingerprint: string;
  values: (number | null)[];
  seconds: number;
}

function progressKey(date: string): string {
  return `sumotion.daily.progress.${date}`;
}

function fingerprintOf(puzzle: AnyPuzzle): string {
  return puzzle.solution.join(",");
}

export function readDailyProgress(
  date: string,
  puzzle: AnyPuzzle
): { values: (number | null)[]; seconds: number } | null {
  try {
    const raw = window.localStorage.getItem(progressKey(date));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !Array.isArray((parsed as StoredDailyProgress).values) ||
      typeof (parsed as StoredDailyProgress).seconds !== "number" ||
      typeof (parsed as StoredDailyProgress).fingerprint !== "string"
    ) {
      return null;
    }
    const stored = parsed as StoredDailyProgress;
    if (stored.fingerprint !== fingerprintOf(puzzle)) return null;
    if (stored.values.length !== puzzle.solution.length) return null;
    return { values: stored.values, seconds: stored.seconds };
  } catch {
    return null;
  }
}

export function writeDailyProgress(
  date: string,
  puzzle: AnyPuzzle,
  values: (number | null)[],
  seconds: number
): void {
  try {
    const payload: StoredDailyProgress = { fingerprint: fingerprintOf(puzzle), values, seconds };
    window.localStorage.setItem(progressKey(date), JSON.stringify(payload));
  } catch {
    // Best-effort persistence only.
  }
}

export function clearDailyProgress(date: string): void {
  try {
    window.localStorage.removeItem(progressKey(date));
  } catch {
    // Best-effort only.
  }
}

/** Whether today's points (pointsForDaily) have already been credited for
 * this date. Points are awarded exactly once per date -- on first
 * completion -- no matter how many times the player revisits or re-solves
 * it afterwards (e.g. after "Clear all" on their own completed board).
 * A faster replay can still improve the player's leaderboard time (see
 * lib/dailyLeaderboard.ts), just without paying out points again. */
function claimedKey(date: string): string {
  return `sumotion.daily.claimed.${date}`;
}

export function hasClaimedDailyReward(date: string): boolean {
  try {
    return window.localStorage.getItem(claimedKey(date)) === "1";
  } catch {
    return false;
  }
}

export function markDailyRewardClaimed(date: string): void {
  try {
    window.localStorage.setItem(claimedKey(date), "1");
  } catch {
    // Best-effort only.
  }
}

/** Removes every saved daily-progress / claimed-reward entry -- used by
 * the homepage options menu's "Clear All Progress", alongside the
 * existing campaign clearAllStoredProgress. */
export function clearAllStoredDailyProgress(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("sumotion.daily.")) {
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
