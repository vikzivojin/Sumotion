"""Sumotion puzzle generator.

A shape-agnostic pipeline for generating, verifying, and minimally-clueing
sum/adjacency logic puzzles (the Sumotion mechanic): a grid of cells, each
assigned one of `num_values` values, such that:

  1. No two adjacent cells share the same value.
  2. For each "line" in each of the grid's line-families, the sum of the
     values along that line equals a published clue.

A puzzle is only shipped if it is solvable by pure logical deduction
(constraint propagation) from its published givens alone -- never only
"has a unique solution" as discovered by a backtracking SAT solver.
See `propagation.py` for that distinction.

Currently implemented shapes: hexagon (cube-coordinate hex grid).
Square and triangle grids are a deliberate extension point -- see
`grids/base.py` for the interface a new shape must satisfy.
"""

__version__ = "0.1.0"
