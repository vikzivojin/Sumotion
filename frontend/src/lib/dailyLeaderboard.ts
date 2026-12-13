import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { displayNameForLeaderboard } from "./leaderboardPrivacy";

/** One row of the daily leaderboard. `timeSeconds` is how long that
 * player took to solve the day's puzzle -- lower is better, there's no
 * separate "score" for the leaderboard itself (see lib/score.ts for the
 * player's overall point total, which a daily completion also adds to). */
export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  timeSeconds: number;
}

function entriesCollection(date: string) {
  if (!db) return null;
  return collection(db, "dailyScores", date, "entries");
}

/** Submits the signed-in player's time for `date` -- but *only* the
 * first time this is ever called for that date/player; every call after
 * that is a no-op. Deliberately first-attempt-only, not "best of": a
 * player who solves it slowly once then replays already knowing every
 * answer could otherwise post a fake, too-fast second time. A no-op
 * while signed out or Firebase isn't configured too -- the daily puzzle
 * and its points still work locally either way, the player just won't
 * appear on the (cloud-backed) leaderboard. firestore.rules enforces the
 * same "create only" rule for `timeSeconds` server-side too, as defense
 * in depth against a tampered/replayed request -- displayName is the one
 * field that stays editable afterward, see updateLeaderboardDisplayName
 * below. */
export async function submitDailyTime(date: string, timeSeconds: number): Promise<void> {
  const user = auth?.currentUser;
  const col = entriesCollection(date);
  if (!user || !col) return;

  const ref = doc(col, user.uid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return; // already have a time on file -- first attempt only
    }
    await setDoc(ref, {
      // Whatever the "play anonymously" toggle is set to right now wins
      // for the initial submission -- it can still be changed afterward
      // (see updateLeaderboardDisplayName), this is just the starting
      // value.
      displayName: displayNameForLeaderboard(user.displayName),
      timeSeconds,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[dailyLeaderboard] submitDailyTime failed for", date, err);
  }
}

/** Looks up the signed-in player's own entry for `date` directly from
 * Firestore -- the one source of truth that survives a cleared cache or
 * a move to a different domain, unlike dailyProgress.ts's local "claimed"
 * flag, which is scoped to a single browser origin and has no idea this
 * account already played today if it's never visited from here before.
 * Returns null if there's no entry yet, nobody's signed in, or Firebase
 * isn't configured -- a caller should treat all three the same as
 * "nothing to restore locally, proceed as a genuine first attempt". */
export async function fetchOwnDailyEntry(
  date: string
): Promise<{ timeSeconds: number } | null> {
  const user = auth?.currentUser;
  const col = entriesCollection(date);
  if (!user || !col) return null;

  try {
    const ref = doc(col, user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const timeSeconds = snap.data().timeSeconds;
    return typeof timeSeconds === "number" ? { timeSeconds } : null;
  } catch (err) {
    console.error("[dailyLeaderboard] fetchOwnDailyEntry failed for", date, err);
    return null;
  }
}

/** Renames the signed-in player's *already-submitted* entry for `date`,
 * in place -- used when they flip the "play anonymously" toggle after
 * they've already finished that day's puzzle, so the leaderboard reflects
 * their new choice immediately instead of only from the next day on. Only
 * ever touches displayName: firestore.rules separately enforces that an
 * update can never change timeSeconds, so even a tampered client request
 * trying to sneak a different time through this path is rejected
 * server-side -- the recorded time stays locked in forever, only who it's
 * attributed to can change. A no-op if there's no existing entry yet for
 * this date (nothing to rename), or signed out/unconfigured. */
export async function updateLeaderboardDisplayName(date: string, displayName: string): Promise<boolean> {
  const user = auth?.currentUser;
  const col = entriesCollection(date);
  if (!user || !col) return true; // nothing to do -- not configured/signed out

  const ref = doc(col, user.uid);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      return true; // hasn't submitted a time for this date yet -- nothing to rename
    }
    await setDoc(ref, { displayName, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch (err) {
    // Surfaced to the caller (see DailyLeaderboard.tsx) rather than only
    // logged -- a permission-denied write here (e.g. firestore.rules not
    // yet deployed with the "update" rule below) used to fail completely
    // silently: the checkbox would flip, the board would re-fetch the
    // still-unchanged entry, and the player would have no way to tell
    // their toggle didn't actually do anything.
    console.error("[dailyLeaderboard] updateLeaderboardDisplayName failed for", date, err);
    return false;
  }
}

/** The fastest `max` times for `date`, ascending (rank 1 first). Empty
 * (rather than throwing) if Firebase isn't configured, there's no
 * connectivity, or nobody's played yet. */
export async function fetchTopLeaderboard(date: string, max = 100): Promise<LeaderboardEntry[]> {
  const col = entriesCollection(date);
  if (!col) return [];
  try {
    const q = query(col, orderBy("timeSeconds", "asc"), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      uid: d.id,
      displayName: (d.data().displayName as string) || "Player",
      timeSeconds: d.data().timeSeconds as number,
    }));
  } catch (err) {
    console.error("[dailyLeaderboard] fetchTopLeaderboard failed for", date, err);
    return [];
  }
}

/** Where `timeSeconds` would rank among everyone who's played `date` so
 * far, as (rank, total) -- rank 1 means fastest. Uses count-aggregation
 * queries (cheap, no need to fetch every entry) rather than downloading
 * the whole leaderboard just to count it. Null if it can't be determined
 * (Firebase unconfigured, offline, etc.) -- callers should just omit the
 * percentile line in that case rather than guessing. */
export async function fetchRankAndTotal(
  date: string,
  timeSeconds: number
): Promise<{ rank: number; total: number } | null> {
  const col = entriesCollection(date);
  if (!col) return null;
  try {
    const [totalSnap, fasterSnap] = await Promise.all([
      getCountFromServer(col),
      getCountFromServer(query(col, where("timeSeconds", "<", timeSeconds))),
    ]);
    const total = totalSnap.data().count;
    const faster = fasterSnap.data().count;
    if (total === 0) return null;
    return { rank: faster + 1, total };
  } catch (err) {
    console.error("[dailyLeaderboard] fetchRankAndTotal failed for", date, err);
    return null;
  }
}

/** "You are in the top X% of players today" only makes sense -- and only
 * feels good -- below the halfway mark; see the wording rule this
 * implements in DailyLeaderboard.tsx. Null means don't show the line at
 * all (either the percentile couldn't be determined, or it's over 50%). */
export function topPercentile(rank: number, total: number): number | null {
  if (total <= 0) return null;
  const percentile = Math.ceil((rank / total) * 100);
  return percentile <= 50 ? percentile : null;
}
