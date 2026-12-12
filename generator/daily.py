"""Generates and maintains the daily-puzzle data file consumed by the
frontend's "Daily" section (frontend/src/data/generated/daily_puzzles.json).

Unlike the 200-level campaign (4 fixed puzzles per shape, repeated across
levels), the daily puzzle is exactly one puzzle per calendar date, with
the shape and size picked by day of the week:

    Monday:    2nd-largest square     (size 5)
    Tuesday:   3rd-largest triangle   (size 3)
    Wednesday: 2nd-largest hexagon    (size 5)
    Thursday:  largest square         (size 6)
    Friday:    2nd-largest triangle   (size 4)
    Saturday:  largest hexagon        (size 6)
    Sunday:    largest triangle       (size 5)

"Largest" etc. rank each shape's four standard sizes (see
pipeline.SHAPE_SPECS) smallest to largest -- e.g. square's four sizes are
3, 4, 5, 6, so "largest" = 6, "2nd-largest" = 5, "3rd-largest" = 4.

Every generated daily puzzle is checked (via `avoid_puzzles`) against every
campaign-level puzzle of the same shape+size, AND against every other
already-generated daily puzzle of that same shape+size (so the 3 Mondays
in a given run, say, don't repeat each other either) -- nobody should ever
load up a day's puzzle and recognize it from the regular campaign or from
a previous week.

This is meant to be re-run periodically (not just once) to keep the
schedule stocked with upcoming dates -- see the frontend's graceful
"today's puzzle isn't ready yet" fallback in lib/dailyLoader.ts for what
happens if it's ever let run dry.
"""
from __future__ import annotations

import argparse
import datetime
import json
import logging
from pathlib import Path

from .pipeline import SHAPE_SPECS, generate_puzzle
from . import schema

logger = logging.getLogger(__name__)

REPO_ROOT = Path(__file__).resolve().parent.parent
CAMPAIGN_DIR = REPO_ROOT / "frontend" / "src" / "data" / "generated"
DEFAULT_OUT = CAMPAIGN_DIR / "daily_puzzles.json"

# date.weekday(): Monday=0 .. Sunday=6. Size rank is 1-indexed from the
# largest of that shape's 4 standard sizes (see SHAPE_SPECS) -- 1 =
# largest, 2 = 2nd-largest, 3 = 3rd-largest, 4 = smallest.
WEEKDAY_SCHEDULE: dict[int, tuple[str, int]] = {
    0: ("square", 2),    # Monday: 2nd-largest square
    1: ("triangle", 3),  # Tuesday: 3rd-largest triangle
    2: ("hexagon", 2),   # Wednesday: 2nd-largest hexagon
    3: ("square", 1),    # Thursday: largest square
    4: ("triangle", 2),  # Friday: 2nd-largest triangle
    5: ("hexagon", 1),   # Saturday: largest hexagon
    6: ("triangle", 1),  # Sunday: largest triangle
}


def size_for_rank(shape: str, rank: int) -> int:
    """rank 1 = largest of this shape's 4 standard sizes, 4 = smallest."""
    _, _, sizes = SHAPE_SPECS[shape]
    sizes_desc = sorted(sizes, reverse=True)
    return sizes_desc[rank - 1]


def schedule_for_date(d: datetime.date) -> tuple[str, int]:
    """-> (shape, size) for this calendar date, per WEEKDAY_SCHEDULE."""
    shape, rank = WEEKDAY_SCHEDULE[d.weekday()]
    return shape, size_for_rank(shape, rank)


def _load_campaign_solutions_by_size(campaign_dir: Path) -> dict[tuple[str, int], list[list[int]]]:
    """-> {(shape, size): [solution, solution, ...]} across every campaign
    level of that shape+size, so new daily puzzles can avoid duplicating
    one of the existing 200-level campaign puzzles a player may already
    have solved."""
    pool: dict[tuple[str, int], list[list[int]]] = {}
    for shape in SHAPE_SPECS:
        path = campaign_dir / f"{shape}_levels.json"
        if not path.exists():
            continue
        with open(path) as f:
            levels = json.load(f)
        for level in levels:
            key = (shape, level["size"])
            pool.setdefault(key, []).append(level["solution"])
    return pool


def _strip_for_shipping(puzzle: dict) -> dict:
    """Drop generator-internal fields before shipping to the frontend --
    matches how the campaign level files are trimmed (see puzzleTypes.ts)."""
    shipped = dict(puzzle)
    shipped.pop("edges", None)
    shipped.pop("meta", None)
    return shipped


def generate_daily_puzzles(
    start: datetime.date,
    num_days: int,
    *,
    campaign_dir: Path = CAMPAIGN_DIR,
    existing: dict[str, dict] | None = None,
    max_retries: int = 40,
) -> dict[str, dict]:
    """Returns a dict of {"YYYY-MM-DD": shipped-puzzle-json} covering
    `num_days` consecutive dates starting at `start`. Dates already present
    in `existing` are kept as-is (not regenerated) so re-running this to
    extend the schedule doesn't reshuffle puzzles already played/seen."""
    result = dict(existing or {})
    avoid_pool = _load_campaign_solutions_by_size(campaign_dir)

    for i in range(num_days):
        d = start + datetime.timedelta(days=i)
        date_str = d.isoformat()
        if date_str in result:
            continue

        shape, size = schedule_for_date(d)
        key = (shape, size)
        avoid = list(avoid_pool.get(key, []))

        seed = d.toordinal() * 7 + size
        puzzle = generate_puzzle(
            shape=shape, size=size, seed=seed, avoid_puzzles=avoid, max_retries=max_retries
        )
        schema.validate_schema(puzzle)

        # So the next date needing this same (shape, size) -- e.g. next
        # week's same weekday -- also avoids this one.
        avoid_pool.setdefault(key, []).append(puzzle["solution"])

        shipped = _strip_for_shipping(puzzle)
        result[date_str] = shipped
        logger.info(
            "generated %s: %s size %s (%d cells, %d givens)",
            date_str, shape, size, len(puzzle["cells"]), puzzle["meta"]["num_givens"],
        )

    return result


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start", required=True, help="first date, YYYY-MM-DD")
    parser.add_argument("--days", type=int, required=True, help="how many consecutive dates to ensure")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--campaign-dir", type=Path, default=CAMPAIGN_DIR)
    args = parser.parse_args()

    start = datetime.date.fromisoformat(args.start)

    existing: dict[str, dict] = {}
    if args.out.exists():
        with open(args.out) as f:
            existing = json.load(f)

    result = generate_daily_puzzles(start, args.days, campaign_dir=args.campaign_dir, existing=existing)

    # Keep the output deterministically ordered by date for easy diffing.
    ordered = {k: result[k] for k in sorted(result.keys())}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "w") as f:
        json.dump(ordered, f)
    print(f"wrote {len(ordered)} daily puzzles ({args.out})")


if __name__ == "__main__":
    main()
