# Sumotion generator

Generates, verifies, and minimally-clues Sumotion puzzles across all three
shapes: **hexagon**, **square**, and **triangle**. A puzzle is a grid of
cells where each cell holds one of `num_values` values, such that

1. no two adjacent cells share the same value, and
2. every "line" in the grid (one or more families of lines, depending on
   shape) sums to a published clue.

## Game structure

Sumotion is level-based, not daily: the player picks a shape on the
homepage and plays through 4 increasing sizes ("levels") for that shape,
unlocking the next level by completing the current one.

| Shape    | Sizes (levels 1-4) | Values | Line families | Adjacency |
|----------|---------------------|--------|----------------|-----------|
| hexagon  | side 3, 4, 5, 6     | 1-4    | x, y, z (3)    | 6-neighbor |
| square   | N = 3, 4, 5, 6      | 1-3    | row, col (2)   | orthogonal (4-neighbor) |
| triangle | side 2, 3, 4, 5     | 1-3    | x, y, z (3)    | edge-sharing (≤3-neighbor) |

The triangle shape is still a hexagon in overall outline, just tiled with
small triangles instead of hexagonal cells (side `n` → `6n²` triangles).

**Why square adjacency is orthogonal-only, not 8-directional:** a 2x2 block
under king-move (8-directional) adjacency is a 4-clique -- every cell
touches every other -- which needs at least 4 distinct values to color
properly. That's incompatible with the requested 3-value palette (it would
make generation mathematically impossible, not just hard). Orthogonal-only
adjacency is bipartite and has no clique bigger than 2, so 3 values leaves
plenty of room. If 8-directional "true touching" adjacency is wanted later,
the value range would need to go up to at least 4 as well.

## The quality bar

A puzzle only ships if its published givens drive the *entire* grid to a
unique, fully-determined solution through pure constraint propagation --
not merely "a SAT solver confirms the solution is unique" (a much weaker
guarantee: a solver can resolve ambiguity by search/backtracking in a way
no human player actually can). See `generator/propagation.py` for the
from-scratch propagation solver that enforces this, and `generator/givens.py`
for the greedy minimal-givens search + redundancy trimming that finds the
smallest irreducible set of starting clues.

Note that the *sums alone* (zero givens) are not required to pin a unique
solution -- that held naturally for the original hexagon puzzle, but does
not hold for triangle grids in general (3 values + weaker, ≤3-neighbor
adjacency just isn't constraining enough on its own at larger sizes). The
givens search is responsible for establishing uniqueness *and*
propagation-solvability together; a CP-SAT check after it is a defensive
confirmation, not an upfront gate. See `generator/pipeline.py` for the full
reasoning.

## Usage

```bash
pip install -r requirements.txt

# Generate one puzzle (shape x size level)
python -m generator.cli --shape hexagon  --size 6 --out output/hex_level4.json
python -m generator.cli --shape square   --size 3 --out output/square_level1.json
python -m generator.cli --shape triangle --size 2 --out output/triangle_level1.json

# Generate a puzzle guaranteed not to be a rotation/reflection/relabeling
# of a previous one at the same shape+size
python -m generator.cli --shape hexagon --size 6 \
    --avoid output/hex_level4_old.json --out output/hex_level4.json

# Run the fast test suite (one smallest-size puzzle per shape)
pytest

# Run the full sweep across all 4 real level sizes for all 3 shapes (~40s)
pytest -m slow
```

## Output schema

See `generator/schema.py` for the authoritative definition. Shape:

```jsonc
{
  "schema_version": 1,
  "shape": "hexagon",        // "hexagon" | "square" | "triangle"
  "size": 6,                 // side length (hexagon/triangle) or N (square)
  "num_values": 4,
  // "cells" structure depends on shape:
  //   hexagon/square: one coordinate per cell, e.g. [-5, 1, 4] or [2, 0]
  //   triangle: the 3 vertex coordinates of that triangle
  "cells": [[x, y, z], ...],
  "edges": [[i, j], ...],                 // adjacency, i < j
  // "lines"/"sums" direction names depend on shape:
  //   hexagon/triangle: "x", "y", "z"      square: "row", "col"
  "lines": { "x": {"-5": [0, 1, ...]}, "y": {...}, "z": {...} },
  "sums":  { "x": {"-5": 12}, "y": {...}, "z": {...} },
  "solution": [v0, v1, ...],              // the full answer key
  "givens": {"4": 2, "17": 1, ...},       // cell id (string) -> value
  "meta": {
    "num_values": 4, "seed": 42, "num_givens": 10,
    "branches": 0, "conflicts": 0,          // backtracking search needed
                                             // from the givens (0 = pure
                                             // logic really does solve it)
    "generated_at": "2026-12-09T...", "generator_version": "0.1.0"
  }
}
```

Both the daily-generation job and the frontend should depend only on this
schema, never on generator internals. Always read line-family names from
the puzzle's own `lines`/`sums` dicts rather than assuming `x`/`y`/`z`.

## Package layout

- `generator/hexgrid.py`, `squaregrid.py`, `trianglegrid.py` -- one module
  per shape, each exposing the same interface (`cells`, `edges`,
  `neighbors`, `.lines()`, `order`, `position_keys`, `symmetry_transforms`).
  Adding a 4th shape means writing one of these and registering it in
  `pipeline.SHAPE_SPECS` -- nothing else needs to change.
- `generator/coloring.py` -- valid-coloring backtracking generator +
  rotation/reflection/relabeling equivalence checking, both shape-agnostic.
- `generator/cpsat_verify.py` -- OR-Tools uniqueness/difficulty checks.
- `generator/propagation.py` -- the from-scratch propagation-only solver
  that enforces the "no guessing" quality bar.
- `generator/givens.py` -- greedy minimal-givens search + redundancy
  trimming.
- `generator/schema.py` -- the stable JSON schema above.
- `generator/pipeline.py` -- wires all of the above together with retry
  logic for unattended (e.g. daily cron) runs.
- `generator/cli.py` -- command-line entry point.

## Roadmap

1. ~~Harden the generator for all three shapes (this).~~
2. Build the interactive frontend against the schema above -- one puzzle
   view that reads `shape`/`cells`/`lines`/`sums`/`givens` generically,
   plus the homepage shape-picker and per-shape level progression/unlock
   state.
3. Wire a scheduled job (e.g. GitHub Actions) to pre-generate each shape's
   4 levels (or regenerate on demand) and publish the result (Firestore).
4. Add engagement mechanics (streaks, the emotion/direction-per-shape
   layer, share-your-result) once the core level-progression loop is
   validated with real users.
