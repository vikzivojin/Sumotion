import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

// All of these come from Vite env vars (VITE_FIREBASE_*) rather than being
// hardcoded, so the same built app can point at different Firebase projects
// (or none at all) without a code change -- see .env.example. None of this
// is a traditional secret (Firebase's web config is meant to ship in client
// bundles; real security comes from Firestore's own rules), but keeping it
// out of source still lets each environment (local dev, Netlify) supply its
// own project.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/** True once every required Firebase env var is present. Until the project
 * is actually created and these are supplied (see .env.example /
 * FIREBASE_SETUP.md), the whole app should keep working exactly as it
 * always has -- Guest-only, everything in localStorage -- rather than
 * crashing on a missing/placeholder config. Every other export in this
 * module, and everything in lib/authService.ts and lib/cloudProgress.ts,
 * is guarded by this flag. */
export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId
);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(config);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app);
}

/** null when Firebase isn't configured -- callers must check
 * isFirebaseConfigured (or just that these aren't null) before using them. */
export const auth = authInstance;
export const db = dbInstance;
