"""Command-line entry point.

    python -m generator.cli --shape hexagon --size 6 --out output/hex_level4.json
    python -m generator.cli --shape square --size 3 --out output/square_level1.json
    python -m generator.cli --shape triangle --size 2 --out output/triangle_level1.json
    python -m generator.cli --shape hexagon --size 6 --avoid output/hex_old.json --out output/hex_new.json
"""
from __future__ import annotations

import argparse
import json
import logging
import sys

from .pipeline import SHAPE_SPECS, generate_puzzle


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Generate a Sumotion puzzle.")
    parser.add_argument("--shape", required=True, choices=list(SHAPE_SPECS))
    parser.add_argument("--size", type=int, required=True,
                         help="hexagon/square: side length 3-6. triangle: side length 2-5.")
    parser.add_argument("--num-values", type=int, default=None,
                         help="defaults to the shape's standard value range if omitted")
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--max-retries", type=int, default=20)
    parser.add_argument("--avoid", nargs="*", default=[],
                         help="paths to previous puzzle JSON files this one must not duplicate")
    parser.add_argument("--out", required=True, help="path to write the puzzle JSON to")
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO if args.verbose else logging.WARNING)

    avoid_puzzles = []
    for path in args.avoid:
        with open(path) as f:
            avoid_puzzles.append(json.load(f)["solution"])

    puzzle = generate_puzzle(
        shape=args.shape, size=args.size, num_values=args.num_values,
        seed=args.seed, avoid_puzzles=avoid_puzzles, max_retries=args.max_retries,
    )

    with open(args.out, "w") as f:
        json.dump(puzzle, f, indent=2)

    print(
        f"wrote {args.out}: {len(puzzle['cells'])} cells, "
        f"{puzzle['meta']['num_givens']} givens, seed {puzzle['meta']['seed']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
