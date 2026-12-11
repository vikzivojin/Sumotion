import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "./firebase";

export type { User };

/** Opens the Google sign-in popup. No-op (resolves to null) if Firebase
 * hasn't been configured yet -- see lib/firebase.ts -- so clicking the
 * button before that's set up fails quietly instead of throwing. */
export async function signInWithGoogle(): Promise<User | null> {
  if (!auth) return null;
  const result = await signInWithPopup(auth, new GoogleAuthProvider());
  return result.user;
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

/** Calls `onChange(user)` immediately with the current signed-in user (or
 * null for Guest) and again every time auth state changes -- including the
 * very first check on page load, where Firebase restores a previous
 * session automatically. Returns an unsubscribe function. If Firebase
 * isn't configured, calls back once with null and never again -- the app
 * just stays in Guest mode. */
export function subscribeAuthState(onChange: (user: User | null) => void): () => void {
  if (!auth) {
    onChange(null);
    return () => {};
  }
  return onAuthStateChanged(auth, onChange);
}

export { isFirebaseConfigured };
/** Pulls the display-ready fields off a Firebase User for storing
 * alongside cloud progress (see cloudProgress.ts's AccountProfileFields). */
export function toProfileFields(user: User): { email: string | null; displayName: string | null } {
  return { email: user.email, displayName: user.displayName };
}

