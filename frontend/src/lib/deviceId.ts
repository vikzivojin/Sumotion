const DEVICE_ID_KEY = "sumotion.deviceId";

/** A random id generated once per browser and persisted in localStorage,
 * used only to tell one signed-out visitor's daily activity apart from
 * another's for the admin page's usage stats (see lib/dailyPresence.ts).
 * It carries no personal information and isn't linked to anything else
 * about the player -- clearing browser storage, or playing from a
 * different browser or device, simply looks like a new guest, the same
 * limitation any login-free, cookie-based analytics has.
 *
 * Deliberately NOT cleared by "Clear All Progress" (see
 * lib/resetProgress.ts) -- that action resets game progress, not this
 * purely internal counting id. */
export function getDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = randomId();
    window.localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    // Storage unavailable (private browsing, disabled storage, etc.) --
    // fall back to a fresh id each call. This guest just won't dedupe
    // across page loads, which only affects the admin's unique-guest
    // count, nothing in gameplay.
    return randomId();
  }
}

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
