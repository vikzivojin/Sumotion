"""Generate a valid value-assignment ("coloring") for a grid: every cell
gets one of `num_values` values, no two adjacent cells share a value.

Uses spatial-sweep-order backtracking: cells are visited in `grid.order`
(precomputed per shape so that, by the time any cell is reached, most of
its already-placed neighbors already constrain it), keeping backtracking
fast even in plain Python.

Shape-agnostic: works off `grid.order`, `grid.neighbors`, `grid.position_keys`
and `grid.symmetry_transforms`, which every grid module (hexgrid, trianglegrid,
squaregrid) populates in the same shape.
"""
from __future__ import annotations

import itertools
import random


def generate_valid_coloring(grid, num_values: int, seed: int) -> list:
    """Return a list `coloring` with coloring[i] in 1..num_values for every
    cell i, satisfying the no-equal-neighbors constraint. Raises RuntimeError
    if no valid coloring is found.
    """
    rng = random.Random(seed)
    n = grid.n_cells
    order = grid.order
    pos_in_order = {cell_id: pos for pos, cell_id in enumerate(order)}

    coloring = [0] * n
    values = list(range(1, num_values + 1))

    def backtrack(pos: int) -> bool:
        if pos == n:
            return True
        cell_id = order[pos]
        candidates = values[:]
        rng.shuffle(candidates)
        used_by_placed_neighbors = {
            coloring[nb] for nb in grid.neighbors[cell_id]
            if pos_in_order[nb] < pos
        }
        for v in candidates:
            if v in used_by_placed_neighbors:
                continue
            coloring[cell_id] = v
            if backtrack(pos + 1):
                return True
            coloring[cell_id] = 0
        return False

    if not backtrack(0):
        raise RuntimeError(
            f"no valid {num_values}-coloring found for seed {seed} "
            f"(grid of {n} cells) -- try a different seed or more values"
        )
    return coloring


def _build_position_lookup(grid) -> dict:
    return {pk: i for i, pk in enumerate(grid.position_keys)}


def is_equivalent_coloring(grid, coloring_a: list, coloring_b: list,
                            num_values: int) -> bool:
    """True if coloring_b is coloring_a under some combination of a grid
    symmetry (rotation/reflection) and a relabeling of the 1..num_values
    palette -- i.e. the "same puzzle" by any reasonable definition.
    """
    lookup = _build_position_lookup(grid)
    perms = list(itertools.permutations(range(1, num_values + 1)))

    for transform in grid.symmetry_transforms:
        transformed = [None] * grid.n_cells
        ok = True
        for i, pk in enumerate(grid.position_keys):
            mapped_pk = tuple(sorted(transform(v) for v in pk))
            j = lookup.get(mapped_pk)
            if j is None:
                ok = False
                break
            transformed[j] = coloring_a[i]
        if not ok:
            continue
        for perm in perms:
            relabel = {orig: perm[orig - 1] for orig in range(1, num_values + 1)}
            if all(relabel[transformed[i]] == coloring_b[i] for i in range(grid.n_cells)):
                return True
    return False


def is_equivalent_to_any(grid, candidate: list, previous_colorings: list,
                          num_values: int) -> bool:
    return any(
        is_equivalent_coloring(grid, candidate, prev, num_values)
        for prev in previous_colorings
    )
