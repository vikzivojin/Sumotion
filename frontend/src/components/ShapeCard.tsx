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

export function ShapeCard({ shape, level, onSelect }: ShapeCardProps) {
  return (
    <button
      type="button"
      className="shape-card"
      onClick={() => onSelect(shape)}
      aria-label={`Play ${SHAPE_LABELS[shape]}, currently Level ${level}`}
    >
      <ShapeIcon shape={shape} color={SHAPE_COLORS[shape]} size={76} />
      <span className="shape-card__level">Level {level}</span>
    </button>
  );
}
