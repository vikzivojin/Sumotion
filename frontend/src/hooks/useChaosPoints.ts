import { useEffect, useState } from "react";
import { readChaosPoints, type BarycentricPoint } from "../lib/chaosGame";

/** The accumulated chaos-game point history (one point per puzzle ever
 * completed), re-read from localStorage on mount -- mirrors useShapeLevel's
 * pattern so a fresh visit to the homepage always reflects the latest
 * completions. */
export function useChaosPoints(): BarycentricPoint[] {
  const [points, setPoints] = useState<BarycentricPoint[]>(() => readChaosPoints());

  useEffect(() => {
    setPoints(readChaosPoints());
  }, []);

  return points;
}
