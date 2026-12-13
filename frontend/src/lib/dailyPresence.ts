import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  query,
  runTransaction,
  setDoc,
  where,
} from "firebase/firestore";
import type { ShapeKind } from "../components/ShapeIcon";
import { readStoredLevel } from "../hooks/useShapeLevel";
import { type DateGranularity, easternDateRange, todaysDailyDate } from "./dailyDate";
import { getDeviceId } from "./deviceId";
import { auth, db } from "./firebase";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

type LevelSnapshot = Record<ShapeKind, number>;

function currentLevels(): LevelSnapshot {
  const levels = {} as LevelSnapshot;
  for (const shape of SHAPES) {
    levels[shape] = readStoredLevel(shape);
  }
  return levels;
}

/** Fire-and-forget: marks that this account (if signed in) or this guest
 * device (if not) completed at least one puzzle today -- daily or
 * campaign, any shape -- plus a snapshot of its current level in each
 * shape. Powers the admin page's daily unique-player counts, split
 * account vs. guest (see fetchUniquePlayerCounts below): without this, a
 * signed-out player's activity is otherwise completely invisible to the
 * person running the site. Call once per genuine completion, same as
 * recordCompletion in completionLog.ts.
 *
 * The doc id is deterministic (today's date + kind + identity), so
 * calling this again later the same day just re-sends the same doc
 * (picking up that identity's latest levels) rather than piling up rows
 * -- Firestore treats that as a harmless, idempotent update. */
export function recordDailyPresence(): void {
  if (!db) return;
  const date = todaysDailyDate();
  const user = auth?.currentUser;
  const kind = user ? "account" : "guest";
  const key = user ? user.uid : getDeviceId();
  const id = `${date}_${kind}_${key}`;

  setDoc(doc(db, "dailyPresence", id), {
    date,
    kind,
    key,
    levels: currentLevels(),
  }).catch((err) => {
    console.error("[dailyPresence] recordDailyPresence failed", err);
  });
}

export interface UniquePlayerCounts {
  accounts: number;
  guests: number;
  total: number;
}

/** Admin-only: how many distinct accounts, and how many distinct guest
 * devices, completed at least one puzzle in the given Eastern-time
 * day/month/year -- a "reach" metric, separate from (and smaller than, or
 * equal to) the raw completion counts in completionLog.ts, since one
 * player can complete many puzzles in a day but only counts once here. */
export async function fetchUniquePlayerCounts(
  dateString: string,
  granularity: DateGranularity
): Promise<UniquePlayerCounts> {
  if (!db) return { accounts: 0, guests: 0, total: 0 };
  const [start, end] = easternDateRange(dateString, granularity);
  const col = collection(db, "dailyPresence");

  const [accountsSnap, guestsSnap] = await Promise.all([
    getCountFromServer(
      query(col, where("date", ">=", start), where("date", "<", end), where("kind", "==", "account"))
    ),
    getCountFromServer(
      query(col, where("date", ">=", start), where("date", "<", end), where("kind", "==", "guest"))
    ),
  ]);

  const accounts = accountsSnap.data().count;
  const guests = guestsSnap.data().count;
  return { accounts, guests, total: accounts + guests };
}

export type GuestProgress = LevelSnapshot;

/** Admin-only: the furthest level any *signed-out* player has ever
 * reached in each shape -- the one place that blind spot (an account's
 * furthest level is already visible in the Players table above) becomes
 * visible, so running low on prepared puzzle content for a shape doesn't
 * go unnoticed just because the player approaching the end never signed
 * in. Updated by bumpGuestProgress below, every time a guest completes a
 * campaign puzzle. */
export async function fetchGuestProgress(): Promise<GuestProgress | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, "stats", "guestProgress"));
  if (!snap.exists()) return null;
  const data = snap.data();
  const levels = {} as GuestProgress;
  for (const shape of SHAPES) {
    const value = data[shape];
    levels[shape] = typeof value === "number" ? value : 1;
  }
  return levels;
}

/** Guest-only (no-op while signed in): ratchets the shared
 * stats/guestProgress document up to `level` for `shape`, never down.
 * Uses a transaction (read-then-conditionally-write, auto-retried by the
 * SDK against the latest server value) so two guests completing a level
 * moments apart can't race each other into a lost update -- and
 * firestore.rules independently enforces the same "never decreases"
 * constraint server-side, as a backstop. */
export function bumpGuestProgress(shape: ShapeKind, level: number): void {
  if (!db || auth?.currentUser) return;
  const database = db;
  const ref = doc(database, "stats", "guestProgress");

  runTransaction(database, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        triangle: shape === "triangle" ? level : 1,
        square: shape === "square" ? level : 1,
        hexagon: shape === "hexagon" ? level : 1,
      });
      return;
    }
    const data = snap.data();
    const current = typeof data[shape] === "number" ? data[shape] : 0;
    if (level <= current) return;
    tx.set(ref, { [shape]: level }, { merge: true });
  }).catch((err) => {
    console.error("[dailyPresence] bumpGuestProgress failed", err);
  });
}
