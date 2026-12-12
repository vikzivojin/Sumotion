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

/** Records the player's one-and-only scoring/leaderboard attempt for a
 * date: today's points (pointsForDaily) are credited exactly once, on
 * first completion, and that same completion's time is the *only* one
 * that ever counts for the leaderboard (see lib/dailyLeaderboard.ts) --
 * replaying afterwards (e.g. via "Play Again", now already knowing every
 * answer) is just for fun and deliberately can't post a new score or
 * time, so there's no way to game a fast leaderboard time on a second
 * try. */
function claimedKey(date: string): string {
  return `sumotion.daily.claimed.${date}`;
}

/** The time (in seconds) of the player's first-ever completion of this
 * date's puzzle, or null if they haven't completed it yet. This is the
 * one true value shown for "your time" everywhere (the leaderboard rank
 * lookup, the percentile message) regardless of how many times they've
 * replayed since. */
export function getClaimedDailyAttemptSeconds(date: string): number | null {
  try {
    const raw = window.localStorage.getItem(claimedKey(date));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const seconds = (parsed as { seconds?: unknown })?.seconds;
    return typeof seconds === "number" ? seconds : null;
  } catch {
    return null;
  }
}

export function hasClaimedDailyReward(date: string): boolean {
  return getClaimedDailyAttemptSeconds(date) !== null;
}

export function markDailyRewardClaimed(date: string, seconds: number): void {
  try {
    window.localStorage.setItem(claimedKey(date), JSON.stringify({ seconds }));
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
