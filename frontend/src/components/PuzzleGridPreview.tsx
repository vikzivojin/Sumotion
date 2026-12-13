import { PuzzleGrid } from "./PuzzleGrid";
import { SHAPE_COLORS } from "./ShapeCard";
import type { ShapeKind } from "./ShapeIcon";
import { computeLayout } from "../lib/layout";
import type { AnyPuzzle } from "../lib/puzzleLoader";
import "./PuzzleGridPreview.css";

interface PuzzleGridPreviewProps {
  shape: ShapeKind;
  puzzle: AnyPuzzle | null;
  /** When true, shows one clue in its "active" (hovered/clicked) state --
   * highlighted direction, running sum in the label -- to illustrate what
   * happens when a player hovers or clicks a clue. When false, shows the
   * puzzle exactly as it looks the moment it's opened. */
  showActiveClue: boolean;
}

/** A small, inert illustration of a shape's real level-1 puzzle, used by
 * the rules tutorial (both the first-level popup and the standalone
 * Rules page) -- reuses the real PuzzleGrid renderer so the illustration
 * can never drift out of sync with how the game actually looks (colors,
 * clue shading, highlight style, and so on). Always shows level 1's
 * *starting* state (its givens only) -- nothing here is clickable. */
export function PuzzleGridPreview({ shape, puzzle, showActiveClue }: PuzzleGridPreviewProps) {
  if (!puzzle) {
    return <div className="puzzle-grid-preview puzzle-grid-preview--loading" aria-hidden="true" />;
  }

  const layout = computeLayout(puzzle);
  const givenMask = layout.cells.map((cell) => String(cell.id) in puzzle.givens);
  const values = layout.cells.map((cell, i) => (givenMask[i] ? puzzle.givens[String(cell.id)] : null));

  // Prefer a clue that already has a given cell in it, so the demo shows
  // a non-zero running sum ("3/12") rather than "0/12" -- falls back to
  // the first clue if none of them do.
  const demoClue =
    layout.clues.find((c) => c.cellIds.some((id) => givenMask[id])) ?? layout.clues[0];
  const activeClueKey =
    showActiveClue && demoClue ? `${demoClue.direction}:${demoClue.lineKey}` : null;

  return (
    <div className="puzzle-grid-preview">
      <PuzzleGrid
        layout={layout}
        values={values}
        givenMask={givenMask}
        selectedCellId={null}
        onSelectCell={() => {}}
        activeClueKey={activeClueKey}
        onClueHover={() => {}}
        onClueClick={() => {}}
        accentColor={SHAPE_COLORS[shape]}
      />
    </div>
  );
}
