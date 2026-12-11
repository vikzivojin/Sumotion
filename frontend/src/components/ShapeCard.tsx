import { ShapeIcon, type ShapeKind } from "./ShapeIcon";
import "./ShapeCard.css";

export type { ShapeKind };

export const SHAPE_COLORS: Record<ShapeKind, string> = {
  triangle: "#dc2626",
  square: "#16a34a",
  hexagon: "#2563eb",
};

const SHAPE_LABELS: Record<ShapeKind, string> = {
  triangle: "Triangle",
  square: "Square",
  hexagon: "Hexagon",
};

interface ShapeCardProps {
  shape: ShapeKind;
  level: number;
  onSelect: (shape: ShapeKind) => void;
}

// Traces a rounded-rect outline for a 160x160 card, starting at the center of
// the top edge and proceeding clockwise all the way back around to that same
// point. Drawn with an SVG stroke-dashoffset animation (see ShapeCard.css) so
// the outline appears to draw itself around the box on hover.
const OUTLINE_PATH =
  "M 80 1.5 L 144 1.5 A 14.5 14.5 0 0 1 158.5 16 L 158.5 144 " +
  "A 14.5 14.5 0 0 1 144 158.5 L 16 158.5 A 14.5 14.5 0 0 1 1.5 144 " +
  "L 1.5 16 A 14.5 14.5 0 0 1 16 1.5 L 80 1.5 Z";

export function ShapeCard({ shape, level, onSelect }: ShapeCardProps) {
  return (
    <button
      type="button"
      className="shape-card"
      onClick={() => onSelect(shape)}
      aria-label={`Play ${SHAPE_LABELS[shape]}, currently Level ${level}`}
    >
      <svg
        className="shape-card__outline"
        viewBox="0 0 160 160"
        aria-hidden="true"
      >
        <path d={OUTLINE_PATH} stroke={SHAPE_COLORS[shape]} fill="none" />
      </svg>
      <ShapeIcon shape={shape} color={SHAPE_COLORS[shape]} size={76} />
      <span className="shape-card__level">Level {level}</span>
    </button>
  );
}
