"""CP-SAT (OR-Tools) based structural checks: is this set of sum/adjacency
clues enough to pin down a *globally* unique solution, and how hard is it
to find by backtracking search alone (used only as a rough difficulty
metric for logging -- NOT as the "can a human solve this" check; see
propagation.py for that).
"""
from __future__ import annotations

from ortools.sat.python import cp_model


def _build_model(grid, sums: dict, num_values: int, givens: dict | None = None):
    model = cp_model.CpModel()
    n = grid.n_cells
    cell_vars = [model.NewIntVar(1, num_values, f"c{i}") for i in range(n)]

    for direction, lines in grid.lines().items():
        for key, cell_ids in lines.items():
            target = sums[direction][key]
            model.Add(sum(cell_vars[i] for i in cell_ids) == target)

    for i, j in grid.edges:
        model.Add(cell_vars[i] != cell_vars[j])

    if givens:
        for cell_id, value in givens.items():
            model.Add(cell_vars[int(cell_id)] == value)

    return model, cell_vars


def verify_unique(grid, sums: dict, num_values: int, givens: dict | None = None) -> bool:
    """True iff the structural constraints (+ optional givens) pin down
    exactly one solution."""
    model, cell_vars = _build_model(grid, sums, num_values, givens)
    solver = cp_model.CpSolver()
    solver.parameters.num_search_workers = 1
    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return False

    first_solution = [solver.Value(v) for v in cell_vars]

    diffs = []
    for i, v in enumerate(cell_vars):
        b = model.NewBoolVar(f"diff{i}")
        model.Add(v != first_solution[i]).OnlyEnforceIf(b)
        model.Add(v == first_solution[i]).OnlyEnforceIf(b.Not())
        diffs.append(b)
    model.AddBoolOr(diffs)

    solver2 = cp_model.CpSolver()
    solver2.parameters.num_search_workers = 1
    status2 = solver2.Solve(model)
    return status2 == cp_model.INFEASIBLE


def measure_difficulty(grid, sums: dict, num_values: int, givens: dict | None = None) -> dict:
    """Branch/conflict counts for a single-worker backtracking solve from
    the published givens -- a rough, reproducible proxy for how hard the
    puzzle is to find by search (bigger numbers ~ "more search needed")."""
    model, _ = _build_model(grid, sums, num_values, givens)
    solver = cp_model.CpSolver()
    solver.parameters.num_search_workers = 1
    solver.Solve(model)
    return {
        "branches": solver.NumBranches(),
        "conflicts": solver.NumConflicts(),
    }
