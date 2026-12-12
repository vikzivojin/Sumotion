import { useEffect, useState } from "react";
import {
  readChaosPoints,
  subscribeChaosPoints,
  type BarycentricPoint,
} from "../lib/chaosGame";

/** The accumulated chaos-game point history (one point per puzzle ever
 * completed) -- kept live via subscribeChaosPoints (mirroring useScore),
 * so a persistently-mounted consumer (RankBadge) and a freshly-mounted
 * one (Home) both always reflect the latest completion. */
export function useChaosPoints(): BarycentricPoint[] {
  const [points, setPoints] = useState<BarycentricPoint[]>(() => readChaosPoints());

  useEffect(() => subscribeChaosPoints(() => setPoints(readChaosPoints())), []);

  return points;
}
