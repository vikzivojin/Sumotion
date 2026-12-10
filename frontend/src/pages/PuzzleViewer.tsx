import { useEffect, useMemo, useRef, useState } from "react";
import { PuzzleGrid } from "../components/PuzzleGrid";
import { SHAPE_COLORS } from "../components/ShapeCard";
import type { ShapeKind } from "../components/ShapeIcon";
import { computeLayout } from "../lib/layout";
import { loadPuzzle, type AnyPuzzle } from "../lib/puzzleLoader";
import { useTimer } from "../hooks/useTimer";
import { writeStoredLevel } from "../hooks/useShapeLevel";
import { addChaosPoint, barycentricToColor } from "../lib/chaosGame";
import { readProgress, writeProgress, clearProgress } from "../lib/puzzleProgress";
import { addScore, pointsForPuzzle } from "../lib/score";
import "./PuzzleViewer.css";

interface PuzzleViewerProps {
  shape: ShapeKind;
  level: number;
  onExit?: () => void;
  onNext?: () => void;
}

/** Looks up the puzzle for (shape, level) -- lazily loading that shape's
 * full level data the first time it's needed -- and renders the interactive
 * viewer, a brief loading state while the data fetches, or a "not ready
 * yet" placeholder for a level beyond what's been generated (currently
 * levels 1-200 per shape; see lib/puzzleLoader.ts). */
export function PuzzleViewer({ shape, level, onExit, onNext }: PuzzleViewerProps) {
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
      onNext={onNext}
    />
  );
}

function PuzzleViewerInner({
  puzzle,
  shape,
  level,
  accentColor,
  onExit,
  onNext,
}: {
  puzzle: AnyPuzzle;
  shape: ShapeKind;
  level: number;
  accentColor: string;
  onExit?: () => void;
  onNext?: () => void;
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
  const { seconds, display: timerDisplay } = useTimer(completed, restoredRef.current?.seconds ?? 0);

  // The chaos-game color produced by *this* completion -- captured once,
  // right when the point is added, so the popup's heading always reflects
  // the triangle's state immediately after this puzzle instead of
  // whatever it happens to be re-derived as later.
  const [completionColor, setCompletionColor] = useState<string | null>(null);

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
      addScore(pointsForPuzzle(puzzle.shape, puzzle.size));
      // No longer "in progress" once solved -- the shape's unlocked level
      // and the chaos point already capture that this puzzle is done.
      clearProgress(shape, level);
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
        </div>
      )}

      {!completed && (
        <button
          type="button"
          className="puzzle-viewer__clear-all"
          disabled={values.every((v, i) => givenMask[i] || v === null)}
          onClick={clearAll}
        >
          Clear all
        </button>
      )}

      {completed && (
        <div className="puzzle-viewer__complete-backdrop">
          <div className="puzzle-viewer__complete-modal" style={{ borderColor: accentColor }}>
            <div
              className="puzzle-viewer__complete-heading"
              style={{ color: completionColor ?? accentColor }}
            >
              Level {level} Complete
            </div>
            <div className="puzzle-viewer__complete-time">Solved in {timerDisplay}!</div>
            <div className="puzzle-viewer__complete-actions">
              {onNext && (
                <button
                  type="button"
                  className="puzzle-viewer__complete-button"
                  style={{ backgroundColor: accentColor }}
                  onClick={onNext}
                >
                  Next Puzzle
                </button>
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
    </div>
  );
}
