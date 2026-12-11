import { useEffect, useRef, useState } from "react";
import { useScore } from "../hooks/useScore";
import { computeRankStatus } from "../lib/rank";
import { readScore, subscribeHintUsed } from "../lib/score";
import "./RankBadge.css";

/** Shows the player's current rank, total score, and a progress bar toward
 * the next rank -- mounted once in App.tsx (outside the routed pages) so
 * it stays fixed in the top-left corner across every page, not just the
 * homepage. */
export function RankBadge() {
  const score = useScore();

  // What's actually rendered. Normally this just mirrors `score` the
  // instant it changes (puzzle completions, another tab, etc. -- all
  // still show up immediately, as before). A hint deduction is the one
  // exception: it drives `displayScore` through an animated countdown
  // instead, so `animatingRef` below blocks the plain mirroring effect
  // while that's in flight.
  const [displayScore, setDisplayScore] = useState(score);
  const [hintHighlight, setHintHighlight] = useState(false);
  const animatingRef = useRef(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!animatingRef.current) {
      setDisplayScore(score);
    }
  }, [score]);

  useEffect(() => {
    return subscribeHintUsed((from, to) => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      animatingRef.current = true;
      setHintHighlight(true);
      let current = from;
      setDisplayScore(current);

      // Ticks down one point at a time, spread evenly across exactly one
      // second in total -- e.g. the standard 10-point hint cost counts
      // down in 10 steps of 100ms each.
      const steps = Math.max(1, from - to);
      const stepMs = 1000 / steps;

      intervalRef.current = window.setInterval(() => {
        current -= 1;
        if (current <= to) {
          window.clearInterval(intervalRef.current!);
          intervalRef.current = null;
          animatingRef.current = false;
          // Picks up the real current score rather than the `to` this
          // animation started toward, in case something else changed the
          // score again while the countdown was still running.
          setDisplayScore(readScore());
          setHintHighlight(false);
        } else {
          setDisplayScore(current);
        }
      }, stepMs);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, []);

  const { rank, nextRank, progress } = computeRankStatus(displayScore);

  return (
    <div className={`rank-badge${hintHighlight ? " rank-badge--hint" : ""}`}>
      <div className="rank-badge__label">Rank</div>
      <div className="rank-badge__row">
        <span className="rank-badge__name">{rank.name}</span>
        <span className="rank-badge__score">{displayScore.toLocaleString()}</span>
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
