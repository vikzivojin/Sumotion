import { useMemo } from "react";
import type { GridLayout } from "../lib/layout";

export interface PuzzleGridProps {
  layout: GridLayout;
  /** Current value per cell id, or null if empty. Includes givens. */
  values: (number | null)[];
  /** True for cells that were pre-filled by the puzzle (rendered darker). */
  givenMask: boolean[];
  selectedCellId: number | null;
  onSelectCell: (id: number) => void;
  /** `${direction}:${lineKey}` of the clue currently highlighted (hover or pin). */
  activeClueKey: string | null;
  onClueHover: (key: string | null) => void;
  onClueClick: (key: string | null) => void;
  /** Shape accent color (red/green/blue) used for clue cells and highlights. */
  accentColor: string;
}

function clueKeyOf(direction: string, lineKey: string): string {
  return `${direction}:${lineKey}`;
}

/** "#rrggbb" -> "rgba(r,g,b,alpha)", for a pastel clue fill that still
 * reads as the shape's accent color without being a solid block. */
function withAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function clamp255(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/** Blends a hex color toward white (positive `amount`) or black (negative
 * `amount`) by the given fraction -- e.g. shade(color, 0.15) is 15%
 * lighter, shade(color, -0.15) is 15% darker. */
function shade(hex: string, amount: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const target = amount >= 0 ? 255 : 0;
  const frac = Math.abs(amount);
  const toHex = (c: number) => clamp255(c + (target - c) * frac).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Maps each distinct clue direction to the color its (non-highlighted)
 * clue shapes render in. Squares only ever have 2 directions (rows and
 * columns), which already read unambiguously, so they're left exactly as
 * the shape's plain accent color. Triangles and hexagons have 3 (their
 * "x"/"y"/"z" cube-coordinate axes), which can be hard to tell apart at a
 * glance -- so for exactly-3-direction shapes, one direction keeps the
 * plain accent color, one is rendered 15% lighter, and the last 15%
 * darker. Directions are sorted for a stable, deterministic assignment
 * (not tied to the order clues happen to appear in the puzzle data). */
function buildDirectionColors(
  clues: GridLayout["clues"],
  accentColor: string
): Record<string, string> {
  const directions = Array.from(new Set(clues.map((c) => c.direction))).sort();
  const colors: Record<string, string> = {};
  if (directions.length === 3) {
    const [same, lighter, darker] = directions;
    colors[same] = accentColor;
    colors[lighter] = shade(accentColor, 0.15);
    colors[darker] = shade(accentColor, -0.15);
  } else {
    for (const direction of directions) {
      colors[direction] = accentColor;
    }
  }
  return colors;
}

export function PuzzleGrid({
  layout,
  values,
  givenMask,
  selectedCellId,
  onSelectCell,
  activeClueKey,
  onClueHover,
  onClueClick,
  accentColor,
}: PuzzleGridProps) {
  const { viewBox, cells, clues } = layout;

  const activeClue = activeClueKey
    ? clues.find((c) => clueKeyOf(c.direction, c.lineKey) === activeClueKey) ?? null
    : null;
  const highlightedCellIds = new Set(activeClue?.cellIds ?? []);

  // Only depends on the set of directions present (stable across a given
  // shape), not on puzzle content, but memoized anyway since it's
  // recomputed from `clues` on every render otherwise.
  const directionColors = useMemo(
    () => buildDirectionColors(clues, accentColor),
    [clues, accentColor]
  );

  return (
    <svg
      className="puzzle-grid"
      viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
      role="group"
      aria-label="Puzzle grid"
    >
      {cells.map((cell) => {
        const isGiven = givenMask[cell.id];
        const isSelected = cell.id === selectedCellId;
        const isHighlighted = highlightedCellIds.has(cell.id);
        const value = values[cell.id];
        const pointsAttr = cell.points.map((p) => p.join(",")).join(" ");

        return (
          <g key={cell.id}>
            <polygon
              className="puzzle-grid__cell"
              points={pointsAttr}
              fill={isGiven ? "#9ca3af" : "#e5e7eb"}
              stroke={isSelected ? accentColor : "#9ca3af"}
              strokeWidth={isSelected ? 3 : 1}
              onClick={() => !isGiven && onSelectCell(cell.id)}
              style={{ cursor: isGiven ? "default" : "pointer" }}
            />
            {isHighlighted && (
              <polygon
                points={pointsAttr}
                fill={accentColor}
                fillOpacity={0.22}
                stroke="none"
                pointerEvents="none"
              />
            )}
            {value !== null && (
              <text
                x={cell.center[0]}
                y={cell.center[1]}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={20}
                fontWeight={isGiven ? 700 : 500}
                fill="#1f2937"
                pointerEvents="none"
              >
                {value}
              </text>
            )}
          </g>
        );
      })}

      {clues.map((clue) => {
        const key = clueKeyOf(clue.direction, clue.lineKey);
        const isActive = key === activeClueKey;
        const currentSum = clue.cellIds.reduce(
          (sum, id) => sum + (values[id] ?? 0),
          0
        );
        const label = isActive ? `${currentSum}/${clue.target}` : `${clue.target}`;
        const pointsAttr = clue.points.map((p) => p.join(",")).join(" ");
        // The hover/pinned highlight is deliberately direction-agnostic --
        // it always reads as the shape's plain accent color, same as
        // before. Only the clue's resting (non-active) look is tinted by
        // direction.
        const restColor = directionColors[clue.direction] ?? accentColor;

        return (
          <g
            key={key}
            onMouseEnter={() => onClueHover(key)}
            onMouseLeave={() => onClueHover(null)}
            onClick={() => onClueClick(isActive ? null : key)}
            style={{ cursor: "pointer" }}
          >
            <polygon
              points={pointsAttr}
              fill={isActive ? withAlpha(accentColor, 0.3) : withAlpha(restColor, 0.16)}
              stroke={isActive ? accentColor : restColor}
              strokeWidth={isActive ? 2.5 : 1.5}
            />
            <text
              x={clue.position[0]}
              y={clue.position[1]}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={isActive ? 13 : 16}
              fontWeight={700}
              fill={isActive ? accentColor : restColor}
              pointerEvents="none"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
