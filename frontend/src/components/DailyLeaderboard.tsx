import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { signInWithGoogle, toProfileFields } from "../lib/authService";
import { pullOrInitCloudDoc } from "../lib/cloudProgress";
import {
  fetchRankAndTotal,
  fetchTopLeaderboard,
  topPercentile,
  updateLeaderboardDisplayName,
  type LeaderboardEntry,
} from "../lib/dailyLeaderboard";
import {
  displayNameForLeaderboard,
  getPlayAnonymously,
  setPlayAnonymously,
} from "../lib/leaderboardPrivacy";
import "./DailyLeaderboard.css";

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

interface DailyLeaderboardProps {
  date: string;
  /** The player's own just-finished time this session, if any -- adds a
   * highlighted "your time" row/line and the "top X%" message on top of
   * the plain top-100 table. Omit (or pass null) before they've completed
   * today's puzzle. */
  myTimeSeconds?: number | null;
}

/** Today's leaderboard: the fastest 100 solve times for the day's daily
 * puzzle, plus -- once the player has finished it this session -- where
 * their own time landed. Entirely self-contained: fetches its own data,
 * handles its own loading/empty/offline states, and offers its own
 * sign-in prompt when signed out (signing in is required to actually
 * appear on the board; everyone can read it). */
export function DailyLeaderboard({ date, myTimeSeconds }: DailyLeaderboardProps) {
  const { user, loading, configured } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [myRank, setMyRank] = useState<{ rank: number; total: number } | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [anonymous, setAnonymous] = useState(() => getPlayAnonymously());
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchTopLeaderboard(date).then((rows) => {
      if (!cancelled) setEntries(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [date]);

  useEffect(() => {
    if (myTimeSeconds == null) {
      setMyRank(null);
      return;
    }
    let cancelled = false;
    fetchRankAndTotal(date, myTimeSeconds).then((result) => {
      if (!cancelled) setMyRank(result);
    });
    return () => {
      cancelled = true;
    };
  }, [date, myTimeSeconds]);

  function handleToggleAnonymous(next: boolean) {
    setAnonymous(next);
    setPlayAnonymously(next);
    setRenameError(false);
    if (!user) return;
    // Renames today's entry in place too (not just future submissions),
    // if one already exists -- updateLeaderboardDisplayName is a no-op
    // when there's nothing yet to rename. Re-fetches the list afterward
    // so the visible board reflects it immediately rather than waiting
    // for the next unrelated refresh.
    const newName = displayNameForLeaderboard(user.displayName);
    setRenaming(true);
    updateLeaderboardDisplayName(date, newName)
      .then((ok) => {
        if (!ok) setRenameError(true);
        return fetchTopLeaderboard(date);
      })
      .then((rows) => setEntries(rows))
      .finally(() => setRenaming(false));
  }

  async function handleSignIn() {
    if (signingIn) return;
    setSigningIn(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser) {
        await pullOrInitCloudDoc(signedInUser.uid, toProfileFields(signedInUser));
        window.location.reload();
      }
    } catch {
      // Popup closed/blocked -- stays signed out, nothing to recover.
    } finally {
      setSigningIn(false);
    }
  }

  const percentile = myRank ? topPercentile(myRank.rank, myRank.total) : null;

  return (
    <div className="daily-leaderboard">
      <h3 className="daily-leaderboard__title">Today&apos;s Leaderboard</h3>

      {myRank && (
        <p className="daily-leaderboard__my-rank">
          You finished #{myRank.rank} of {myRank.total} today.
        </p>
      )}
      {percentile !== null && (
        <p className="daily-leaderboard__percentile">
          You are in the top {percentile}% of players today
        </p>
      )}

      {!loading && !user && (
        <div className="daily-leaderboard__signin">
          <p>Sign in to add your time to today&apos;s leaderboard.</p>
          <button
            type="button"
            className="daily-leaderboard__signin-button"
            onClick={handleSignIn}
            disabled={signingIn || !configured}
            title={configured ? undefined : "Sign-in isn't set up yet"}
          >
            Sign in with Google
          </button>
        </div>
      )}

      {!loading && user && (
        <div className="daily-leaderboard__privacy">
          <label className="daily-leaderboard__privacy-label">
            <input
              type="checkbox"
              checked={anonymous}
              disabled={renaming}
              onChange={(e) => handleToggleAnonymous(e.target.checked)}
            />
            Hide my name (show as &quot;Anonymous&quot; on the leaderboard)
          </label>
          {renaming && <p className="daily-leaderboard__privacy-note">Updating…</p>}
          {!renaming && renameError && (
            <p className="daily-leaderboard__privacy-note daily-leaderboard__privacy-note--error">
              Couldn&apos;t update your name on today&apos;s leaderboard -- check your connection and try again.
            </p>
          )}
        </div>
      )}

      {entries === null ? (
        <p className="daily-leaderboard__status">Loading leaderboard…</p>
      ) : entries.length === 0 ? (
        <p className="daily-leaderboard__status">
          No times submitted yet today — be the first!
        </p>
      ) : (
        <ol className="daily-leaderboard__list">
          {entries.map((entry, i) => (
            <li
              key={entry.uid}
              className={
                user && entry.uid === user.uid
                  ? "daily-leaderboard__row daily-leaderboard__row--me"
                  : "daily-leaderboard__row"
              }
            >
              <span className="daily-leaderboard__rank">{i + 1}</span>
              <span className="daily-leaderboard__name">{entry.displayName}</span>
              <span className="daily-leaderboard__time">{formatTime(entry.timeSeconds)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
