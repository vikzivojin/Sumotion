/** The daily puzzle flips over at midnight in the US Eastern timezone,
 * not the player's own local midnight -- so someone in California and
 * someone in New York see the same puzzle "today". Uses the real IANA
 * "America/New_York" zone (not a fixed UTC-5 offset) so the flip stays at
 * true local midnight through both EST and EDT, rather than silently
 * drifting an hour for the ~8 months a year Eastern time is in daylight
 * saving. */
const EASTERN_TIME_ZONE = "America/New_York";

/** -> "YYYY-MM-DD" for the Eastern-time calendar date `date` falls on.
 * Defaults to right now. The en-CA locale's short date format is
 * conveniently already ISO-ish (year-month-day, zero-padded), so this
 * needs no manual field assembly. */
export function getEasternDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: EASTERN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** -> 0 (Sunday) .. 6 (Saturday) for a "YYYY-MM-DD" date string, matching
 * JS `Date.getDay()`. Anchors the parse at UTC noon specifically so the
 * *browser's own* local timezone can never shift a date-only string onto
 * the adjacent calendar day -- this is about reading which weekday a
 * date string names, independent of where the player happens to be. */
export function weekdayOf(dateString: string): number {
  return new Date(`${dateString}T12:00:00Z`).getUTCDay();
}

/** Today's date string in the Eastern timezone -- the single source of
 * truth for "which daily puzzle is current" everywhere in the app. */
export function todaysDailyDate(): string {
  return getEasternDateString();
}
