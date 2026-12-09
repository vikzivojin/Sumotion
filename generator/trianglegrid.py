"""Triangular grid shaped like a hexagon: unit equilateral triangles tiling
a hexagonal region of side `size`, in two orientations ("up"/"down").

Construction: start from the same cube-coordinate vertex lattice a hexagonal
cell-grid of radius `size` would use (see hexgrid.py) -- those points are
the *corners* where triangles meet. Every triple of mutually-adjacent
vertices forms one unit triangle; a hexagon of side n made this way has
exactly 6*n^2 unit triangles (verified for n=1..5).

Line families: for axis a in {x, y, z}, a triangle's line key is
min(vertex[a] for vertex in triangle) -- i.e. which "slab" between two
adjacent vertex-rows it occupies. Empirically verified (see dev notes) that
every edge-adjacent pair of triangles agrees on this key for exactly the two
axes NOT held constant across their shared edge, and disagrees (by exactly
1) on the axis that IS constant across the shared edge -- i.e. this keying
produces genuine straight lines of edge-connected triangles, the same
structural property hexgrid.py's lines_x/y/z have for hex cells.

Symmetry: the triangular lattice shares the hex vertex lattice's 12-element
dihedral symmetry group (6 rotations x 2 reflections), reused unchanged from
hexgrid.py.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from .hexgrid import NEIGHBOR_DIRS, symmetry_transforms as _vertex_symmetry_transforms

DEFAULT_NUM_VALUES = 3


@dataclass
class TriangleGrid:
    shape: str = field(default="triangle", init=False)
    size: int = 0                                      # hexagon side length, in triangle-edge units
    cells: list = field(default_factory=list)           # index -> [(x,y,z), (x,y,z), (x,y,z)] (the 3 corners)
    edges: list = field(default_factory=list)
    lines_x: dict = field(default_factory=dict)
    lines_y: dict = field(default_factory=dict)
    lines_z: dict = field(default_factory=dict)
    neighbors: list = field(default_factory=list)
    order: list = field(default_factory=list)
    position_keys: list = field(default_factory=list)   # cell id -> (v0, v1, v2) for symmetry matching
    symmetry_transforms: list = field(default_factory=list)

    @property
    def n_cells(self) -> int:
        return len(self.cells)

    def lines(self) -> dict:
        return {"x": self.lines_x, "y": self.lines_y, "z": self.lines_z}


def _build_vertex_lattice(size: int):
    verts = []
    index_of = {}
    for x in range(-size, size + 1):
        for y in range(-size, size + 1):
            z = -x - y
            if abs(z) <= size:
                index_of[(x, y, z)] = len(verts)
                verts.append((x, y, z))
    return verts, index_of


def build(size: int) -> TriangleGrid:
    """Build the triangular grid filling a hexagon of side `size`.

    size=1 -> 6 triangles. size=5 -> 150 triangles.
    """
    verts, index_of = _build_vertex_lattice(size)

    triangle_set = set()
    for p in verts:
        for i in range(6):
            d0, d1 = NEIGHBOR_DIRS[i], NEIGHBOR_DIRS[(i + 1) % 6]
            p1 = (p[0] + d0[0], p[1] + d0[1], p[2] + d0[2])
            p2 = (p[0] + d1[0], p[1] + d1[1], p[2] + d1[2])
            if p1 in index_of and p2 in index_of:
                triangle_set.add(tuple(sorted([p, p1, p2])))

    cells = sorted(triangle_set)
    n = len(cells)
    assert n == 6 * size * size, f"expected {6 * size * size} triangles, got {n}"

    # Adjacency: two triangles sharing exactly one edge (2 of 3 vertices).
    from collections import defaultdict
    edge_to_tris = defaultdict(list)
    for ti, tri in enumerate(cells):
        a, b, c = tri
        for e in (frozenset((a, b)), frozenset((a, c)), frozenset((b, c))):
            edge_to_tris[e].append(ti)

    neighbors = [[] for _ in cells]
    edges = []
    for tlist in edge_to_tris.values():
        if len(tlist) == 2:
            i, j = tlist
            neighbors[i].append(j)
            neighbors[j].append(i)
            edges.append((min(i, j), max(i, j)))
        elif len(tlist) > 2:
            raise AssertionError("an edge shared by more than 2 triangles -- lattice construction bug")

    lines_x, lines_y, lines_z = {}, {}, {}
    for ti, tri in enumerate(cells):
        lines_x.setdefault(min(v[0] for v in tri), []).append(ti)
        lines_y.setdefault(min(v[1] for v in tri), []).append(ti)
        lines_z.setdefault(min(v[2] for v in tri), []).append(ti)

    order = sorted(range(n), key=lambda i: cells[i][0])  # cells[i][0] is already the lexicographically-smallest vertex
    position_keys = [tuple(tri) for tri in cells]

    return TriangleGrid(
        size=size, cells=cells, edges=edges,
        lines_x=lines_x, lines_y=lines_y, lines_z=lines_z,
        neighbors=neighbors, order=order, position_keys=position_keys,
        symmetry_transforms=_vertex_symmetry_transforms(),
    )
