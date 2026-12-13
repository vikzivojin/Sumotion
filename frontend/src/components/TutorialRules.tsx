import { PuzzleGridPreview } from "./PuzzleGridPreview";
import type { ShapeKind } from "./ShapeIcon";
import { useLevelOnePuzzle } from "../hooks/useLevelOnePuzzle";
import "./TutorialRules.css";

export const SHAPE_LABEL: Record<ShapeKind, string> = {
  triangle: "triangle",
  square: "square",
  hexagon: "hexagon",
};

/** "1, 2, or 3" / "1, 2, 3, or 4" -- however many digits this shape's
 * puzzles use. */
function digitList(numValues: number): string {
  const digits = Array.from({ length: numValues }, (_, i) => String(i + 1));
  if (digits.length <= 1) return digits[0] ?? "";
  if (digits.length === 2) return `${digits[0]} or ${digits[1]}`;
  return `${digits.slice(0, -1).join(", ")}, or ${digits[digits.length - 1]}`;
}

interface TutorialPageProps {
  shape: ShapeKind;
}

/** First tutorial page: the puzzle's starting look, plus the rules of how
 * to solve it. Shared, verbatim, between the first-level popup (see
 * PuzzleTutorialModal.tsx) and the standalone Rules page. */
export function TutorialRulesPage({ shape }: TutorialPageProps) {
  const puzzle = useLevelOnePuzzle(shape);
  const label = SHAPE_LABEL[shape];
  const numValues = puzzle?.num_values ?? 3;

  return (
    <div className="tutorial-rules">
      <PuzzleGridPreview shape={shape} puzzle={puzzle} showActiveClue={false} />
      <ul className="tutorial-rules__list">
        <li>
          Fill in each empty {label} with a {digitList(numValues)}.
        </li>
        <li>No two touching {label}s contain the same number.</li>
        <li>
          The sum of the numbers in each direction equals the number shown at
          the edge of the puzzle.
        </li>
      </ul>
    </div>
  );
}

/** Second tutorial page: the same puzzle with one clue shown "active" --
 * hovered or clicked -- plus what that reveals. The explanation itself
 * doesn't vary by shape, only the illustration underneath it. */
export function TutorialCluePage({ shape }: TutorialPageProps) {
  const puzzle = useLevelOnePuzzle(shape);

  return (
    <div className="tutorial-rules">
      <PuzzleGridPreview shape={shape} puzzle={puzzle} showActiveClue />
      <ul className="tutorial-rules__list">
        <li>Hovering or clicking a clue reveals the direction its number applies to.</li>
        <li>It also reveals the sum of all numbers currently filled in along that direction.</li>
      </ul>
    </div>
  );
}
