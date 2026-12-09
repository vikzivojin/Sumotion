"""Smoke tests for the generation pipeline. Uses each shape's smallest size
so the full suite runs quickly; the four real level sizes per shape are
exercised separately in test_level_sizes.py (slower, run with -m slow or
directly, not part of the default fast suite).
"""
import pytest

from generator import schema
from generator.pipeline import generate_puzzle


def test_hexagon_generates_and_validates():
    puzzle = generate_puzzle(shape="hexagon", size=3, seed=1)
    schema.validate_schema(puzzle)
    assert puzzle["shape"] == "hexagon"
    assert puzzle["num_values"] == 4
    assert len(puzzle["cells"]) == 19  # 3*3*3 - 3*3 + 1, size=3 -> radius=2
    assert 0 < puzzle["meta"]["num_givens"] <= len(puzzle["cells"])


def test_square_generates_and_validates():
    puzzle = generate_puzzle(shape="square", size=3, seed=1)
    schema.validate_schema(puzzle)
    assert puzzle["shape"] == "square"
    assert puzzle["num_values"] == 3
    assert len(puzzle["cells"]) == 9
    assert set(puzzle["lines"].keys()) == {"row", "col"}


def test_triangle_generates_and_validates():
    puzzle = generate_puzzle(shape="triangle", size=2, seed=1)
    schema.validate_schema(puzzle)
    assert puzzle["shape"] == "triangle"
    assert puzzle["num_values"] == 3
    assert len(puzzle["cells"]) == 24  # 6 * 2^2
    assert set(puzzle["lines"].keys()) == {"x", "y", "z"}


def test_second_hexagon_puzzle_is_not_equivalent_to_first():
    first = generate_puzzle(shape="hexagon", size=3, seed=1)
    second = generate_puzzle(
        shape="hexagon", size=3, seed=2,
        avoid_puzzles=[first["solution"]],
    )
    schema.validate_schema(second)
    assert second["solution"] != first["solution"]


def test_unknown_shape_raises():
    with pytest.raises(ValueError):
        generate_puzzle(shape="rhombus", size=3)
