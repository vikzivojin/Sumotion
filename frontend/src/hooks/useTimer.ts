import { useEffect, useRef, useState } from "react";

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/** A 1-second-tick stopwatch that pauses whenever `paused` is true (used
 * for puzzle completion) and also pauses automatically when the tab/window
 * is hidden (the user switches away or minimizes), resuming when it's
 * visible again -- this is the closest a web page can get to "pauses if
 * the user closes the window or exits the page". `initialSeconds` lets a
 * caller resume a restored in-progress puzzle's elapsed time instead of
 * starting back at zero. */
export function useTimer(
  paused: boolean,
  initialSeconds = 0
): { seconds: number; display: string } {
  const [seconds, setSeconds] = useState(initialSeconds);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const tick = () => {
      if (!pausedRef.current && document.visibilityState === "visible") {
        setSeconds((s) => s + 1);
      }
    };
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return { seconds, display: formatTime(seconds) };
}
