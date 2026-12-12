import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { pullOrInitCloudDoc } from "../lib/cloudProgress";
import { signInWithGoogle, signOutUser, toProfileFields } from "../lib/authService";
import "./AccountBadge.css";

function GoogleLogo() {
  return (
    <svg className="account-badge__google-logo" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.96 10.71A5.4 5.4 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}

/** Shows the player's identity top-right, mirroring RankBadge's fixed
 * top-left placement -- "Guest" plus a "Sign in with Google" button when
 * signed out, or the account's name/avatar plus "Sign out" once signed in.
 * Mounted once in App.tsx so it persists across every route. Progress
 * syncs automatically in the background (see cloudProgress.ts) -- there's
 * deliberately no manual "sync now" affordance here; that's not something
 * a player should ever need to think about. */
export function AccountBadge() {
  const { user, loading, configured } = useAuth();
  const [busy, setBusy] = useState(false);

  async function handleSignIn() {
    if (busy) return;
    setBusy(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser) {
        // Restores an existing account's cloud save (or seeds a brand-new
        // account from this device's current Guest progress), then
        // reloads so every mount-time hook (shape levels, chaos points,
        // score) picks up the merged result -- the same pattern "Clear
        // All Progress" already uses.
        await pullOrInitCloudDoc(signedInUser.uid, toProfileFields(signedInUser));
        window.location.reload();
      }
    } catch {
      // Popup closed, blocked, or a transient auth error -- nothing to
      // recover, the player just stays signed out as before.
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    try {
      await signOutUser();
      window.location.reload();
    } finally {
      setBusy(false);
    }
  }

  const name = user?.displayName || user?.email?.split("@")[0] || "Player";

  return (
    <div className="account-badge">
      {loading ? (
        <span className="account-badge__name account-badge__name--loading">Guest</span>
      ) : user ? (
        <>
          {user.photoURL && (
            <img className="account-badge__avatar" src={user.photoURL} alt="" />
          )}
          <span className="account-badge__name">{name}</span>
          <button
            type="button"
            className="account-badge__button"
            onClick={handleSignOut}
            disabled={busy}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <span className="account-badge__name">Guest</span>
          <button
            type="button"
            className="account-badge__button account-badge__button--signin"
            onClick={handleSignIn}
            disabled={busy || !configured}
            title={configured ? undefined : "Sign-in isn't set up yet"}
          >
            <GoogleLogo />
            Sign in
          </button>
        </>
      )}
    </div>
  );
}
