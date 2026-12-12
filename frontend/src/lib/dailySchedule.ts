import type { ShapeKind } from "../components/ShapeIcon";

/** Which shape+size the daily puzzle is, for each day of the week.
 *
 * "Largest" / "2nd-largest" / "3rd-largest" rank each shape's four
 * standard sizes (see generator/pipeline.py's SHAPE_SPECS) from biggest
 * to smallest:
 *   - square/hexagon: sizes 3, 4, 5, 6  -> largest=6, 2nd=5, 3rd=4
 *   - triangle:        sizes 2, 3, 4, 5 -> largest=5, 2nd=4, 3rd=3
 *
 * This table must stay in sync with generator/daily.py's
 * WEEKDAY_SCHEDULE (the Python side is what actually generates each
 * date's puzzle) -- it's duplicated here, rather than shipped inside the
 * puzzle data itself, purely so the homepage's Daily card can show
 * today's shape at a glance without fetching the puzzle payload.
 *
 * Keyed by JS `Date.getDay()`: Sunday=0 .. Saturday=6. */
export const DAILY_SCHEDULE: Record<number, { shape: ShapeKind; size: number }> = {
  0: { shape: "triangle", size: 5 }, // Sunday: largest triangle
  1: { shape: "square", size: 5 }, // Monday: 2nd-largest square
  2: { shape: "triangle", size: 3 }, // Tuesday: 3rd-largest triangle
  3: { shape: "hexagon", size: 5 }, // Wednesday: 2nd-largest hexagon
  4: { shape: "square", size: 6 }, // Thursday: largest square
  5: { shape: "triangle", size: 4 }, // Friday: 2nd-largest triangle
  6: { shape: "hexagon", size: 6 }, // Saturday: largest hexagon
};

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
