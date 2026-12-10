import { SHAPE_COLORS } from "./ShapeCard";
import type { ShapeKind } from "./ShapeIcon";
import {
  barycentricToColor,
  barycentricToPixel,
  CENTER_POINT,
  type BarycentricPoint,
} from "../lib/chaosGame";
import "./ChaosTriangle.css";

interface ChaosTriangleProps {
  points: BarycentricPoint[];
}

// Equilateral-ish triangle in a 300x320 viewBox: triangle corner bottom-left,
// square corner top, hexagon corner bottom-right -- matching the order the
// user described and the same red/green/blue already used for the shape
// cards below.
const CORNERS: Record<ShapeKind, [number, number]> = {
  triangle: [30, 280],
  square: [150, 72],
  hexagon: [270, 280],
};

const CORNER_DOT_RADIUS = 9;

/** The homepage's Sierpinski-by-chaos-game triangle. It always starts with
 * one point at the centroid; completing a puzzle appends one more point,
 * jumping halfway from the previous point toward the corner of the shape
 * that was just solved -- so N completed puzzles ever means N+1 points on
 * the triangle, and no point's color ever changes once it's placed (each
 * one's color is a fixed function of its own position, computed once here
 * from the position it was given when added). */
export function ChaosTriangle({ points }: ChaosTriangleProps) {
  const outline = `${CORNERS.triangle.join(",")} ${CORNERS.square.join(",")} ${CORNERS.hexagon.join(",")}`;
  const allPoints = [CENTER_POINT, ...points];
  const latest = allPoints[allPoints.length - 1];
  const [latestX, latestY] = barycentricToPixel(latest, CORNERS);

  return (
    <svg
      className="chaos-triangle"
      viewBox="0 0 300 320"
      role="img"
      aria-label="Sierpinski triangle built from completed puzzles"
    >
      <polygon points={outline} fill="none" stroke="#d1d5db" strokeWidth={1.5} />

      {allPoints.slice(0, -1).map((p, i) => {
        const [x, y] = barycentricToPixel(p, CORNERS);
        return <circle key={i} cx={x} cy={y} r={2.5} fill={barycentricToColor(p)} />;
      })}

      <circle
        cx={latestX}
        cy={latestY}
        r={5}
        fill={barycentricToColor(latest)}
        stroke="#1f2937"
        strokeWidth={1.5}
      />

      <circle cx={CORNERS.triangle[0]} cy={CORNERS.triangle[1]} r={CORNER_DOT_RADIUS} fill={SHAPE_COLORS.triangle} />
      <circle cx={CORNERS.square[0]} cy={CORNERS.square[1]} r={CORNER_DOT_RADIUS} fill={SHAPE_COLORS.square} />
      <circle cx={CORNERS.hexagon[0]} cy={CORNERS.hexagon[1]} r={CORNER_DOT_RADIUS} fill={SHAPE_COLORS.hexagon} />
    </svg>
  );
}
