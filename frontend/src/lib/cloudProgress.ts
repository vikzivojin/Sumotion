import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import type { ShapeKind } from "../components/ShapeIcon";
import { readStoredLevel, restoreStoredLevel } from "../hooks/useShapeLevel";
import { type BarycentricPoint, readChaosPoints, restoreChaosPoints } from "./chaosGame";
import { auth, db } from "./firebase";
import { readScore, setScore } from "./score";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

/** The whole of a player's meaningful progress -- score/rank, each shape's
 * unlocked level, and the chaos-game point history -- as one document per
 * account. Deliberately leaves out any single in-progress puzzle's filled
 * cells/timer: that's a same-device convenience (see lib/puzzleProgress.ts),
 * not a milestone worth syncing across devices. */
export interface ProgressSnapshot {
  score: number;
  levels: Record<ShapeKind, number>;
  chaosPoints: BarycentricPoint[];
}

/** Display-only info about the signed-in account, stored alongside the
 * ProgressSnapshot fields on the same doc so the admin view can show who's
 * who. Never read back into local storage -- it's cloud metadata, not
 * something that round-trips through applySnapshotToLocal. */
export interface AccountProfileFields {
  email: string | null;
  displayName: string | null;
}

/** One row of the admin listing: a user's doc id (their Firebase uid) plus
 * whatever progress/profile fields are on it. */
export interface AdminUserRow extends ProgressSnapshot, AccountProfileFields {
  uid: string;
}

/** Firestore rejects a "nested array" outright -- an array whose elements
 * are themselves bare arrays -- and `chaosPoints` is exactly that
 * (BarycentricPoint = [number, number, number], so chaosPoints is an
 * array of arrays). Every write that included even one real chaos point
 * was silently failing (caught, logged to the console only) for exactly
 * this reason. Everywhere else in the app -- localStorage, chaosGame.ts --
 * keeps using the plain tuple form; only this Firestore read/write
 * boundary needs to know about the restriction, by converting each tuple
 * to/from a plain {a,b,c} object (an array of *objects* is fine). */
interface ChaosPointDoc {
  a: number;
  b: number;
  c: number;
}

function chaosPointsToDoc(points: BarycentricPoint[]): ChaosPointDoc[] {
  return points.map(([a, b, c]) => ({ a, b, c }));
}

function chaosPointsFromDoc(value: unknown): BarycentricPoint[] {
  if (!Array.isArray(value)) return [];
  const points: BarycentricPoint[] = [];
  for (const entry of value) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof (entry as Partial<ChaosPointDoc>).a === "number" &&
      typeof (entry as Partial<ChaosPointDoc>).b === "number" &&
      typeof (entry as Partial<ChaosPointDoc>).c === "number"
    ) {
      const { a, b, c } = entry as ChaosPointDoc;
      points.push([a, b, c]);
    }
  }
  return points;
}

export function buildLocalSnapshot(): ProgressSnapshot {
  const levels = {} as Record<ShapeKind, number>;
  for (const shape of SHAPES) {
    levels[shape] = readStoredLevel(shape);
  }
  return { score: readScore(), levels, chaosPoints: readChaosPoints() };
}

export function applySnapshotToLocal(snapshot: ProgressSnapshot): void {
  setScore(snapshot.score);
  for (const shape of SHAPES) {
    restoreStoredLevel(shape, snapshot.levels[shape] ?? 1);
  }
  restoreChaosPoints(snapshot.chaosPoints ?? []);
}

function userDocRef(uid: string) {
  if (!db) return null;
  return doc(db, "users", uid);
}

/** Called right after sign-in. An existing account's cloud save is always
 * authoritative: it replaces whatever is in local storage, so signing into
 * an account on a new device/browser restores your real progress instead
 * of averaging it with that device's blank slate. A brand-new account (no
 * cloud save yet) instead gets seeded from the player's current local
 * (Guest) progress, so nothing they've already done is lost by signing up.
 * Either way, returns the snapshot now in local storage -- the caller
 * should reload the page so every mount-time hook picks it up, the same
 * way "Clear All Progress" already does. */
export async function pullOrInitCloudDoc(
  uid: string,
  profile?: AccountProfileFields
): Promise<ProgressSnapshot> {
  const ref = userDocRef(uid);
  if (!ref) return buildLocalSnapshot();

  const existing = await getDoc(ref);
  if (existing.exists()) {
    const raw = existing.data();
    const data: ProgressSnapshot = {
      score: raw.score ?? 0,
      levels: raw.levels ?? ({ triangle: 1, square: 1, hexagon: 1 } as Record<ShapeKind, number>),
      chaosPoints: chaosPointsFromDoc(raw.chaosPoints),
    };
    applySnapshotToLocal(data);
    // Still refresh the display-name/email metadata on an existing doc --
    // these can change (renamed Google account, etc.) and cost nothing to
    // keep current.
    if (profile) {
      await setDoc(ref, { ...profile, updatedAt: serverTimestamp() }, { merge: true });
    }
    return data;
  }

  const local = buildLocalSnapshot();
  // Logged deliberately (not just on error): this is the one-time "seed a
  // brand-new account from local Guest progress" write, and a silent wrong
  // write here (e.g. seeding blank when local actually has progress) is
  // very hard to notice after the fact otherwise.
  console.info("[cloudProgress] seeding new account doc for", uid, local);
  try {
    await setDoc(ref, {
      ...local,
      chaosPoints: chaosPointsToDoc(local.chaosPoints),
      ...profile,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[cloudProgress] failed to seed new account doc for", uid, err);
    throw err;
  }
  return local;
}

/** Pushes the current local progress up to this account's cloud doc. Call
 * after any change to score/levels/chaos points while signed in (puzzle
 * completions, hints, Clear All Progress). A no-op if Firebase isn't
 * configured or nobody's actually signed in.
 *
 * Deliberately reads *who's* signed in from Firebase's own
 * `auth.currentUser` rather than taking a uid/profile passed in from a
 * caller's `useAuth()` hook. That hook's state is local to whichever
 * component mounted it, and starts as `{ user: null, loading: true }` on
 * every fresh mount -- `onAuthStateChanged` only resolves it a little
 * later. Puzzles remount per level (see PuzzleViewer's `key` prop), so a
 * puzzle solved quickly right after it mounts could complete before that
 * particular hook instance had resolved, silently passing a stale `null`
 * uid here and dropping the sync for that completion entirely, even
 * though the player was definitely signed in the whole time.
 * `auth.currentUser` is the SDK's single shared, synchronously-readable
 * source of truth -- it doesn't have that per-component lag. */
export async function syncProgressNow(): Promise<void> {
  const user = auth?.currentUser;
  if (!user) return;
  const ref = userDocRef(user.uid);
  if (!ref) return;
  const snapshot = buildLocalSnapshot();
  const profile: AccountProfileFields = { email: user.email, displayName: user.displayName };
  try {
    await setDoc(ref, {
      ...snapshot,
      chaosPoints: chaosPointsToDoc(snapshot.chaosPoints),
      ...profile,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Best-effort: a failed push (offline, transient error) shouldn't
    // break the game -- local storage is still fine for this session, and
    // the next successful mutation tries again. Still logged, though --
    // a silently-failing sync is exactly the kind of thing that's invisible
    // until someone notices their progress isn't showing up elsewhere.
    console.error("[cloudProgress] syncProgressNow failed for", user.uid, err);
  }
}

/** Admin-only: every signed-up player's saved progress, newest-updated
 * first. Firestore's own rules are the real gate here -- a non-admin uid
 * gets a permission-denied error back from Firestore itself, this call
 * doesn't enforce anything on its own. Returns an empty list if Firebase
 * isn't configured. */
export async function fetchAllUserDocs(): Promise<AdminUserRow[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, "users"));
  const rows: AdminUserRow[] = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data();
    rows.push({
      uid: docSnap.id,
      score: data.score ?? 0,
      levels: data.levels ?? ({ triangle: 1, square: 1, hexagon: 1 } as Record<ShapeKind, number>),
      chaosPoints: chaosPointsFromDoc(data.chaosPoints),
      email: data.email ?? null,
      displayName: data.displayName ?? null,
    });
  });
  return rows;
}
