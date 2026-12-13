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

/** The real UTC-offset-vs-`timeZone` gap, in minutes, that applies at
 * `instant` -- e.g. -300 for Eastern Standard Time, -240 for Eastern
 * Daylight Time. Used below to convert an Eastern wall-clock date (a
 * calendar day, with no time-of-day or zone of its own) into the actual
 * UTC instant it begins at, the way a real calendar app would, rather
 * than a fixed offset that would be wrong for roughly 8 months of the
 * year. */
function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // The same calendar/clock digits the zone reads at `instant`, but
  // (mis)interpreted as UTC -- the gap between that and the real instant
  // *is* the zone's offset from UTC at that moment.
  const wallAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second")
  );
  return (wallAsUtc - instant.getTime()) / 60000;
}

/** -> the UTC instant at which Eastern-time midnight begins on the
 * calendar date (y, m, d) -- y.g. 2026-12-12 00:00 Eastern is
 * 2026-12-12T05:00:00Z (EST, UTC-5). Re-checks the offset once against
 * its own first answer and corrects if needed, so a date that happens to
 * land right on a DST transition still resolves correctly. */
function easternMidnightUTC(y: number, m: number, d: number): Date {
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
  const offset1 = timeZoneOffsetMinutes(new Date(guess), EASTERN_TIME_ZONE);
  const t1 = guess - offset1 * 60000;
  const offset2 = timeZoneOffsetMinutes(new Date(t1), EASTERN_TIME_ZONE);
  const t = offset2 === offset1 ? t1 : guess - offset2 * 60000;
  return new Date(t);
}

/** Pure calendar-day arithmetic (no timezone involved) -- e.g. (2026, 12,
 * 32) normalizes to (2027, 1, 1), the same way (2026, 13, 1) normalizes to
 * (2027, 1, 1). Used to step from one Eastern calendar day/month/year to
 * the next without hand-rolling month-length/leap-year rules. */
function normalizeYMD(y: number, m: number, d: number): [number, number, number] {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
}

function parseYMD(dateString: string): [number, number, number] {
  const [y, m, d] = dateString.split("-").map(Number);
  return [y, m, d];
}

/** [start, end) UTC instants spanning one Eastern-time calendar day --
 * the half-open interval a Firestore range query wants directly (no
 * off-by-one at the far edge). `dateString` is "YYYY-MM-DD". */
export function easternDayBounds(dateString: string): [Date, Date] {
  const [y, m, d] = parseYMD(dateString);
  const start = easternMidnightUTC(y, m, d);
  const [ny, nm, nd] = normalizeYMD(y, m, d + 1);
  const end = easternMidnightUTC(ny, nm, nd);
  return [start, end];
}

/** [start, end) UTC instants spanning the whole Eastern-time calendar
 * month that `dateString` falls in (the day-of-month is ignored). */
export function easternMonthBounds(dateString: string): [Date, Date] {
  const [y, m] = parseYMD(dateString);
  const start = easternMidnightUTC(y, m, 1);
  const [ny, nm, nd] = normalizeYMD(y, m + 1, 1);
  const end = easternMidnightUTC(ny, nm, nd);
  return [start, end];
}

/** [start, end) UTC instants spanning the whole Eastern-time calendar
 * year that `dateString` falls in (the month/day are ignored). */
export function easternYearBounds(dateString: string): [Date, Date] {
  const [y] = parseYMD(dateString);
  const start = easternMidnightUTC(y, 1, 1);
  const end = easternMidnightUTC(y + 1, 1, 1);
  return [start, end];
}

export type DateGranularity = "day" | "month" | "year";

/** Like easternDayBounds/easternMonthBounds/easternYearBounds, but
 * returns the same [start, end) span as "YYYY-MM-DD" Eastern date
 * strings instead of UTC instants -- for querying a Firestore field
 * that stores the date as a string (e.g. dailyPresence's `date`) rather
 * than a Timestamp. Zero-padded ISO date strings sort the same way
 * lexicographically as they do chronologically, so a plain string
 * range query (">=" start, "<" end) works correctly. */
export function easternDateRange(dateString: string, granularity: DateGranularity): [string, string] {
  const [start, end] =
    granularity === "day"
      ? easternDayBounds(dateString)
      : granularity === "month"
        ? easternMonthBounds(dateString)
        : easternYearBounds(dateString);
  return [getEasternDateString(start), getEasternDateString(end)];
}
