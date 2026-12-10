import { useScore } from "../hooks/useScore";
import { computeRankStatus } from "../lib/rank";
import "./RankBadge.css";

/** Shows the player's current rank, total score, and a progress bar toward
 * the next rank -- mounted once in App.tsx (outside the routed pages) so
 * it stays fixed in the top-left corner across every page, not just the
 * homepage. */
export function RankBadge() {
  const score = useScore();
  const { rank, nextRank, progress } = computeRankStatus(score);

  return (
    <div className="rank-badge">
      <div className="rank-badge__row">
        <span className="rank-badge__name">{rank.name}</span>
        <span className="rank-badge__score">{score.toLocaleString()}</span>
      </div>
      <div
        className="rank-badge__bar-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-label={nextRank ? `Progress toward ${nextRank.name}` : "Maximum rank reached"}
      >
        <div className="rank-badge__bar-fill" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
