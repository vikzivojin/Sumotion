export type Shape = "hexagon" | "square" | "triangle";

export interface PuzzleMeta {
  num_values: number;
  seed: number;
  num_givens: number;
  branches: number;
  conflicts: number;
  generated_at: string;
  generator_version: string;
}

/** The JSON schema produced by the Python generator (see
 * generator/schema.py). `cells` is shape-dependent: hexagon/square cells
 * are a single coordinate ([x,y,z] or [row,col]); triangle cells are the
 * 3 cube-coordinate vertices of that triangle. Line-family names are also
 * shape-dependent: "x"/"y"/"z" for hexagon/triangle, "row"/"col" for
 * square -- never assume a fixed set, read them from `lines`/`sums`. */
export interface PuzzleJSON {
  schema_version: number;
  shape: Shape;
  size: number;
  num_values: number;
  cells: number[][]; // hexagon/square: [coord]; triangle: handled via cellsTriangle below
  lines: Record<string, Record<string, number[]>>;
  sums: Record<string, Record<string, number>>;
  solution: number[];
  givens: Record<string, number>;
  /** Generator-internal fields. Present on raw generator output, but
   * stripped from the shipped per-level data (frontend/src/data/generated)
   * to cut payload size -- nothing in the frontend reads either one. */
  edges?: [number, number][];
  meta?: PuzzleMeta;
}

/** Same JSON, typed for the triangle shape where each cell is 3 vertices. */
export interface TrianglePuzzleJSON extends Omit<PuzzleJSON, "cells"> {
  cells: [number[], number[], number[]][];
}

export function isTrianglePuzzle(p: PuzzleJSON | TrianglePuzzleJSON): p is TrianglePuzzleJSON {
  return p.shape === "triangle";
}
