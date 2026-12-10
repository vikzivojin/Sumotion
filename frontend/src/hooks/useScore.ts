import { useEffect, useState } from "react";
import { readScore, subscribeScore } from "../lib/score";

/** The player's total score, kept live: unlike useShapeLevel/useChaosPoints
 * (read once per mount), this is mounted for the whole app's lifetime --
 * see components/RankBadge.tsx -- so it needs to update the instant a
 * puzzle is completed, not just on the next navigation. */
export function useScore(): number {
  const [score, setScore] = useState<number>(() => readScore());

  useEffect(() => subscribeScore(() => setScore(readScore())), []);

  return score;
}
