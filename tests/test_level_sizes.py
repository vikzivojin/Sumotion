"""Full sweep across the four real level sizes per shape. Slower (~40s
total, dominated by triangle size 5 and hexagon size 6), so excluded from
the default test run -- run explicitly with `pytest -m slow`.
"""
import pytest

from generator import schema
from generator.pipeline import SHAPE_SPECS, generate_puzzle

LEVEL_CASES = [
    (shape, size)
    for shape, (_, _, sizes) in SHAPE_SPECS.items()
    for size in sizes
]


@pytest.mark.slow
@pytest.mark.parametrize("shape,size", LEVEL_CASES)
def test_every_real_level_generates_and_validates(shape, size):
    puzzle = generate_puzzle(shape=shape, size=size, seed=2000 + size, max_retries=40)
    schema.validate_schema(puzzle)
    assert puzzle["shape"] == shape
    assert puzzle["size"] == size
    assert 0 < puzzle["meta"]["num_givens"] < len(puzzle["cells"])
