import { useNavigate } from "react-router-dom";
import { SHAPE_COLORS } from "../components/ShapeCard";
import { TutorialCluePage, TutorialRulesPage, SHAPE_LABEL } from "../components/TutorialRules";
import type { ShapeKind } from "../components/ShapeIcon";
import "./RulesPage.css";

const SHAPES: ShapeKind[] = ["triangle", "square", "hexagon"];

/** The same content shown the first time a player reaches a shape's
 * level 1 (see components/PuzzleTutorialModal.tsx), but all at once and
 * for all three shapes -- a permanent reference a player can come back to
 * any time from the homepage options menu, rather than something only
 * seen once and then gone. */
export function RulesPage() {
  const navigate = useNavigate();

  return (
    <div className="rules-page">
      <h1>How to Play</h1>

      {SHAPES.map((shape) => {
        const label = SHAPE_LABEL[shape];
        const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);
        return (
          <section
            key={shape}
            className="rules-page__section"
            style={{ borderColor: SHAPE_COLORS[shape] }}
          >
            <h2 className="rules-page__heading" style={{ color: SHAPE_COLORS[shape] }}>
              {capitalizedLabel}
            </h2>
            <div className="rules-page__pages">
              <TutorialRulesPage shape={shape} />
              <TutorialCluePage shape={shape} />
            </div>
          </section>
        );
      })}

      <button type="button" className="rules-page__back" onClick={() => navigate("/")}>
        ← Back to home
      </button>
    </div>
  );
}
