import { useNavigate } from "react-router-dom";
import "./RulesPage.css";

/** Stub page for the homepage options menu's "Rules" link -- the actual
 * rules content is still to be written; this just establishes the route. */
export function RulesPage() {
  const navigate = useNavigate();

  return (
    <div className="rules-page rules-page--empty">
      <h1>Rules</h1>
      <p>The rules page is coming soon.</p>
      <button type="button" onClick={() => navigate("/")}>
        ← Back to home
      </button>
    </div>
  );
}
