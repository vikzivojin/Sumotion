import { useEffect, useState } from "react";
import type { ShapeKind } from "../components/ShapeIcon";

export function storageKey(shape: ShapeKind): string {
  return `sumotion.level.${shape}`;
}

export function readStoredLevel(shape: ShapeKind): number {
  try {
    const stored = window.localStorage.getItem(storageKey(shape));
    const parsed = stored ? parseInt(stored, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    // localStorage can throw (private browsing, disabled storage, etc.) --
    // fall back to the default rather than crashing the homepage over it.
    return 1;
  }
}

/** Overwrites the stored level unconditionally -- unlike writeStoredLevel,
 * which only ever moves a level forward. Used only to restore a cloud save
 * on sign-in, or to seed a brand-new account's cloud doc from the player's
 * current local (Guest) progress. */
export function restoreStoredLevel(shape: ShapeKind, level: number): void {
  try {
    window.localStorage.setItem(storageKey(shape), String(Math.max(1, Math.floor(level))));
  } catch {
    // Best-effort persistence only.
  }
}

/** Persist the player's level for a shape, but only ever move it forward --
 * never overwrite a higher stored level with a lower one. */
export function writeStoredLevel(shape: ShapeKind, level: number): void {
  try {
    const current = readStoredLevel(shape);
    if (level > current) {
      window.localStorage.setItem(storageKey(shape), String(level));
    }
  } catch {
    // Best-effort persistence only.
  }
}

/** The player's current level for a shape (defaults to 1), persisted in
 * localStorage. Progression (unlocking level N+1 on completing level N)
 * isn't wired up yet -- this hook just reads/writes the stored value so
 * that piece can be added later without changing the homepage. */
export function useShapeLevel(shape: ShapeKind): number {
  const [level, setLevel] = useState<number>(() => readStoredLevel(shape));

  useEffect(() => {
    setLevel(readStoredLevel(shape));
  }, [shape]);

  return level;
}
