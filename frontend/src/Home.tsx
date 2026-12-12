import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShapeCard } from "./components/ShapeCard";
import { DailyCard } from "./components/DailyCard";
import { ChaosTriangle } from "./components/ChaosTriangle";
import { OptionsMenu } from "./components/OptionsMenu";
import type { ShapeKind } from "./components/ShapeIcon";
import { useShapeLevel } from "./hooks/useShapeLevel";
import { useChaosPoints } from "./hooks/useChaosPoints";
import { barycentricToColor, CENTER_POINT, type BarycentricPoint } from "./lib/chaosGame";
import "./Home.css";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

/** Unlocks the "Reveal Your Journey" replay once the player has completed
 * at least this many puzzles of every shape. */
const COMPLETIONS_REQUIRED = 5;

/** How long each newly-revealed dot stays on screen before the next one
 * appears, during the replay animation. */
const REVEAL_STEP_MS = 250;

export function Home() {
  const navigate = useNavigate();
  const triangleLevel = useShapeLevel("triangle");
  const squareLevel = useShapeLevel("square");
  const hexagonLevel = useShapeLevel("hexagon");
  const chaosPoints = useChaosPoints();

  const levels: Record<ShapeKind, number> = {
    triangle: triangleLevel,
    square: squareLevel,
    hexagon: hexagonLevel,
  };

  // A shape's level is 1 + however many of its puzzles have been completed
  // (writeStoredLevel only ever advances on a real completion), so this
  // needs no separate completion counter of its own.
  const journeyUnlocked = SHAPES.every(
    (shape) => levels[shape] - 1 >= COMPLETIONS_REQUIRED
  );

  // null = showing the real, current state. A number mid-animation = how
  // many of the player's historical points to show so far, replayed from
  // the start in the order they were actually completed.
  const [revealCount, setRevealCount] = useState<number | null>(null);

  useEffect(() => {
    if (revealCount === null) return;
    if (revealCount >= chaosPoints.length) {
      // Reached the end -- the sliced view already matches the real,
      // current state exactly, so just stop overriding it.
      setRevealCount(null);
      return;
    }
    const timer = window.setTimeout(() => setRevealCount((c) => (c ?? 0) + 1), REVEAL_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [revealCount, chaosPoints.length]);

  const displayedPoints: BarycentricPoint[] =
    revealCount !== null ? chaosPoints.slice(0, revealCount) : chaosPoints;

  // The title always wears whatever color is currently marked on the
  // triangle -- the centroid blend before anything's been solved, then
  // each completed puzzle's resulting point color after that. While the
  // replay animation runs, this tracks the latest *revealed* dot instead,
  // so it updates in step with the animation and lands back on the real
  // color exactly when the replay finishes.
  const latestPoint =
    displayedPoints.length > 0 ? displayedPoints[displayedPoints.length - 1] : CENTER_POINT;
  const titleColor = barycentricToColor(latestPoint);

  function handleSelect(shape: ShapeKind) {
    navigate(`/play/${shape}`);
  }

  function handleReveal() {
    if (revealCount !== null) return; // already animating
    setRevealCount(0);
  }

  return (
    <main className="home">
      <OptionsMenu />
      <h1 className="home__title" style={{ color: titleColor }}>
        Sumotion
      </h1>
      <ChaosTriangle points={displayedPoints} />
      {journeyUnlocked && (
        <button
          type="button"
          className="home__reveal-button"
          onClick={handleReveal}
          disabled={revealCount !== null}
        >
          Retrace Your Journey
        </button>
      )}
      <div className="home__shapes">
        {SHAPES.map((shape) => (
          <ShapeCard
            key={shape}
            shape={shape}
            level={levels[shape]}
            onSelect={handleSelect}
          />
        ))}
        <DailyCard />
      </div>
    </main>
  );
}
