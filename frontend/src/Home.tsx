import { ShapeCard } from "./components/ShapeCard";
import type { ShapeKind } from "./components/ShapeIcon";
import { useShapeLevel } from "./hooks/useShapeLevel";
import "./Home.css";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

export function Home() {
  const triangleLevel = useShapeLevel("triangle");
  const squareLevel = useShapeLevel("square");
  const hexagonLevel = useShapeLevel("hexagon");

  const levels: Record<ShapeKind, number> = {
    triangle: triangleLevel,
    square: squareLevel,
    hexagon: hexagonLevel,
  };

  function handleSelect(shape: ShapeKind) {
    // The puzzle-playing view doesn't exist yet -- wire this up (e.g. to a
    // router) once it does.
    console.log(`selected ${shape}, currently level ${levels[shape]}`);
  }

  return (
    <main className="home">
      <h1 className="home__title">Sumotion</h1>
      <div className="home__shapes">
        {SHAPES.map((shape) => (
          <ShapeCard
            key={shape}
            shape={shape}
            level={levels[shape]}
            onSelect={handleSelect}
          />
        ))}
      </div>
    </main>
  );
}
