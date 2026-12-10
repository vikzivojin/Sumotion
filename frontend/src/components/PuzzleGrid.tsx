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
  const clueFill = withAlpha(accentColor, 0.16);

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
              fill={isActive ? withAlpha(accentColor, 0.3) : clueFill}
              stroke={accentColor}
              strokeWidth={isActive ? 2.5 : 1.5}
            />
            <text
              x={clue.position[0]}
              y={clue.position[1]}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={isActive ? 13 : 16}
              fontWeight={700}
              fill={accentColor}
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
