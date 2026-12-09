"""Stable JSON schema for a generated puzzle. Both the daily-generation job
and the frontend should only ever depend on this shape, not on any
generator internals.

Line-family names are shape-dependent: hexagon and triangle grids use
"x"/"y"/"z" (one per cube-coordinate axis); square grids use "row"/"col".
Both the frontend and any tooling should read family names from the
puzzle's own "lines"/"sums" dicts rather than assuming a fixed set.
"""
from __future__ import annotations

SCHEMA_VERSION = 1


def build_puzzle_json(grid, solution: list, sums: dict, givens: dict,
                       meta: dict) -> dict:
    lines = grid.lines()
    return {
        "schema_version": SCHEMA_VERSION,
        "shape": grid.shape,
        "size": grid.size,
        "num_values": meta["num_values"],
        "cells": [_jsonable(c) for c in grid.cells],
        "edges": [list(e) for e in grid.edges],
        "lines": {
            direction: {str(k): v for k, v in line_map.items()}
            for direction, line_map in lines.items()
        },
        "sums": {
            direction: {str(k): v for k, v in sums[direction].items()}
            for direction in lines
        },
        "solution": list(solution),
        "givens": {str(k): v for k, v in givens.items()},
        "meta": meta,
    }


def _jsonable(cell):
    """Recursively turn tuples into lists so cells serialize cleanly
    regardless of shape (hex/square cells are a single coordinate tuple;
    triangle cells are a tuple of 3 vertex-coordinate tuples)."""
    if isinstance(cell, tuple):
        return [_jsonable(c) for c in cell]
    return cell


def validate_schema(data: dict) -> None:
    """Raises AssertionError on any structural problem. Cheap sanity check,
    not a full schema validator -- run this before ever publishing a puzzle."""
    required_top = {
        "schema_version", "shape", "size", "num_values", "cells", "edges",
        "lines", "sums", "solution", "givens", "meta",
    }
    missing = required_top - data.keys()
    assert not missing, f"missing top-level keys: {missing}"

    n = len(data["cells"])
    assert len(data["solution"]) == n, "solution length must match cell count"
    assert all(1 <= v <= data["num_values"] for v in data["solution"]), \
        "every solution value must be in 1..num_values"

    for i, j in data["edges"]:
        assert data["solution"][i] != data["solution"][j], \
            f"adjacent cells {i},{j} share a value in the solution"

    assert set(data["lines"].keys()) == set(data["sums"].keys()), \
        "lines and sums must cover the same direction names"

    for direction, line_map in data["lines"].items():
        for key, cell_ids in line_map.items():
            total = sum(data["solution"][i] for i in cell_ids)
            assert total == data["sums"][direction][key], (
                f"line {direction}={key} sums to {total}, "
                f"clue says {data['sums'][direction][key]}"
            )

    for cell_id, value in data["givens"].items():
        assert data["solution"][int(cell_id)] == value, \
            f"given at cell {cell_id} contradicts the solution"
