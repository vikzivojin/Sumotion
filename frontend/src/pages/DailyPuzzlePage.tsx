import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PuzzleGrid } from "../components/PuzzleGrid";
import { SHAPE_COLORS } from "../components/ShapeCard";
import { DailyLeaderboard } from "../components/DailyLeaderboard";
import { computeLayout } from "../lib/layout";
import { loadDailyPuzzle } from "../lib/dailyLoader";
import type { AnyPuzzle } from "../lib/puzzleLoader";
import { useTimer } from "../hooks/useTimer";
import { todaysDailyDate, weekdayOf } from "../lib/dailyDate";
import { WEEKDAY_NAMES } from "../lib/dailySchedule";
import {
  clearDailyProgress,
  getClaimedDailyAttemptSeconds,
  markDailyRewardClaimed,
  readDailyProgress,
  writeDailyProgress,
} from "../lib/dailyProgress";
import { addScore, pointsForDaily, readScore } from "../lib/score";
import { computeRankStatus } from "../lib/rank";
import { syncProgressNow } from "../lib/cloudProgress";
import { addChaosPoint } from "../lib/chaosGame";
import { recordCompletion } from "../lib/completionLog";
import { recordDailyPresence } from "../lib/dailyPresence";
import { fetchOwnDailyEntry, submitDailyTime } from "../lib/dailyLeaderboard";
import "./PuzzleViewer.css";
import "./DailyPuzzle.css";

/** Today's daily puzzle (see lib/dailySchedule.ts for which shape/size
 * each day of the week is) -- one puzzle, shared by every player, no
 * hints allowed, with a leaderboard of everyone's solve times. */
export function DailyPuzzlePage() {
  const navigate = useNavigate();
  // Fixed once per mount rather than re-read on every render -- the date
  // only actually changes at Eastern midnight, and re-deriving it mid
  // session would yank the player onto a different puzzle out from under
  // them if they happen to still be here when it rolls over.
  const [date] = useState(() => todaysDailyDate());

  const [result, setResult] = useState<{ date: string; puzzle: AnyPuzzle | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadDailyPuzzle(date).then((loaded) => {
      if (!cancelled) setResult({ date, puzzle: loaded });
    });
    return () => {
      cancelled = true;
    };
  }, [date]);

  // Bumped by "Play again" to force DailyPuzzleInner to remount with a
  // clean slate -- same trick PuzzleViewer uses for shape/level changes
  // (see its `key` prop), since useTimer has no reset of its own.
  const [attempt, setAttempt] = useState(0);

  const current = result && result.date === date ? result : null;
  const puzzle = current ? current.puzzle : undefined;

  if (puzzle === undefined) {
    return <div className="puzzle-viewer puzzle-viewer--empty" />;
  }

  if (!puzzle) {
    return (
      <div className="puzzle-viewer puzzle-viewer--empty">
        <p>Today&apos;s daily puzzle isn&apos;t ready yet -- check back soon.</p>
        <button type="button" onClick={() => navigate("/")}>
          ← Home
        </button>
      </div>
    );
  }

  return (
    <DailyPuzzleInner
      key={`${date}-${attempt}`}
      puzzle={puzzle}
      date={date}
      onExit={() => navigate("/")}
      onPlayAgain={() => {
        clearDailyProgress(date);
        setAttempt((a) => a + 1);
      }}
    />
  );
}

function DailyPuzzleInner({
  puzzle,
  date,
  onExit,
  onPlayAgain,
}: {
  puzzle: AnyPuzzle;
  date: string;
  onExit: () => void;
  onPlayAgain: () => void;
}) {
  const shape = puzzle.shape;
  const accentColor = SHAPE_COLORS[shape];
  const dayName = WEEKDAY_NAMES[weekdayOf(date)];
  const shapeLabel = shape.charAt(0).toUpperCase() + shape.slice(1);

  const layout = useMemo(() => computeLayout(puzzle), [puzzle]);
  const numCells = puzzle.solution.length;

  const givenMask = useMemo(() => {
    const mask = new Array(numCells).fill(false) as boolean[];
    for (const idStr of Object.keys(puzzle.givens)) {
      mask[Number(idStr)] = true;
    }
    return mask;
  }, [puzzle, numCells]);

  const restoredRef = useRef<{ values: (number | null)[]; seconds: number } | null | undefined>(
    undefined
  );
  if (restoredRef.current === undefined) {
    restoredRef.current = readDailyProgress(date, puzzle);
  }
  // Captured as a plain (non-ref) const so its narrowed type carries
  // through to every use below -- TS can't narrow a mutable ref's
  // `.current` across separate reads the way it can a local variable.
  const restored = restoredRef.current;

  // True when this mount is just re-opening a puzzle already solved
  // earlier today (restored progress whose values already match the
  // solution) -- as opposed to completing it live, just now, for the
  // first time this mount. Distinguishes "show me what I already did"
  // from "I just finished": the former shouldn't re-award points,
  // re-submit a leaderboard time, or pop the completion modal back up.
  const wasAlreadyCompletedOnLoad = useMemo(
    () => restored !== null && restored.values.every((v, i) => v === puzzle.solution[i]),
    [puzzle, restored]
  );

  const [values, setValues] = useState<(number | null)[]>(() => {
    if (restored) return restored.values;
    const initial: (number | null)[] = new Array(numCells).fill(null);
    for (const [idStr, value] of Object.entries(puzzle.givens)) {
      initial[Number(idStr)] = value;
    }
    return initial;
  });

  const [selectedCellId, setSelectedCellId] = useState<number | null>(null);
  const [hoverClueKey, setHoverClueKey] = useState<string | null>(null);
  const [pinnedClueKey, setPinnedClueKey] = useState<string | null>(null);
  const activeClueKey = hoverClueKey ?? pinnedClueKey;

  const completed = useMemo(
    () => values.every((v, i) => v === puzzle.solution[i]),
    [values, puzzle]
  );
  const { seconds, display: timerDisplay } = useTimer(completed, restored?.seconds ?? 0);

  const [completedSeconds, setCompletedSeconds] = useState<number | null>(() =>
    getClaimedDailyAttemptSeconds(date)
  );
  const [rankUpTo, setRankUpTo] = useState<string | null>(null);
  // Only pop the "complete!" modal up on its own for a *live* completion --
  // reopening an already-solved puzzle shows the finished board quietly.
  const [popupDismissed, setPopupDismissed] = useState(wasAlreadyCompletedOnLoad);
  const [pendingConfirm, setPendingConfirm] = useState<"clear-all" | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(wasAlreadyCompletedOnLoad);

  const recordedCompletionRef = useRef(false);
  // Set (once, inside the completion effect below -- never recomputed at
  // render time, since by the time of a later render the first-attempt
  // check it's based on would itself already be marked claimed) when a
  // completion is a replay happening *after* the player's real, scored
  // attempt today. Surfaced in the completion modal so replaying doesn't
  // look like it worked.
  const [isUnscoredReplay, setIsUnscoredReplay] = useState(false);

  useEffect(() => {
    if (!completed || recordedCompletionRef.current) return;
    recordedCompletionRef.current = true;

    if (wasAlreadyCompletedOnLoad) {
      // Just re-opening a puzzle already solved earlier today -- nothing
      // new to persist, award, or submit; completedSeconds already holds
      // the real first-attempt time from this component's initial state.
      return;
    }

    // Keeps the filled-in board visible on a later visit (rather than
    // resetting to blank) -- but note this is *display* persistence only;
    // it has no bearing on what counts for scoring/the leaderboard below.
    writeDailyProgress(date, puzzle, values, seconds);

    (async () => {
      let firstAttemptSeconds = getClaimedDailyAttemptSeconds(date);

      if (firstAttemptSeconds === null) {
        // The local flag is scoped to this one browser origin, so "no
        // local record" doesn't actually mean "genuinely never played
        // today" -- it's equally what a signed-in player sees on a fresh
        // domain, a cleared cache, or a different browser, even though
        // this same account already has a submitted time for today.
        // Firestore is keyed by the signed-in uid instead, so it's the
        // one check that survives all of those -- ask it before trusting
        // the local "nothing on file" result (a no-op for a signed-out
        // guest, who has no cloud identity for this to check against).
        const ownEntry = await fetchOwnDailyEntry(date);
        if (ownEntry) {
          // Already played today from this account, just not from this
          // origin before -- backfill the local flag with the *real*
          // first-attempt time so this doesn't need asking again, and
          // fall through to the replay branch below exactly as if the
          // local flag had been there all along.
          markDailyRewardClaimed(date, ownEntry.timeSeconds);
          firstAttemptSeconds = ownEntry.timeSeconds;
        }
      }

      if (firstAttemptSeconds === null) {
        // The genuine first-ever completion of today's puzzle: award
        // points, and this is the one and only time that will ever be
        // submitted to the leaderboard for this date (see
        // lib/dailyLeaderboard.ts's submitDailyTime and the matching
        // firestore.rules -- update is blocked entirely server-side too).
        markDailyRewardClaimed(date, seconds);
        // Moves the homepage chaos-triangle dot toward this puzzle's
        // shape, exactly like a campaign completion does -- the daily
        // puzzle is still a completion of that shape, it just doesn't
        // advance that shape's campaign level.
        addChaosPoint(puzzle.shape);
        const prevRank = computeRankStatus(readScore()).rank;
        const newScore = addScore(pointsForDaily(puzzle.shape, puzzle.size));
        const newRank = computeRankStatus(newScore).rank;
        if (newRank.name !== prevRank.name) {
          setRankUpTo(newRank.name);
        }
        syncProgressNow();
        recordCompletion("daily");
        recordDailyPresence();

        // Waits for the submission to land before revealing the
        // leaderboard panel (which immediately turns around and asks
        // Firestore for this player's own rank/total) -- otherwise that
        // query could race the submission and undercount today's total
        // by one (itself). The completion modal itself doesn't wait on
        // this -- it's keyed off `completed` alone -- so there's no
        // visible delay for the main "Daily Puzzle Complete!" popup.
        await submitDailyTime(date, seconds);
        setCompletedSeconds(seconds);
        setShowLeaderboard(true);
      } else {
        // A replay, after the real attempt -- the board shows this run's
        // result, but the leaderboard still (and only ever) reflects the
        // original first-attempt time (whether that came from this
        // origin's own local flag, or was just backfilled from Firestore
        // above).
        setIsUnscoredReplay(true);
        setCompletedSeconds(firstAttemptSeconds);
        setShowLeaderboard(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completed, date]);

  useEffect(() => {
    if (completed) return;
    writeDailyProgress(date, puzzle, values, seconds);
  }, [date, puzzle, values, seconds, completed]);

  function tryFill(cellId: number, digit: number) {
    if (givenMask[cellId]) return;
    if (digit < 1 || digit > puzzle.num_values) return;
    setValues((prev) => {
      const next = [...prev];
      next[cellId] = digit;
      return next;
    });
  }

  function clearCell(cellId: number) {
    if (givenMask[cellId]) return;
    setValues((prev) => {
      const next = [...prev];
      next[cellId] = null;
      return next;
    });
  }

  function clearAll() {
    setValues((prev) => prev.map((v, i) => (givenMask[i] ? v : null)));
  }

  function confirmPendingAction() {
    if (pendingConfirm === "clear-all") {
      clearAll();
    }
    setPendingConfirm(null);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (selectedCellId === null || completed) return;
      if (e.key >= "1" && e.key <= "9") {
        tryFill(selectedCellId, Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete") {
        clearCell(selectedCellId);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCellId, completed, givenMask, puzzle]);

  const numberPalette = Array.from({ length: puzzle.num_values }, (_, i) => i + 1);

  return (
    <div className="puzzle-viewer daily-puzzle">
      <header className="puzzle-viewer__header">
        <button type="button" className="puzzle-viewer__back" onClick={onExit}>
          ← Home
        </button>
        <h2 className="puzzle-viewer__title">
          {dayName}&apos;s Daily · {shapeLabel}
        </h2>
        <div className="puzzle-viewer__timer" aria-label="Elapsed time">
          {timerDisplay}
        </div>
      </header>

      <PuzzleGrid
        layout={layout}
        values={values}
        givenMask={givenMask}
        selectedCellId={selectedCellId}
        onSelectCell={setSelectedCellId}
        activeClueKey={activeClueKey}
        onClueHover={setHoverClueKey}
        onClueClick={(key) => setPinnedClueKey((prev) => (prev === key ? null : key))}
        accentColor={accentColor}
      />

      {!completed && (
        <div className="puzzle-viewer__palette" role="group" aria-label="Number input">
          {numberPalette.map((n) => (
            <button
              key={n}
              type="button"
              disabled={selectedCellId === null}
              onClick={() => selectedCellId !== null && tryFill(selectedCellId, n)}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            className="puzzle-viewer__clear"
            disabled={selectedCellId === null || givenMask[selectedCellId ?? -1]}
            onClick={() => selectedCellId !== null && clearCell(selectedCellId)}
          >
            Clear
          </button>
        </div>
      )}

      {!completed && (
        <button
          type="button"
          className="puzzle-viewer__clear-all"
          disabled={values.every((v, i) => givenMask[i] || v === null)}
          onClick={() => setPendingConfirm("clear-all")}
        >
          Clear all
        </button>
      )}

      {completed && popupDismissed && (
        <button type="button" className="daily-puzzle__play-again" onClick={onPlayAgain}>
          Play again
        </button>
      )}

      <button
        type="button"
        className="daily-puzzle__leaderboard-toggle"
        onClick={() => setShowLeaderboard((v) => !v)}
      >
        {showLeaderboard ? "Hide leaderboard" : "Show leaderboard"}
      </button>

      {showLeaderboard && (
        <DailyLeaderboard date={date} myTimeSeconds={completedSeconds} />
      )}

      {completed && !popupDismissed && (
        <div
          className="puzzle-viewer__complete-backdrop"
          onClick={() => setPopupDismissed(true)}
        >
          <div
            className="puzzle-viewer__complete-modal daily-puzzle__complete-modal"
            style={{ borderColor: accentColor }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="puzzle-viewer__complete-close"
              aria-label="Close"
              onClick={() => setPopupDismissed(true)}
            >
              ×
            </button>
            <div className="puzzle-viewer__complete-heading" style={{ color: accentColor }}>
              Daily Puzzle Complete!
            </div>
            <div className="puzzle-viewer__complete-time">Solved in {timerDisplay}!</div>
            {isUnscoredReplay && (
              <div className="daily-puzzle__replay-note">
                Only your first attempt each day counts for points and the
                leaderboard -- this run was just for fun.
              </div>
            )}
            {rankUpTo && (
              <div className="puzzle-viewer__complete-rankup">
                Rank up! Your new rank is {rankUpTo}.
              </div>
            )}
            <div className="puzzle-viewer__complete-actions">
              <button
                type="button"
                className="puzzle-viewer__complete-button"
                style={{ backgroundColor: accentColor }}
                onClick={() => {
                  setPopupDismissed(true);
                  setShowLeaderboard(true);
                }}
              >
                View Leaderboard
              </button>
              <button
                type="button"
                className="puzzle-viewer__complete-button puzzle-viewer__complete-button--secondary"
                onClick={() => {
                  setPopupDismissed(true);
                  onPlayAgain();
                }}
              >
                Play Again
              </button>
              <button
                type="button"
                className="puzzle-viewer__complete-button puzzle-viewer__complete-button--secondary"
                onClick={onExit}
              >
                Home
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingConfirm && (
        <div
          className="puzzle-viewer__confirm-backdrop"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            className="puzzle-viewer__confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="puzzle-viewer__confirm-text">
              Clear all of your entries for this puzzle? This can&apos;t be undone.
            </p>
            <div className="puzzle-viewer__confirm-actions">
              <button
                type="button"
                className="puzzle-viewer__confirm-button puzzle-viewer__confirm-button--secondary"
                onClick={() => setPendingConfirm(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="puzzle-viewer__confirm-button"
                style={{ backgroundColor: "#111827" }}
                onClick={confirmPendingAction}
              >
                Clear all
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
