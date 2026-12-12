/** A named milestone in the overall rank ladder, and the total score
 * needed to reach it. */
export interface Rank {
  name: string;
  threshold: number;
}

/** The full rank ladder, in ascending order of the score needed to reach
 * each one. The first rank's threshold is always 0 -- every player starts
 * there. */
export const RANKS: Rank[] = [
  { name: "Point", threshold: 0 },
  { name: "Line", threshold: 100 },
  { name: "Triangle", threshold: 300 },
  { name: "Square", threshold: 500 },
  { name: "Pentagon", threshold: 750 },
  { name: "Hexagon", threshold: 1000 },
  { name: "Heptagon", threshold: 1500 },
  { name: "Octagon", threshold: 2000 },
  { name: "Decagon", threshold: 2500 },
  { name: "Dodecagon", threshold: 3000 },
  { name: "Icosagon", threshold: 4000 },
  { name: "Polyhedron", threshold: 5000 },
  { name: "Circle", threshold: 6500 },
  { name: "Mobius Strip", threshold: 8000 },
  { name: "Fractal", threshold: 10000 },
  { name: "Tesseract", threshold: 12000 },
  { name: "Hypersphere", threshold: 15000 },
];

export interface RankStatus {
  rank: Rank;
  rankIndex: number;
  /** null once the player has reached the final rank -- there's nothing
   * further to progress toward. */
  nextRank: Rank | null;
  /** 0..1, how far the player is from `rank`'s threshold toward
   * `nextRank`'s. Pinned to 1 at the final rank, so the progress bar
   * reads as full and stays full from then on. */
  progress: number;
}

/** Works out the player's current rank, the next one up, and how far
 * through that gap their score sits. */
export function computeRankStatus(score: number): RankStatus {
  let rankIndex = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (score >= RANKS[i].threshold) {
      rankIndex = i;
    } else {
      break;
    }
  }

  const rank = RANKS[rankIndex];
  const nextRank = RANKS[rankIndex + 1] ?? null;
  const progress = nextRank
    ? Math.max(0, Math.min(1, (score - rank.threshold) / (nextRank.threshold - rank.threshold)))
    : 1;

  return { rank, rankIndex, nextRank, progress };
}
