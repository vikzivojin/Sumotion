export type Point = [number, number];

export interface CellShape {
  id: number;
  points: Point[]; // polygon vertices, in order
  center: Point;
}

export interface ClueShape {
  direction: string;
  lineKey: string;
  /** Center of the clue cell -- same role as CellShape.center (text anchor,
   * highlight anchor). */
  position: Point;
  /** Polygon vertices for the clue cell, in the same shape/size family as
   * the grid's own cells so it tiles seamlessly instead of floating. */
  points: Point[];
  cellIds: number[];
  target: number;
}

export interface GridLayout {
  viewBox: { minX: number; minY: number; width: number; height: number };
  cells: CellShape[]; // indexed by cell id
  clues: ClueShape[];
}
