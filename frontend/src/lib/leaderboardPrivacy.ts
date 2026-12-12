const STORAGE_KEY = "sumotion.leaderboard.anonymous";

/** Whether the player has chosen to hide their real name on the daily
 * leaderboard. Defaults to false (show the real Google display name) so
 * nobody's existing behavior changes unless they deliberately opt in.
 * Purely a local, same-device preference -- it isn't synced to the cloud
 * doc, since it's a per-browser choice about what to reveal, not game
 * progress. */
export function getPlayAnonymously(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPlayAnonymously(anonymous: boolean): void {
  try {
    if (anonymous) {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Best-effort persistence only.
  }
}

/** The name to actually submit to the leaderboard for the signed-in
 * player right now, respecting the anonymity toggle above. */
export function displayNameForLeaderboard(realDisplayName: string | null): string {
  return getPlayAnonymously() ? "Anonymous" : realDisplayName || "Player";
}
