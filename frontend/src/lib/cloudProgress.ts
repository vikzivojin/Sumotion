import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import type { ShapeKind } from "../components/ShapeIcon";
import { readStoredLevel, restoreStoredLevel } from "../hooks/useShapeLevel";
import { type BarycentricPoint, readChaosPoints, restoreChaosPoints } from "./chaosGame";
import { db } from "./firebase";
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
    const data = existing.data() as ProgressSnapshot;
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
  await setDoc(ref, { ...local, ...profile, updatedAt: serverTimestamp() });
  return local;
}

/** Pushes the current local progress up to this account's cloud doc. Call
 * after any change to score/levels/chaos points while signed in (puzzle
 * completions, hints, Clear All Progress). A no-op if Firebase isn't
 * configured or `uid` is null (signed out/Guest). */
export async function syncProgressNow(
  uid: string | null,
  profile?: AccountProfileFields
): Promise<void> {
  if (!uid) return;
  const ref = userDocRef(uid);
  if (!ref) return;
  const snapshot = buildLocalSnapshot();
  try {
    await setDoc(ref, { ...snapshot, ...profile, updatedAt: serverTimestamp() });
  } catch {
    // Best-effort: a failed push (offline, transient error) shouldn't
    // break the game -- local storage is still fine for this session, and
    // the next successful mutation tries again.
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
    const data = docSnap.data() as Partial<ProgressSnapshot & AccountProfileFields>;
    rows.push({
      uid: docSnap.id,
      score: data.score ?? 0,
      levels: data.levels ?? ({ triangle: 1, square: 1, hexagon: 1 } as Record<ShapeKind, number>),
      chaosPoints: data.chaosPoints ?? [],
      email: data.email ?? null,
      displayName: data.displayName ?? null,
    });
  });
  return rows;
}
