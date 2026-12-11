import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { isAdminUid } from "../lib/adminAuth";
import { signInWithGoogle, signOutUser } from "../lib/authService";
import { type AdminUserRow, fetchAllUserDocs } from "../lib/cloudProgress";
import { computeRankStatus } from "../lib/rank";
import "./AdminPage.css";

/** Hidden data-only view for the app's operator. Reachable only by typing
 * /admin directly -- there's deliberately no link to it anywhere in the UI.
 * Reuses the same Google sign-in as everyone else; the admin allowlist
 * (VITE_ADMIN_UIDS) just decides whether to show this listing or a plain
 * "not authorized" message. The real access control is in firestore.rules,
 * which is what actually stops a non-admin account from reading every
 * user's doc -- this page's own check is only for a sensible UI. */
export function AdminPage() {
  const { user, loading, configured } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  const admin = isAdminUid(user?.uid);

  useEffect(() => {
    if (!admin) return;
    let cancelled = false;
    setFetching(true);
    setFetchError(null);
    fetchAllUserDocs()
      .then((data) => {
        if (cancelled) return;
        data.sort((a, b) => b.score - a.score);
        setRows(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setFetchError(err instanceof Error ? err.message : "Failed to load user data.");
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [admin]);

  if (loading) {
    return (
      <div className="admin-page admin-page--centered">
        <p>Loading…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-page admin-page--centered">
        <h1>Admin</h1>
        <p>Sign in with the admin Google account to continue.</p>
        <button
          type="button"
          className="admin-page__button"
          disabled={!configured}
          title={configured ? undefined : "Sign-in isn't set up yet"}
          onClick={() => void signInWithGoogle()}
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="admin-page admin-page--centered">
        <h1>Admin</h1>
        <p>
          Signed in as <strong>{user.email ?? user.displayName ?? user.uid}</strong>, but this
          account isn't authorized to view this page.
        </p>
        <button type="button" className="admin-page__button" onClick={() => void signOutUser()}>
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-page__header">
        <h1>Players</h1>
        <div className="admin-page__header-actions">
          <span className="admin-page__signed-in-as">{user.email}</span>
          <button type="button" className="admin-page__button" onClick={() => void signOutUser()}>
            Sign out
          </button>
          <button type="button" className="admin-page__button" onClick={() => navigate("/")}>
            ← Home
          </button>
        </div>
      </header>

      {fetching && <p>Loading player data…</p>}
      {fetchError && <p className="admin-page__error">{fetchError}</p>}

      {rows && (
        <p className="admin-page__count">
          {rows.length} {rows.length === 1 ? "account" : "accounts"}
        </p>
      )}

      {rows && rows.length > 0 && (
        <table className="admin-page__table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Score</th>
              <th>Rank</th>
              <th>Triangle</th>
              <th>Square</th>
              <th>Hexagon</th>
              <th>UID</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.uid}>
                <td>{row.displayName ?? row.email ?? "(unknown)"}</td>
                <td>{row.score}</td>
                <td>{computeRankStatus(row.score).rank.name}</td>
                <td>{row.levels.triangle}</td>
                <td>{row.levels.square}</td>
                <td>{row.levels.hexagon}</td>
                <td className="admin-page__uid">{row.uid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {rows && rows.length === 0 && !fetching && <p>No accounts have signed in yet.</p>}
    </div>
  );
}
