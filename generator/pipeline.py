"""Orchestrates the full generate -> verify -> minimally-clue pipeline, with
retry logic so a single unlucky seed doesn't kill an unattended (e.g. daily
cron) run.

Shape-agnostic: the hex/square/triangle differences all live in their own
grid module (hexgrid.py, squaregrid.py, trianglegrid.py), each exposing the
same interface (cells, edges, neighbors, lines(), order, position_keys,
symmetry_transforms). This file just wires that interface up to the
coloring/verification/givens/schema steps, none of which know or care which
shape they're looking at.
"""
from __future__ import annotations

import datetime
import logging

from . import __version__ as GENERATOR_VERSION
from . import coloring, cpsat_verify, givens as givens_mod, schema
from . import hexgrid, squaregrid, trianglegrid

logger = logging.getLogger(__name__)

# shape name -> (builder(size) -> grid, default num_values, allowed sizes)
SHAPE_SPECS = {
    "hexagon":  (hexgrid.build,     hexgrid.DEFAULT_NUM_VALUES,     (3, 4, 5, 6)),
    "square":   (squaregrid.build,  squaregrid.DEFAULT_NUM_VALUES,  (3, 4, 5, 6)),
    "triangle": (trianglegrid.build, trianglegrid.DEFAULT_NUM_VALUES, (2, 3, 4, 5)),
}


def _compute_sums(grid, values: list) -> dict:
    def line_sums(line_map):
        return {key: sum(values[i] for i in cell_ids) for key, cell_ids in line_map.items()}
    return {direction: line_sums(line_map) for direction, line_map in grid.lines().items()}


def generate_puzzle(shape: str, size: int, num_values: int | None = None,
                     seed: int | None = None, avoid_puzzles: list | None = None,
                     max_retries: int = 20) -> dict:
    """Generate one fully-verified, minimally-clued Sumotion puzzle.

    shape: "hexagon", "square", or "triangle".
    size: the shape's natural size unit -- hexagon/square side length
        (3-6), triangle side length (2-5). See SHAPE_SPECS for the sizes
        each shape is designed for; other sizes may work but aren't the
        four levels Sumotion ships.
    num_values: defaults to the shape's standard value range (hexagon: 4,
        square/triangle: 3) if not given.
    avoid_puzzles: optional list of prior `solution` arrays (same shape and
        size) the new puzzle must not be a rotation/reflection/relabeling of.

    Raises RuntimeError if max_retries attempts all fail -- an unattended
    caller (the daily job) should treat that as "alert a human", not retry
    forever.
    """
    if shape not in SHAPE_SPECS:
        raise ValueError(f"unknown shape {shape!r} -- implemented: {list(SHAPE_SPECS)}")

    builder, default_num_values, allowed_sizes = SHAPE_SPECS[shape]
    if size not in allowed_sizes:
        logger.warning("size %s is not one of the four standard %s sizes %s", size, shape, allowed_sizes)
    num_values = num_values if num_values is not None else default_num_values

    grid = builder(size)
    base_seed = seed if seed is not None else int(datetime.datetime.now().timestamp())
    avoid_puzzles = avoid_puzzles or []

    last_error = None
    for attempt in range(max_retries):
        trial_seed = base_seed + attempt
        try:
            solution = coloring.generate_valid_coloring(grid, num_values, trial_seed)

            if avoid_puzzles and coloring.is_equivalent_to_any(
                grid, solution, avoid_puzzles, num_values
            ):
                logger.info("seed %s produced a rotation/reflection of a prior puzzle, retrying", trial_seed)
                continue

            sums = _compute_sums(grid, solution)

            # Note: we deliberately do NOT require the sums alone (zero
            # givens) to pin a globally unique solution before proceeding.
            # That held naturally for the original 91-cell hexagon puzzle,
            # but doesn't hold in general -- e.g. triangle grids, with only
            # 3 values and bipartite (weaker, max-3-neighbor) adjacency,
            # routinely have many structurally-valid solutions from sums
            # alone. The
            # givens search below is responsible for BOTH pinning a unique
            # solution and making it propagation-solvable; the CP-SAT check
            # after it is a defensive confirmation, not a gate on sums alone.
            puzzle_givens = givens_mod.find_minimal_givens(grid, sums, solution, num_values)

            if not givens_mod.confirm_pure_logic_solvable(
                grid, sums, solution, puzzle_givens, num_values
            ):
                logger.warning("seed %s: givens search produced a set that failed re-verification, retrying", trial_seed)
                continue

            if not cpsat_verify.verify_unique(grid, sums, num_values, givens=puzzle_givens):
                # should be unreachable given propagation already reached a
                # full solve above, but guarded rather than assumed.
                logger.warning("seed %s: givens + sums are not globally unique despite full propagation, retrying", trial_seed)
                continue

            difficulty = cpsat_verify.measure_difficulty(grid, sums, num_values, givens=puzzle_givens)

            meta = {
                "num_values": num_values,
                "seed": trial_seed,
                "num_givens": len(puzzle_givens),
                "branches": difficulty["branches"],
                "conflicts": difficulty["conflicts"],
                "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "generator_version": GENERATOR_VERSION,
            }
            puzzle = schema.build_puzzle_json(grid, solution, sums, puzzle_givens, meta)
            schema.validate_schema(puzzle)
            return puzzle

        except RuntimeError as exc:
            last_error = exc
            logger.warning("seed %s failed: %s, retrying", trial_seed, exc)
            continue

    raise RuntimeError(
        f"failed to generate a valid {shape} puzzle (size={size}, "
        f"num_values={num_values}) after {max_retries} attempts; "
        f"last error: {last_error}"
    )
