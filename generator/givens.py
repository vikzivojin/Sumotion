"""Greedy search for a minimal set of starting clues ("givens") that makes
the whole grid deducible by pure constraint propagation alone, followed by
a redundancy-trimming pass to make the set irreducible (no given can be
dropped without breaking full solvability).
"""
from __future__ import annotations

from . import propagation as prop


def find_minimal_givens(grid, sums: dict, solution: list, num_values: int,
                         max_iterations: int | None = None) -> dict:
    n = grid.n_cells
    givens: dict = {}
    max_iterations = max_iterations or n

    for _ in range(max_iterations):
        domains = prop.fresh_domains(n, num_values, givens)
        prop.propagate_to_fixpoint(domains, grid, sums)
        if prop.is_fully_solved(domains):
            break

        best_cell, best_score = None, -1
        unsolved = [i for i in range(n) if i not in givens and len(domains[i]) > 1]
        for cell_id in unsolved:
            trial_givens = dict(givens)
            trial_givens[cell_id] = solution[cell_id]
            trial_domains = prop.fresh_domains(n, num_values, trial_givens)
            prop.propagate_to_fixpoint(trial_domains, grid, sums)
            score = prop.solved_count(trial_domains)
            if score > best_score:
                best_score, best_cell = score, cell_id

        if best_cell is None:
            raise RuntimeError("greedy givens search stalled -- no candidate improved solve count")
        givens[best_cell] = solution[best_cell]
    else:
        domains = prop.fresh_domains(n, num_values, givens)
        prop.propagate_to_fixpoint(domains, grid, sums)
        if not prop.is_fully_solved(domains):
            raise RuntimeError("greedy givens search did not converge within max_iterations")

    return _trim_redundant(grid, sums, givens, num_values)


def _trim_redundant(grid, sums: dict, givens: dict, num_values: int) -> dict:
    n = grid.n_cells
    trimmed = dict(givens)
    for cell_id in list(trimmed.keys()):
        candidate = dict(trimmed)
        del candidate[cell_id]
        domains = prop.fresh_domains(n, num_values, candidate)
        prop.propagate_to_fixpoint(domains, grid, sums)
        if prop.is_fully_solved(domains):
            trimmed = candidate
    return trimmed


def confirm_pure_logic_solvable(grid, sums: dict, solution: list,
                                 givens: dict, num_values: int) -> bool:
    """Defensive re-check: propagation from `givens` alone, against the real
    sum clues, reaches the real solution with no contradictions."""
    n = grid.n_cells
    domains = prop.fresh_domains(n, num_values, givens)
    prop.propagate_to_fixpoint(domains, grid, sums)
    if not prop.is_fully_solved(domains):
        return False
    return all(next(iter(domains[i])) == solution[i] for i in range(n))
