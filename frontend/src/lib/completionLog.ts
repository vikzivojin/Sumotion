import { Timestamp, addDoc, collection, getCountFromServer, query, where } from "firebase/firestore";
import type { ShapeKind } from "../components/ShapeIcon";
import { auth, db } from "./firebase";

/** What a single completion event is filed under, for the admin "Puzzles
 * Played" view: a campaign puzzle of that shape, or "daily" for a daily
 * puzzle regardless of which shape it happened to be that day (the daily
 * schedule already determines that -- see lib/dailySchedule.ts -- so it
 * isn't tracked twice here). */
export type CompletionBucket = ShapeKind | "daily";

function completionsCollection() {
  if (!db) return null;
  return collection(db, "completions");
}

/** Fire-and-forget: logs one puzzle completion for the admin "Puzzles
 * Played" view (see fetchCompletionCounts below). A no-op while signed
 * out or Firebase isn't configured -- there's no account to attribute a
 * guest's play to, and nothing else in the game depends on this
 * succeeding either way. Call this once per *genuine* completion only --
 * e.g. the daily puzzle's own first-attempt-only guard (see
 * pages/DailyPuzzlePage.tsx) already keeps a replay from calling this
 * again. */
export function recordCompletion(bucket: CompletionBucket): void {
  const user = auth?.currentUser;
  const col = completionsCollection();
  if (!user || !col) return;
  addDoc(col, {
    bucket,
    uid: user.uid,
    completedAt: Timestamp.now(),
  }).catch((err) => {
    console.error("[completionLog] recordCompletion failed for", bucket, err);
  });
}

export interface CompletionCounts {
  triangle: number;
  square: number;
  hexagon: number;
  daily: number;
}

const ALL_BUCKETS: CompletionBucket[] = ["triangle", "square", "hexagon", "daily"];

/** Admin-only: how many completions of each bucket fall in the half-open
 * interval [start, end) -- pass exact day/month/year boundaries (see
 * lib/dailyDate.ts's easternDayBounds/easternMonthBounds/
 * easternYearBounds) without worrying about an off-by-one at the far
 * edge. Firestore's own rules are the real gate on who can call this
 * (see firestore.rules); a non-admin uid gets a permission-denied error
 * back from Firestore itself. Returns all-zero if Firebase isn't
 * configured. Four count-aggregation queries (one per bucket) rather
 * than fetching and counting every document client-side -- cheap
 * regardless of how many completions exist. */
export async function fetchCompletionCounts(start: Date, end: Date): Promise<CompletionCounts> {
  const col = completionsCollection();
  if (!col) return { triangle: 0, square: 0, hexagon: 0, daily: 0 };

  const startTs = Timestamp.fromDate(start);
  const endTs = Timestamp.fromDate(end);

  const snapshots = await Promise.all(
    ALL_BUCKETS.map((bucket) =>
      getCountFromServer(
        query(
          col,
          where("bucket", "==", bucket),
          where("completedAt", ">=", startTs),
          where("completedAt", "<", endTs)
        )
      )
    )
  );

  const counts = {} as CompletionCounts;
  ALL_BUCKETS.forEach((bucket, i) => {
    counts[bucket] = snapshots[i].data().count;
  });
  return counts;
}
