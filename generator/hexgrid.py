"""Hexagonal grid: cube-coordinate cells, 6-neighbor adjacency, and the
three sum-line families (one per cube axis), plus the 12-element dihedral
symmetry group used to confirm a new puzzle isn't a rotation/reflection
of a previous one.

Edge length n (n=1 is a single cell) <-> radius = n - 1 <-> cell count
3*n*n - 3*n + 1.
"""
from __future__ import annotations

from dataclasses import dataclass, field

# The 6 unit steps between adjacent cells in cube coordinates.
NEIGHBOR_DIRS = [
    (1, -1, 0), (1, 0, -1), (0, 1, -1),
    (-1, 1, 0), (-1, 0, 1), (0, -1, 1),
]

DEFAULT_NUM_VALUES = 4


@dataclass
class HexGrid:
    shape: str = field(default="hexagon", init=False)
    size: int = 0                                     # side length (user-facing)
    radius: int = 0                                    # internal cube-coord radius = size - 1
    cells: list = field(default_factory=list)          # index -> (x, y, z)
    edges: list = field(default_factory=list)          # list of (i, j), i < j
    lines_x: dict = field(default_factory=dict)        # x-value -> [cell ids]
    lines_y: dict = field(default_factory=dict)
    lines_z: dict = field(default_factory=dict)
    neighbors: list = field(default_factory=list)      # cell id -> [neighbor ids]
    order: list = field(default_factory=list)          # backtracking sweep order
    position_keys: list = field(default_factory=list)  # cell id -> (vertex,) for symmetry matching
    symmetry_transforms: list = field(default_factory=list)

    @property
    def n_cells(self) -> int:
        return len(self.cells)

    def lines(self) -> dict:
        """All three line families keyed by direction name."""
        return {"x": self.lines_x, "y": self.lines_y, "z": self.lines_z}


def build(size: int) -> HexGrid:
    """Build a hexagonal grid of the given side length.

    size=6 -> 91 cells (the original Sumotion puzzle). size=5 -> 61 cells.
    """
    radius = size - 1
    cells = []
    index_of = {}
    for x in range(-radius, radius + 1):
        for y in range(-radius, radius + 1):
            z = -x - y
            if abs(z) <= radius:
                index_of[(x, y, z)] = len(cells)
                cells.append((x, y, z))

    edges = []
    neighbors = [[] for _ in cells]
    for i, (x, y, z) in enumerate(cells):
        for dx, dy, dz in NEIGHBOR_DIRS:
            nxt = (x + dx, y + dy, z + dz)
            j = index_of.get(nxt)
            if j is not None:
                neighbors[i].append(j)
                if i < j:
                    edges.append((i, j))

    lines_x, lines_y, lines_z = {}, {}, {}
    for i, (x, y, z) in enumerate(cells):
        lines_x.setdefault(x, []).append(i)
        lines_y.setdefault(y, []).append(i)
        lines_z.setdefault(z, []).append(i)

    order = sorted(range(len(cells)), key=lambda i: (cells[i][0], cells[i][1]))
    position_keys = [(c,) for c in cells]

    return HexGrid(
        size=size, radius=radius, cells=cells, edges=edges,
        lines_x=lines_x, lines_y=lines_y, lines_z=lines_z,
        neighbors=neighbors, order=order, position_keys=position_keys,
        symmetry_transforms=symmetry_transforms(),
    )


# Backwards-compatible alias used by trianglegrid.py, which builds its
# vertex lattice the same way a hex grid builds its cells.
def build_hex_grid(radius: int) -> HexGrid:
    return build(size=radius + 1)


# ---------------------------------------------------------------------------
# Dihedral symmetry group (6 rotations x 2 reflections = 12 elements), used
# to confirm two colorings are not the same puzzle in disguise. Operates on
# a single cube-coordinate vertex; reused as-is by trianglegrid.py since the
# triangular grid lives on the same cube-coordinate vertex lattice.
# ---------------------------------------------------------------------------

def _rot60(cell):
    x, y, z = cell
    return (-z, -x, -y)


def _reflect(cell):
    x, y, z = cell
    return (x, z, y)


def symmetry_transforms():
    """Return the 12 symmetry functions, each mapping a cube coord to one."""
    transforms = []

    def make_rot(k):
        def f(cell):
            for _ in range(k):
                cell = _rot60(cell)
            return cell
        return f

    for k in range(6):
        transforms.append(make_rot(k))
    for k in range(6):
        rot = make_rot(k)
        transforms.append(lambda cell, rot=rot: rot(_reflect(cell)))
    return transforms
