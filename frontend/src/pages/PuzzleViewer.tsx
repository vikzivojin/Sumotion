import { useEffect, useMemo, useRef, useState } from "react";
import { PuzzleGrid } from "../components/PuzzleGrid";
import { SHAPE_COLORS } from "../components/ShapeCard";
import { ShapeIcon, type ShapeKind } from "../components/ShapeIcon";
import { computeLayout } from "../lib/layout";
import { loadPuzzle, type AnyPuzzle } from "../lib/puzzleLoader";
import { useTimer } from "../hooks/useTimer";
import { readStoredLevel, writeStoredLevel } from "../hooks/useShapeLevel";
import { addChaosPoint, barycentricToColor } from "../lib/chaosGame";
import { readProgress, writeProgress, clearProgress } from "../lib/puzzleProgress";
import {
  HINT_COST,
  addScore,
  pointsForPuzzle,
  readScore,
  setHintPromptOpen,
  spendOnHint,
} from "../lib/score";
import { computeRankStatus } from "../lib/rank";
import { syncProgressNow } from "../lib/cloudProgress";
import { recordCompletion } from "../lib/completionLog";
import { hasSeenTutorial, markTutorialSeen } from "../lib/tutorial";
import { PuzzleTutorialModal } from "../components/PuzzleTutorialModal";
import { bumpGuestProgress, recordDailyPresence } from "../lib/dailyPresence";
import { useScore } from "../hooks/useScore";
import "./PuzzleViewer.css";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

interface PuzzleViewerProps {
  shape: ShapeKind;
  level: number;
  onExit?: () => void;
  /** Called when the player picks which shape's puzzle to play next from
   * the completion popup (one of the 3 real shapes, or a random one via
   * the "?" option) -- the completed shape's own level has already
   * advanced by the time this can be called, so the popup can show each
   * shape's correct next level immediately. */
  onSelectShape?: (shape: ShapeKind) => void;
}

/** Looks up the puzzle for (shape, level) -- lazily loading that shape's
 * full level data the first time it's needed -- and renders the interactive
 * viewer, a brief loading state while the data fetches, or a "not ready
 * yet" placeholder for a level beyond what's been generated (currently
 * levels 1-200 per shape; see lib/puzzleLoader.ts). */
export function PuzzleViewer({ shape, level, onExit, onSelectShape }: PuzzleViewerProps) {
  // Tracks which (shape, level) the resolved `result` actually belongs to,
  // alongside the result itself (null = loaded but doesn't exist). Keying
  // off this pair -- rather than a bare "is it loading" flag -- matters
  // because when `level` changes while this component stays mounted (e.g.
  // clicking "Next Puzzle"), an already-cached shape's data resolves on
  // a microtask: React can coalesce the "clear to loading" and "set to
  // the new puzzle" updates into a single re-render, so a naive
  // "loading/loaded" flag can skip the loading state entirely and never
  // actually swap away from the *previous* level's puzzle object. Deriving
  // "is this result current" from matching (shape, level) against what we
  // asked for guards against that regardless of how React batches it.
  const [result, setResult] = useState<{
    shape: ShapeKind;
    level: number;
    puzzle: AnyPuzzle | null;
  } | null>(null);
  const accentColor = SHAPE_COLORS[shape];

  useEffect(() => {
    let cancelled = false;
    loadPuzzle(shape, level).then((loaded) => {
      if (!cancelled) setResult({ shape, level, puzzle: loaded });
    });
    return () => {
      cancelled = true;
    };
  }, [shape, level]);

  const current = result && result.shape === shape && result.level === level ? result : null;
  const puzzle = current ? current.puzzle : undefined;

  if (puzzle === undefined) {
    return <div className="puzzle-viewer puzzle-viewer--empty" />;
  }

  if (!puzzle) {
    return (
      <div className="puzzle-viewer puzzle-viewer--empty">
        <p>
          Level {level} for {shape} isn&apos;t ready yet -- more levels are
          coming soon.
        </p>
        {onExit && (
          <button type="button" onClick={onExit}>
            ← Back to levels
          </button>
        )}
      </div>
    );
  }

  // Remounts (via `key`) on shape/level change so all per-puzzle state
  // below resets cleanly instead of trying to reconcile across puzzles.
  return (
    <PuzzleViewerInner
      key={`${shape}-${level}`}
      puzzle={puzzle}
      shape={shape}
      level={level}
      accentColor={accentColor}
      onExit={onExit}
      onSelectShape={onSelectShape}
    />
  );
}

function PuzzleViewerInner({
  puzzle,
  shape,
  level,
  accentColor,
  onExit,
  onSelectShape,
}: {
  puzzle: AnyPuzzle;
  shape: ShapeKind;
  level: number;
  accentColor: string;
  onExit?: () => void;
  onSelectShape?: (shape: ShapeKind) => void;
}) {
  const layout = useMemo(() => computeLayout(puzzle), [puzzle]);
  const numCells = puzzle.solution.length;

  const givenMask = useMemo(() => {
    const mask = new Array(numCells).fill(false) as boolean[];
    for (const idStr of Object.keys(puzzle.givens)) {
      mask[Number(idStr)] = true;
    }
    return mask;
  }, [puzzle, numCells]);

  // Read once per mount (this component fully remounts -- via the `key`
  // on PuzzleViewerInner above -- whenever shape/level changes, so there's
  // no need to re-check on every render).
  const restoredRef = useRef<{ values: (number | null)[]; seconds: number } | null | undefined>(
    undefined
  );
  if (restoredRef.current === undefined) {
    restoredRef.current = readProgress(shape, level, puzzle);
  }

  const [values, setValues] = useState<(number | null)[]>(() => {
    if (restoredRef.current) return restoredRef.current.values;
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

  // Only ever true for a shape's very first level, and only until the
  // tutorial's "Let's start" is clicked (see lib/tutorial.ts) -- gates
  // the timer below the same way `completed` already does, and the
  // PuzzleTutorialModal rendered further down.
  const [tutorialOpen, setTutorialOpen] = useState(
    () => level === 1 && !hasSeenTutorial(shape)
  );

  const { seconds, display: timerDisplay } = useTimer(
    completed || tutorialOpen,
    restoredRef.current?.seconds ?? 0
  );

  // The chaos-game color produced by *this* completion -- captured once,
  // right when the point is added, so the popup's heading always reflects
  // the triangle's state immediately after this puzzle instead of
  // whatever it happens to be re-derived as later.
  const [completionColor, setCompletionColor] = useState<string | null>(null);
  // Set once, only when this completion's points actually crossed into a
  // new rank, so the popup can call that out specifically.
  const [rankUpTo, setRankUpTo] = useState<string | null>(null);
  // Lets the player close the completion popup (the X button, or clicking
  // the backdrop) to look at the finished board underneath, without
  // losing the "completed" state itself.
  const [popupDismissed, setPopupDismissed] = useState(false);

  // Set while the "use a hint?" or "clear all?" confirmation dialog is
  // open; null means neither is showing. Both actions are destructive
  // enough (a hint costs points and can demote the player's rank; clearing
  // all can't be undone) to warrant asking first rather than acting
  // immediately on click.
  const [pendingConfirm, setPendingConfirm] = useState<"hint" | "clear-all" | null>(null);

  // Guards against React StrictMode's double-invoked effects in dev --
  // writeStoredLevel is idempotent (only ever moves forward), but adding a
  // chaos-game point must happen exactly once per real completion.
  const recordedCompletionRef = useRef(false);

  useEffect(() => {
    if (completed && !recordedCompletionRef.current) {
      recordedCompletionRef.current = true;
      writeStoredLevel(shape, level + 1);
      const point = addChaosPoint(shape);
      setCompletionColor(barycentricToColor(point));

      const prevRank = computeRankStatus(readScore()).rank;
      const newScore = addScore(pointsForPuzzle(puzzle.shape, puzzle.size));
      const newRank = computeRankStatus(newScore).rank;
      if (newRank.name !== prevRank.name) {
        setRankUpTo(newRank.name);
      }

      // No longer "in progress" once solved -- the shape's unlocked level
      // and the chaos point already capture that this puzzle is done.
      clearProgress(shape, level);
      syncProgressNow();
      recordCompletion(shape);
      recordDailyPresence();
      bumpGuestProgress(shape, level + 1);
    }
  }, [completed, shape, level]);

  // Saves every fill/clear and every timer tick, so leaving mid-puzzle --
  // closing the tab, navigating home, even an abrupt close -- loses at
  // most the last second of progress rather than the whole attempt.
  useEffect(() => {
    if (completed) return;
    writeProgress(shape, level, puzzle, values, seconds);
  }, [shape, level, puzzle, values, seconds, completed]);

  function tryFill(cellId: number, digit: number) {
    if (givenMask[cellId]) return;
    // Any valid digit for this puzzle (1..num_values) can be placed, right
    // or wrong -- rejecting wrong guesses outright would let a player
    // brute-force every cell by cycling through digits until one "sticks".
    // Completion is still judged separately, against the real solution
    // (see the `completed` memo below), so a wrong entry just sits there
    // until the player corrects it.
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

  // True once every non-given cell holds some value -- right or wrong --
  // so there's nothing left for a hint to reveal into.
  const noCellsLeftToHint = values.every((v, i) => givenMask[i] || v !== null);
  // Hints aren't free once the player can't actually afford one: at 0
  // (or any amount under HINT_COST) spendOnHint would floor at 0 and the
  // player would get a free reveal, which isn't the intent -- a hint
  // should always cost real points.
  const score = useScore();
  const cannotAffordHint = score < HINT_COST;

  function useHint() {
    // Defensive re-check: the button is already disabled below HINT_COST,
    // but readScore() (not the possibly-stale `score` from render) is the
    // real guard against a hint slipping through for free if the score
    // changed while the confirmation dialog was open.
    if (readScore() < HINT_COST) return;

    // Prefer the cell the player has selected, but only if it's actually
    // still blank -- hinting into a cell that's given or already filled
    // (even with a wrong guess) wouldn't make sense. Otherwise fall back
    // to a random blank cell.
    let targetId = selectedCellId;
    if (targetId === null || givenMask[targetId] || values[targetId] !== null) {
      const blankCells = values
        .map((_, i) => i)
        .filter((i) => !givenMask[i] && values[i] === null);
      if (blankCells.length === 0) return;
      targetId = blankCells[Math.floor(Math.random() * blankCells.length)];
    }

    const id = targetId;
    setValues((prev) => {
      const next = [...prev];
      next[id] = puzzle.solution[id];
      return next;
    });
    // Costs points immediately, and can demote the player's rank on the
    // spot -- score is always recomputed against the ladder fresh, so
    // there's no separate step needed to "apply" the demotion. Dispatches
    // its own event (see lib/score.ts) so the rank badge animates the
    // countdown instead of just jumping to the new total.
    spendOnHint();
    syncProgressNow();
  }

  function confirmPendingAction() {
    if (pendingConfirm === "hint") {
      // The hint's own HINT_EVENT (fired inside useHint -> spendOnHint)
      // picks up the rank badge's highlight from here, for the duration
      // of the point countdown -- so this never actually goes dark.
      setHintPromptOpen(false);
      useHint();
    } else if (pendingConfirm === "clear-all") {
      clearAll();
    }
    setPendingConfirm(null);
  }

  function cancelPendingConfirm() {
    if (pendingConfirm === "hint") {
      setHintPromptOpen(false);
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
    // tryFill/clearCell close over state that's current each render; only
    // re-bind the listener when the identity of what it reads changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCellId, completed, givenMask, puzzle]);

  const numberPalette = Array.from({ length: puzzle.num_values }, (_, i) => i + 1);
  const shapeLabel = shape.charAt(0).toUpperCase() + shape.slice(1);

  return (
    <div className="puzzle-viewer">
      <header className="puzzle-viewer__header">
        {onExit ? (
          <button type="button" className="puzzle-viewer__back" onClick={onExit}>
            ← Levels
          </button>
        ) : (
          <span />
        )}
        <h2 className="puzzle-viewer__title">
          {shapeLabel} · Level {level}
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
        onClueClick={(key) =>
          setPinnedClueKey((prev) => (prev === key ? null : key))
        }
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
          <button
            type="button"
            className="puzzle-viewer__hint"
            style={{ borderColor: accentColor }}
            disabled={noCellsLeftToHint || cannotAffordHint}
            title={cannotAffordHint ? `Need at least ${HINT_COST} points to use a hint` : undefined}
            onClick={() => {
              setPendingConfirm("hint");
              setHintPromptOpen(true);
            }}
          >
            Hint
          </button>
        </div>
      )}

      {tutorialOpen && (
        <PuzzleTutorialModal
          shape={shape}
          accentColor={accentColor}
          onStart={() => {
            markTutorialSeen(shape);
            setTutorialOpen(false);
          }}
        />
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

      {completed && !popupDismissed && (
        <div
          className="puzzle-viewer__complete-backdrop"
          onClick={() => setPopupDismissed(true)}
        >
          <div
            className="puzzle-viewer__complete-modal"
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
            <div
              className="puzzle-viewer__complete-heading"
              style={{ color: completionColor ?? accentColor }}
            >
              Level {level} Complete
            </div>
            <div className="puzzle-viewer__complete-time">Solved in {timerDisplay}!</div>
            {rankUpTo && (
              <div className="puzzle-viewer__complete-rankup">
                Rank up! Your new rank is {rankUpTo}.
              </div>
            )}
            <div className="puzzle-viewer__complete-actions">
              {onSelectShape && (
                <div className="puzzle-viewer__next-picker">
                  <span className="puzzle-viewer__next-picker-label">Next puzzle</span>
                  <div className="puzzle-viewer__next-picker-shapes">
                    {SHAPES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="puzzle-viewer__next-picker-shape"
                        onClick={() => onSelectShape(s)}
                        aria-label={`Play ${s}, level ${readStoredLevel(s)} next`}
                      >
                        <ShapeIcon shape={s} color={SHAPE_COLORS[s]} size={36} />
                        <span className="puzzle-viewer__next-picker-level">
                          {readStoredLevel(s)}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className="puzzle-viewer__next-picker-shape puzzle-viewer__next-picker-shape--random"
                      onClick={() => onSelectShape(SHAPES[Math.floor(Math.random() * SHAPES.length)])}
                      aria-label="Play a random shape next"
                    >
                      <span className="puzzle-viewer__next-picker-random">?</span>
                      <span className="puzzle-viewer__next-picker-level">?</span>
                    </button>
                  </div>
                </div>
              )}
              {onExit && (
                <button
                  type="button"
                  className="puzzle-viewer__complete-button puzzle-viewer__complete-button--secondary"
                  onClick={onExit}
                >
                  Home
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {pendingConfirm && (
        <div
          className="puzzle-viewer__confirm-backdrop"
          onClick={cancelPendingConfirm}
        >
          <div
            className="puzzle-viewer__confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="puzzle-viewer__confirm-text">
              {pendingConfirm === "hint"
                ? `Use a hint? A random cell will be filled with the correct number at the cost of ${HINT_COST} points from your score`
                : "Clear all of your entries for this puzzle? This can't be undone."}
            </p>
            <div className="puzzle-viewer__confirm-actions">
              <button
                type="button"
                className="puzzle-viewer__confirm-button puzzle-viewer__confirm-button--secondary"
                onClick={cancelPendingConfirm}
              >
                Cancel
              </button>
              <button
                type="button"
                className="puzzle-viewer__confirm-button"
                style={{
                  backgroundColor: pendingConfirm === "hint" ? accentColor : "#111827",
                }}
                onClick={confirmPendingAction}
              >
                {pendingConfirm === "hint" ? "Use hint" : "Clear all"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
