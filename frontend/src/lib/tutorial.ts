import type { ShapeKind } from "../components/ShapeIcon";

export function tutorialStorageKey(shape: ShapeKind): string {
  return `sumotion.tutorialSeen.${shape}`;
}

/** Whether this browser has already dismissed the "how to play" tutorial
 * for this shape (see components/PuzzleTutorialModal.tsx). Per-shape,
 * since each shape's clue directions/digit range differ enough to be
 * worth its own walkthrough the first time a player reaches its level 1. */
export function hasSeenTutorial(shape: ShapeKind): boolean {
  try {
    return window.localStorage.getItem(tutorialStorageKey(shape)) === "1";
  } catch {
    return false;
  }
}

export function markTutorialSeen(shape: ShapeKind): void {
  try {
    window.localStorage.setItem(tutorialStorageKey(shape), "1");
  } catch {
    // Best-effort persistence only.
  }
}
