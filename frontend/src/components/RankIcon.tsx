/** A small, fixed-size 2D glyph for each rank in lib/rank.ts's RANKS
 * ladder -- shown to the left of the rank name in RankBadge. Every icon
 * is drawn in the same 24x24 box so the space it takes up on the page is
 * identical regardless of which rank is current (a 20-sided Icosagon
 * takes no more room than a single Point), and every icon is a single
 * flat color -- the caller passes whatever color the rank name itself is
 * wearing (the current chaos-dot blend, same as the homepage title).
 *
 * The regular-polygon ranks (Triangle through Icosagon) all share one
 * vertex layout: points at 12,12 + radius 9.5, starting from straight up
 * and spaced evenly -- except Square and Octagon, which are rotated half
 * a step so they land flat-edge-up (an upright square/stop-sign octagon)
 * instead of corner-up, matching how those two shapes are drawn
 * everywhere else in the app and in general use. */

interface RankIconProps {
  rankName: string;
  color: string;
  size?: number;
}

const POLYGON_POINTS: Record<string, string> = {
  Triangle: "12.00,2.50 20.23,16.75 3.77,16.75",
  Square: "18.72,5.28 18.72,18.72 5.28,18.72 5.28,5.28",
  Pentagon: "12.00,2.50 21.04,9.06 17.58,19.69 6.42,19.69 2.96,9.06",
  Hexagon: "12.00,2.50 20.23,7.25 20.23,16.75 12.00,21.50 3.77,16.75 3.77,7.25",
  Heptagon:
    "12.00,2.50 19.43,6.08 21.26,14.11 16.12,20.56 7.88,20.56 2.74,14.11 4.57,6.08",
  Octagon:
    "15.64,3.22 20.78,8.36 20.78,15.64 15.64,20.78 8.36,20.78 3.22,15.64 3.22,8.36 8.36,3.22",
  Decagon:
    "12.00,2.50 17.58,4.31 21.04,9.06 21.04,14.94 17.58,19.69 12.00,21.50 6.42,19.69 2.96,14.94 2.96,9.06 6.42,4.31",
  Dodecagon:
    "12.00,2.50 16.75,3.77 20.23,7.25 21.50,12.00 20.23,16.75 16.75,20.23 12.00,21.50 7.25,20.23 3.77,16.75 2.50,12.00 3.77,7.25 7.25,3.77",
  Icosagon:
    "12.00,2.50 14.94,2.96 17.58,4.31 19.69,6.42 21.04,9.06 21.50,12.00 21.04,14.94 19.69,17.58 17.58,19.69 14.94,21.04 12.00,21.50 9.06,21.04 6.42,19.69 4.31,17.58 2.96,14.94 2.50,12.00 2.96,9.06 4.31,6.42 6.42,4.31 9.06,2.96",
};

// Fractal's own depth-1 Sierpinski hole, built by splitting the regular
// Triangle above into 4 and dropping the middle one -- see favicon.svg
// for the same construction one level deeper.
const FRACTAL_TRIANGLES = [
  "12.00,2.50 16.11,9.62 7.89,9.62",
  "16.11,9.62 20.23,16.75 12.00,16.75",
  "7.89,9.62 12.00,16.75 3.77,16.75",
];

// Tesseract's classic 2D projection: an outer and inner square (both
// upright, same orientation as Octagon/Square above) with their
// corresponding corners connected.
const TESSERACT_OUTER = "18.72,5.28 18.72,18.72 5.28,18.72 5.28,5.28";
const TESSERACT_INNER = "15.00,9.00 15.00,15.00 9.00,15.00 9.00,9.00";
const TESSERACT_CONNECTORS: [number, number, number, number][] = [
  [18.72, 5.28, 15.0, 9.0],
  [18.72, 18.72, 15.0, 15.0],
  [5.28, 18.72, 9.0, 15.0],
  [5.28, 5.28, 9.0, 9.0],
];

// Hexagon's own vertices, for Polyhedron's "cube" illusion below.
const HEXAGON_VERTICES: [number, number][] = [
  [12.0, 2.5],
  [20.23, 7.25],
  [20.23, 16.75],
  [12.0, 21.5],
  [3.77, 16.75],
  [3.77, 7.25],
];

export function RankIcon({ rankName, color, size = 20 }: RankIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="rank-icon"
    >
      {renderShape(rankName, color)}
    </svg>
  );
}

function renderShape(rankName: string, color: string) {
  switch (rankName) {
    case "Point":
      return <circle cx={12} cy={12} r={2.2} fill={color} />;

    case "Line":
      return (
        <line
          x1={3.5}
          y1={12}
          x2={20.5}
          y2={12}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
      );

    case "Triangle":
    case "Square":
    case "Pentagon":
    case "Hexagon":
    case "Heptagon":
    case "Octagon":
    case "Decagon":
    case "Dodecagon":
    case "Icosagon":
      return <polygon points={POLYGON_POINTS[rankName]} fill={color} />;

    case "Polyhedron":
      // A hexagon with 3 spokes to every other vertex -- the standard
      // "flattened cube" trick for suggesting a 3D solid in 2D.
      return (
        <>
          <polygon points={POLYGON_POINTS.Hexagon} fill={color} />
          {[0, 2, 4].map((i) => {
            const [x, y] = HEXAGON_VERTICES[i];
            return (
              <line
                key={i}
                x1={12}
                y1={12}
                x2={x}
                y2={y}
                stroke="#ffffff"
                strokeWidth={1}
                strokeLinecap="round"
              />
            );
          })}
        </>
      );

    case "Circle":
      return <circle cx={12} cy={12} r={9.5} fill={color} />;

    case "Mobius Strip":
      // Two tangent rings read as a simple infinity/twisted-loop glyph.
      return (
        <>
          <circle cx={7} cy={12} r={5.2} fill="none" stroke={color} strokeWidth={2.1} />
          <circle cx={17} cy={12} r={5.2} fill="none" stroke={color} strokeWidth={2.1} />
        </>
      );

    case "Fractal":
      return (
        <>
          {FRACTAL_TRIANGLES.map((pts) => (
            <polygon key={pts} points={pts} fill={color} />
          ))}
        </>
      );

    case "Tesseract":
      return (
        <>
          <polygon points={TESSERACT_OUTER} fill="none" stroke={color} strokeWidth={1.4} />
          <polygon points={TESSERACT_INNER} fill="none" stroke={color} strokeWidth={1.4} />
          {TESSERACT_CONNECTORS.map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={1.4} />
          ))}
        </>
      );

    case "Hypersphere":
      // A ringed circle -- a sphere-within-a-sphere, one step past plain
      // Circle the same way Hypersphere is one dimension past Circle.
      return (
        <>
          <circle cx={12} cy={12} r={9.5} fill="none" stroke={color} strokeWidth={1.6} />
          <circle cx={12} cy={12} r={4.3} fill={color} />
        </>
      );

    default:
      // Should never happen (every RANKS entry above is handled), but a
      // plain dot is a harmless fallback if the two ever drift apart.
      return <circle cx={12} cy={12} r={2.2} fill={color} />;
  }
}
