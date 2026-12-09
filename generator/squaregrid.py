"""Square grid: N x N cells, 4-directional (orthogonal) adjacency, and two
sum-line families (rows and columns).

Adjacency is deliberately orthogonal-only, NOT 8-directional/king-move:
any 2x2 block of cells is mutually "touching" under king-move adjacency,
which forms a 4-clique and would require at least 4 distinct values to
color properly -- incompatible with the requested 3-value palette. Pure
orthogonal adjacency is bipartite (no clique larger than 2), so 3 values
leaves plenty of room.
"""
from __future__ import annotations

from dataclasses import dataclass, field

DEFAULT_NUM_VALUES = 3


@dataclass
class SquareGrid:
    shape: str = field(default="square", init=False)
    size: int = 0                                       # N (N x N grid)
    cells: list = field(default_factory=list)            # index -> (row, col)
    edges: list = field(default_factory=list)
    lines_row: dict = field(default_factory=dict)        # row -> [cell ids]
    lines_col: dict = field(default_factory=dict)        # col -> [cell ids]
    neighbors: list = field(default_factory=list)
    order: list = field(default_factory=list)
    position_keys: list = field(default_factory=list)    # cell id -> ((row,col),)
    symmetry_transforms: list = field(default_factory=list)

    @property
    def n_cells(self) -> int:
        return len(self.cells)

    def lines(self) -> dict:
        return {"row": self.lines_row, "col": self.lines_col}


def build(size: int) -> SquareGrid:
    n = size
    cells = [(r, c) for r in range(n) for c in range(n)]
    index_of = {cell: i for i, cell in enumerate(cells)}

    neighbors = [[] for _ in cells]
    edges = []
    for i, (r, c) in enumerate(cells):
        for dr, dc in ((1, 0), (0, 1)):  # only need +directions to dedupe edges
            nxt = (r + dr, c + dc)
            j = index_of.get(nxt)
            if j is not None:
                edges.append((i, j))
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nxt = (r + dr, c + dc)
            j = index_of.get(nxt)
            if j is not None:
                neighbors[i].append(j)

    lines_row, lines_col = {}, {}
    for i, (r, c) in enumerate(cells):
        lines_row.setdefault(r, []).append(i)
        lines_col.setdefault(c, []).append(i)

    order = sorted(range(len(cells)), key=lambda i: cells[i])
    position_keys = [(cell,) for cell in cells]

    return SquareGrid(
        size=n, cells=cells, edges=edges,
        lines_row=lines_row, lines_col=lines_col,
        neighbors=neighbors, order=order, position_keys=position_keys,
        symmetry_transforms=symmetry_transforms(n),
    )


def symmetry_transforms(n: int):
    """The 8-element dihedral symmetry group of an n x n square."""
    m = n - 1
    return [
        lambda cell: cell,                                  # identity
        lambda cell: (cell[1], m - cell[0]),                 # rotate 90
        lambda cell: (m - cell[0], m - cell[1]),             # rotate 180
        lambda cell: (m - cell[1], cell[0]),                 # rotate 270
        lambda cell: (cell[0], m - cell[1]),                 # flip horizontal
        lambda cell: (m - cell[0], cell[1]),                 # flip vertical
        lambda cell: (cell[1], cell[0]),                     # transpose
        lambda cell: (m - cell[1], m - cell[0]),             # anti-transpose
    ]
