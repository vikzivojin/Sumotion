import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { isAdminUid } from "../lib/adminAuth";
import { signInWithGoogle, signOutUser } from "../lib/authService";
import { type AdminUserRow, fetchAllUserDocs } from "../lib/cloudProgress";
import { computeRankStatus } from "../lib/rank";
import {
  easternDayBounds,
  easternMonthBounds,
  easternYearBounds,
  todaysDailyDate,
} from "../lib/dailyDate";
import { type CompletionCounts, fetchCompletionCounts } from "../lib/completionLog";
import {
  type GuestProgress,
  type UniquePlayerCounts,
  fetchGuestProgress,
  fetchUniquePlayerCounts,
} from "../lib/dailyPresence";
import "./AdminPage.css";

type Granularity = "day" | "month" | "year";

/** Finds a bare "https://..." URL inside an error message and renders it
 * as a clickable link, with the rest as plain text either side. Firestore's
 * own "this query needs an index" error conveniently embeds a direct
 * console link that creates it with one click -- the very first time the
 * Puzzles Played counts are ever queried, that link (not anything in this
 * codebase) is the actual fix, so it needs to be clickable rather than
 * buried in a wall of raw error text. */
function ErrorMessage({ message }: { message: string }) {
  const match = message.match(/https:\/\/\S+/);
  if (!match) return <>{message}</>;
  const url = match[0];
  const [before, after] = [message.slice(0, match.index), message.slice((match.index ?? 0) + url.length)];
  return (
    <>
      {before}
      <a href={url} target="_blank" rel="noreferrer">
        {url}
      </a>
      {after}
    </>
  );
}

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

  const [playedDate, setPlayedDate] = useState(() => todaysDailyDate());
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [counts, setCounts] = useState<CompletionCounts | null>(null);
  const [countsError, setCountsError] = useState<string | null>(null);
  const [countsLoading, setCountsLoading] = useState(false);

  const [uniqueCounts, setUniqueCounts] = useState<UniquePlayerCounts | null>(null);
  const [uniqueCountsError, setUniqueCountsError] = useState<string | null>(null);

  const [guestProgress, setGuestProgress] = useState<GuestProgress | null>(null);
  const [guestProgressError, setGuestProgressError] = useState<string | null>(null);
  const [guestProgressLoading, setGuestProgressLoading] = useState(false);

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

  useEffect(() => {
    if (!admin) return;
    let cancelled = false;
    setCountsLoading(true);
    setCountsError(null);
    const [start, end] =
      granularity === "day"
        ? easternDayBounds(playedDate)
        : granularity === "month"
          ? easternMonthBounds(playedDate)
          : easternYearBounds(playedDate);
    fetchCompletionCounts(start, end)
      .then((data) => {
        if (cancelled) return;
        setCounts(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setCountsError(err instanceof Error ? err.message : "Failed to load play counts.");
      })
      .finally(() => {
        if (!cancelled) setCountsLoading(false);
      });

    setUniqueCountsError(null);
    fetchUniquePlayerCounts(playedDate, granularity)
      .then((data) => {
        if (cancelled) return;
        setUniqueCounts(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setUniqueCountsError(
          err instanceof Error ? err.message : "Failed to load unique player counts."
        );
      });
    return () => {
      cancelled = true;
    };
  }, [admin, playedDate, granularity]);

  // Not date-scoped -- a single running high-water mark (see
  // lib/dailyPresence.ts's bumpGuestProgress), fetched once rather than
  // re-fetched on every date/granularity change above.
  useEffect(() => {
    if (!admin) return;
    let cancelled = false;
    setGuestProgressLoading(true);
    setGuestProgressError(null);
    fetchGuestProgress()
      .then((data) => {
        if (cancelled) return;
        setGuestProgress(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setGuestProgressError(
          err instanceof Error ? err.message : "Failed to load guest progress."
        );
      })
      .finally(() => {
        if (!cancelled) setGuestProgressLoading(false);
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

      <section className="admin-page__section">
        <h2>Puzzles Played</h2>

        <div className="admin-page__played-controls">
          <input
            type="date"
            className="admin-page__date-input"
            value={playedDate}
            onChange={(event) => setPlayedDate(event.target.value)}
            aria-label="Date"
          />
          <div className="admin-page__granularity" role="group" aria-label="Time range">
            {(
              [
                ["day", "Daily"],
                ["month", "Monthly"],
                ["year", "Annual"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={
                  granularity === value
                    ? "admin-page__granularity-button admin-page__granularity-button--active"
                    : "admin-page__granularity-button"
                }
                onClick={() => setGranularity(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {countsLoading && <p>Loading play counts…</p>}
        {countsError && (
          <p className="admin-page__error">
            <ErrorMessage message={countsError} />
          </p>
        )}

        {counts && !countsLoading && (
          <div className="admin-page__played-counts">
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{counts.square}</span>
              <span className="admin-page__played-label">Square</span>
            </div>
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{counts.triangle}</span>
              <span className="admin-page__played-label">Triangle</span>
            </div>
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{counts.hexagon}</span>
              <span className="admin-page__played-label">Hexagon</span>
            </div>
            <div className="admin-page__played-stat admin-page__played-stat--daily">
              <span className="admin-page__played-value">{counts.daily}</span>
              <span className="admin-page__played-label">Daily</span>
            </div>
          </div>
        )}

        {/* How many distinct people played at all that day/month/year,
            whether or not they ever signed in -- the raw counts above can
            double- (or many-) count one player across several puzzles, so
            this is the actual reach number, split by the one thing an
            operator can't otherwise see: whether a guest even has an
            account. */}
        <h3 className="admin-page__subheading">Unique Players</h3>
        {uniqueCountsError && (
          <p className="admin-page__error">
            <ErrorMessage message={uniqueCountsError} />
          </p>
        )}
        {uniqueCounts && !uniqueCountsError && (
          <div className="admin-page__played-counts">
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{uniqueCounts.accounts}</span>
              <span className="admin-page__played-label">Accounts</span>
            </div>
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{uniqueCounts.guests}</span>
              <span className="admin-page__played-label">Guests</span>
            </div>
            <div className="admin-page__played-stat admin-page__played-stat--daily">
              <span className="admin-page__played-value">{uniqueCounts.total}</span>
              <span className="admin-page__played-label">Total</span>
            </div>
          </div>
        )}
      </section>

      <section className="admin-page__section">
        <h2>Guest Progress</h2>
        <p className="admin-page__count">
          The furthest level any signed-out player has ever reached in each shape -- the Players
          table above only shows accounts, so this is the one place a guest closing in on the end
          of prepared content won't go unnoticed.
        </p>

        {guestProgressLoading && <p>Loading guest progress…</p>}
        {guestProgressError && (
          <p className="admin-page__error">
            <ErrorMessage message={guestProgressError} />
          </p>
        )}

        {!guestProgressLoading && !guestProgressError && (
          <div className="admin-page__played-counts">
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{guestProgress?.triangle ?? 1}</span>
              <span className="admin-page__played-label">Triangle</span>
            </div>
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{guestProgress?.square ?? 1}</span>
              <span className="admin-page__played-label">Square</span>
            </div>
            <div className="admin-page__played-stat">
              <span className="admin-page__played-value">{guestProgress?.hexagon ?? 1}</span>
              <span className="admin-page__played-label">Hexagon</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
