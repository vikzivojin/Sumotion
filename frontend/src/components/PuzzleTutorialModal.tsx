import { useState } from "react";
import { SHAPE_LABEL, TutorialCluePage, TutorialRulesPage } from "./TutorialRules";
import type { ShapeKind } from "./ShapeIcon";
import "./PuzzleTutorialModal.css";

interface PuzzleTutorialModalProps {
  shape: ShapeKind;
  accentColor: string;
  /** Called when the player clicks "Let's start" on the second page --
   * the one and only way out of this modal. The caller marks the
   * tutorial seen and lets the (until now paused) timer start. */
  onStart: () => void;
}

/** Shown once per shape, the first time a player reaches that shape's
 * level 1 (gated in pages/PuzzleViewer.tsx via lib/tutorial.ts's
 * hasSeenTutorial/markTutorialSeen). Two pages: the puzzle's rules, then
 * what hovering/clicking a clue does. Deliberately has no backdrop-click
 * dismissal -- "Let's start" is the only way through, since that's also
 * the moment the puzzle's timer is allowed to start. */
export function PuzzleTutorialModal({ shape, accentColor, onStart }: PuzzleTutorialModalProps) {
  const [page, setPage] = useState<1 | 2>(1);
  const label = SHAPE_LABEL[shape];
  const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);

  return (
    <div className="puzzle-tutorial__backdrop">
      <div className="puzzle-tutorial__modal" style={{ borderColor: accentColor }}>
        <h2 className="puzzle-tutorial__heading">How to play: {capitalizedLabel}</h2>

        {page === 1 ? <TutorialRulesPage shape={shape} /> : <TutorialCluePage shape={shape} />}

        <div className="puzzle-tutorial__actions">
          {page === 1 ? (
            <button
              type="button"
              className="puzzle-tutorial__button"
              style={{ background: accentColor }}
              onClick={() => setPage(2)}
            >
              Next
            </button>
          ) : (
            <>
              <button
                type="button"
                className="puzzle-tutorial__button puzzle-tutorial__button--secondary"
                onClick={() => setPage(1)}
              >
                Back
              </button>
              <button
                type="button"
                className="puzzle-tutorial__button"
                style={{ background: accentColor }}
                onClick={onStart}
              >
                Let&apos;s start
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
