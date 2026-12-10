import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PuzzleViewer } from "./PuzzleViewer";
import { useShapeLevel } from "../hooks/useShapeLevel";
import type { ShapeKind } from "../components/ShapeIcon";

const VALID_SHAPES: readonly string[] = ["triangle", "square", "hexagon"];

function isShapeKind(value: string | undefined): value is ShapeKind {
  return !!value && VALID_SHAPES.includes(value);
}

/** Reads :shape from the URL, looks up the player's current unlocked level
 * for it, and renders the puzzle viewer -- or a friendly message if the
 * URL names something other than one of the three shapes. */
export function PlayRoute() {
  const { shape } = useParams<{ shape: string }>();
  const navigate = useNavigate();
  const validShape = isShapeKind(shape) ? shape : null;
  const storedLevel = useShapeLevel(validShape ?? "hexagon");

  // Lets the "Next Puzzle" button in the completion popup move straight to
  // the next level without a round trip through the homepage -- the stored
  // level (bumped by PuzzleViewer on completion) always matches or exceeds
  // this once a level's been solved, so overriding forward here never gets
  // out of sync with it.
  const [levelOverride, setLevelOverride] = useState<number | null>(null);

  useEffect(() => {
    setLevelOverride(null);
  }, [validShape]);

  if (!validShape) {
    return (
      <div className="puzzle-viewer puzzle-viewer--empty">
        <p>Unknown puzzle shape.</p>
        <button type="button" onClick={() => navigate("/")}>
          ← Back to levels
        </button>
      </div>
    );
  }

  const level = levelOverride ?? storedLevel;

  return (
    <PuzzleViewer
      shape={validShape}
      level={level}
      onExit={() => navigate("/")}
      onNext={() => setLevelOverride(level + 1)}
    />
  );
}
