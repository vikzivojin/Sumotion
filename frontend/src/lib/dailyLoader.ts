import type { AnyPuzzle } from "./puzzleLoader";

/** Every generated daily puzzle, keyed by its "YYYY-MM-DD" Eastern-time
 * date (see lib/dailyDate.ts). One file, dynamically imported, since --
 * unlike the three (large) per-shape campaign files -- this is small and
 * every shape/size is mixed together by date rather than split per shape. */
const importer = () => import("../data/generated/daily_puzzles.json");

let cache: Promise<Record<string, AnyPuzzle>> | null = null;

function loadAll(): Promise<Record<string, AnyPuzzle>> {
  if (!cache) {
    cache = importer().then((mod) => mod.default as unknown as Record<string, AnyPuzzle>);
  }
  return cache;
}

/** Looks up the daily puzzle for a given "YYYY-MM-DD" date. Resolves to
 * null if that date hasn't been generated (yet, or ever) -- the schedule
 * is seeded some weeks ahead at a time rather than generated live, so the
 * page needs to handle "not ready yet" the same way campaign levels do. */
export async function loadDailyPuzzle(date: string): Promise<AnyPuzzle | null> {
  const all = await loadAll();
  return all[date] ?? null;
}
