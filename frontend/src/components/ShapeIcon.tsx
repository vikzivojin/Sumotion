export type ShapeKind = "triangle" | "square" | "hexagon";

interface ShapeIconProps {
  shape: ShapeKind;
  color: string;
  size?: number;
}

export function ShapeIcon({ shape, color, size = 72 }: ShapeIconProps) {
  const common = { width: size, height: size, viewBox: "0 0 100 100" };

  switch (shape) {
    case "triangle":
      return (
        <svg {...common} aria-hidden="true">
          <polygon points="50,8 95,90 5,90" fill={color} />
        </svg>
      );
    case "square":
      return (
        <svg {...common} aria-hidden="true">
          <rect x="10" y="10" width="80" height="80" rx="6" fill={color} />
        </svg>
      );
    case "hexagon":
      return (
        <svg {...common} aria-hidden="true">
          <polygon points="50,4 93,27 93,73 50,96 7,73 7,27" fill={color} />
        </svg>
      );
  }
}
