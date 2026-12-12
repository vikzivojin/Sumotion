import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearAllProgress } from "../lib/resetProgress";
import { syncProgressNow } from "../lib/cloudProgress";
import "./OptionsMenu.css";

export function OptionsMenu() {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();

  function closeMenu() {
    setOpen(false);
    setConfirming(false);
  }

  async function handleClearAll() {
    clearAllProgress();
    // Push the now-cleared state up too, while signed in -- otherwise the
    // account's cloud save would still hold the old progress and silently
    // restore it the next time this account signs in anywhere. syncProgressNow
    // reads who's signed in straight from Firebase's own auth state, so this
    // is a no-op while signed out rather than needing a uid passed in here.
    await syncProgressNow();
    // A full reload guarantees every hook that reads localStorage on mount
    // (shape levels, chaos points) reflects the reset immediately and
    // consistently, rather than threading a refresh callback through each.
    window.location.reload();
  }

  return (
    <div className="options-menu">
      <button
        type="button"
        className="options-menu__trigger"
        aria-label="Options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        ⋮
      </button>

      {open && (
        <>
          <div className="options-menu__backdrop" onClick={closeMenu} />
          <div className="options-menu__panel" role="menu">
            {!confirming ? (
              <>
                <button
                  type="button"
                  className="options-menu__item"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    navigate("/rules");
                  }}
                >
                  Rules
                </button>
                <button
                  type="button"
                  className="options-menu__item"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    navigate("/privacy");
                  }}
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  className="options-menu__item options-menu__item--danger"
                  role="menuitem"
                  onClick={() => setConfirming(true)}
                >
                  Clear All Progress
                </button>
              </>
            ) : (
              <div className="options-menu__confirm">
                <p className="options-menu__confirm-text">
                  Clear all progress? Every level, your rank, and the
                  triangle reset to the start. This can&apos;t be undone.
                </p>
                <div className="options-menu__confirm-actions">
                  <button
                    type="button"
                    className="options-menu__item"
                    onClick={() => setConfirming(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="options-menu__item options-menu__item--danger"
                    onClick={handleClearAll}
                  >
                    Clear everything
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
