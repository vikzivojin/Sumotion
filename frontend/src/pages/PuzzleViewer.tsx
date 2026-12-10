import { useEffect, useMemo, useState } from "react";
import { PuzzleGrid } from "../components/PuzzleGrid";
import { SHAPE_COLORS } from "../components/ShapeCard";
import type { ShapeKind } from "../components/ShapeIcon";
import { computeLayout } from "../lib/layout";
import { loadPuzzle, type AnyPuzzle } from "../lib/puzzleLoader";
import { useTimer } from "../hooks/useTimer";
import { writeStoredLevel } from "../hooks/useShapeLevel";
import "./PuzzleViewer.css";

interface PuzzleViewerProps {
  shape: ShapeKind;
  level: number;
  onExit?: () => void;
}

/** Looks up the puzzle for (shape, level) and either renders the interactive
 * viewer or a "not ready yet" placeholder -- only level 1 exists per shape
 * so far, since generating/shipping all four sizes per shape to the
 * frontend isn't wired up yet (see lib/puzzleLoader.ts). */
export function PuzzleViewer({ shape, level, onExit }: PuzzleViewerProps) {
  const puzzle = loadPuzzle(shape, level);
  const accentColor = SHAPE_COLORS[shape];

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
    />
  );
}

function PuzzleViewerInner({
  puzzle,
  shape,
  level,
  accentColor,
  onExit,
}: {
  puzzle: AnyPuzzle;
  shape: ShapeKind;
  level: number;
  accentColor: string;
  onExit?: () => void;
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

  const [values, setValues] = useState<(number | null)[]>(() => {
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
  const { display: timerDisplay } = useTimer(completed);

  useEffect(() => {
    if (completed) {
      writeStoredLevel(shape, level + 1);
    }
  }, [completed, shape, level]);

  function tryFill(cellId: number, digit: number) {
    if (givenMask[cellId]) return;
    if (digit < 1 || digit > puzzle.num_values) return;
    // "If a user puts in a wrong number, nothing happens" -- silently
    // reject anything that doesn't match the solution, no error shown.
    if (digit !== puzzle.solution[cellId]) return;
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

      {completed && (
        <div className="puzzle-viewer__complete" style={{ borderColor: accentColor }}>
          Solved in {timerDisplay}!
        </div>
      )}
    </div>
  );
}
