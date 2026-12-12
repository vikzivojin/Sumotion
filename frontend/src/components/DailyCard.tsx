import { useNavigate } from "react-router-dom";
import "./ShapeCard.css";

/** Distinct from the three shape accent colors (red/green/blue) so the
 * Daily card reads as its own, special thing on the homepage rather than
 * a fourth shape. */
const DAILY_COLOR = "#d97706";

// Same rounded-rect outline path ShapeCard uses, so the hover-draw
// animation (see ShapeCard.css) looks identical across all four cards.
const OUTLINE_PATH =
  "M 80 1.5 L 144 1.5 A 14.5 14.5 0 0 1 158.5 16 L 158.5 144 " +
  "A 14.5 14.5 0 0 1 144 158.5 L 16 158.5 A 14.5 14.5 0 0 1 1.5 144 " +
  "L 1.5 16 A 14.5 14.5 0 0 1 16 1.5 L 80 1.5 Z";

function CalendarIcon({ color, size = 76 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect x="10" y="16" width="80" height="74" rx="8" fill="none" stroke={color} strokeWidth="6" />
      <line x1="10" y1="38" x2="90" y2="38" stroke={color} strokeWidth="6" />
      <line x1="28" y1="8" x2="28" y2="24" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <line x1="72" y1="8" x2="72" y2="24" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <circle cx="50" cy="63" r="14" fill={color} />
    </svg>
  );
}

/** The homepage's 4th card, alongside the three shape cards -- today's
 * daily puzzle. Shares ShapeCard's visuals (size, hover-outline draw-in
 * animation) so it reads as one consistent set, but with its own color,
 * icon, and destination (/daily instead of /play/:shape). */
export function DailyCard() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className="shape-card"
      onClick={() => navigate("/daily")}
      aria-label="Play today's Daily Puzzle"
    >
      <svg className="shape-card__outline" viewBox="0 0 160 160" aria-hidden="true">
        <path d={OUTLINE_PATH} stroke={DAILY_COLOR} fill="none" />
      </svg>
      <CalendarIcon color={DAILY_COLOR} size={76} />
      <span className="shape-card__level">Daily Puzzle</span>
    </button>
  );
}
