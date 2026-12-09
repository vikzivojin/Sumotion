"""Constraint-propagation-only solver -- deliberately NOT a search/backtracking
solver. This is what decides whether a puzzle is genuinely solvable by pure
human logic from its givens, independent of whatever search heuristics a
SAT solver happens to use internally. A puzzle only ships if this solver
alone drives every cell to a singleton domain.

Two propagation rules are applied to a fixpoint:
  1. Sum-line arc consistency: for each line, a value v is prunable from a
     cell's domain if no combination of values from the *other* cells on
     that line (within their current domains) can sum to (target - v).
     Implemented as a forward/backward achievable-sum DP per line.
  2. Not-equal propagation: once a cell's domain is a singleton {v}, v is
     removed from every neighboring cell's domain.
"""
from __future__ import annotations


def fresh_domains(n_cells: int, num_values: int, givens: dict) -> list:
    full = frozenset(range(1, num_values + 1))
    domains = [set(full) for _ in range(n_cells)]
    for cell_id, value in givens.items():
        domains[int(cell_id)] = {value}
    return domains


def _achievable_sums(domain_sets: list) -> list:
    """domain_sets: list of sets. Returns, for each prefix length k (0..len),
    the set of sums achievable using exactly the first k domains."""
    achievable = [{0}]
    running = {0}
    for dom in domain_sets:
        nxt = set()
        for s in running:
            for v in dom:
                nxt.add(s + v)
        running = nxt
        achievable.append(running)
    return achievable


def propagate_sum_line(domains: list, line_cell_ids: list, target: int) -> bool:
    """Prune `domains` in place for the cells on this line. Returns True if
    anything changed."""
    changed = False
    cell_domains = [domains[i] for i in line_cell_ids]
    prefix = _achievable_sums(cell_domains)
    suffix = _achievable_sums(list(reversed(cell_domains)))
    m = len(line_cell_ids)

    for idx, cell_id in enumerate(line_cell_ids):
        pre_sums = prefix[idx]                # achievable sums of cells before idx
        post_sums = suffix[m - idx - 1]       # achievable sums of cells after idx
        keep = set()
        for v in domains[cell_id]:
            # is there a way to pick remaining values so the line sums to target?
            needed = target - v
            possible = False
            for ps in pre_sums:
                if (needed - ps) in post_sums:
                    possible = True
                    break
            if possible:
                keep.add(v)
        if keep != domains[cell_id]:
            domains[cell_id] = keep
            changed = True
    return changed


def propagate_notequal(domains: list, neighbors: list) -> bool:
    changed = False
    for i, dom in enumerate(domains):
        if len(dom) == 1:
            v = next(iter(dom))
            for nb in neighbors[i]:
                if v in domains[nb] and len(domains[nb]) > 1:
                    domains[nb] = domains[nb] - {v}
                    changed = True
                elif domains[nb] == {v} and nb != i:
                    # a neighbor is forced to the same value as a solved
                    # cell -- the puzzle (or candidate givens) is contradictory
                    domains[nb] = set()
                    changed = True
    return changed


def propagate_to_fixpoint(domains: list, grid, sums: dict) -> list:
    """Run both propagation rules to a fixpoint. Mutates and returns domains."""
    lines = grid.lines()
    while True:
        changed = False
        for direction, line_map in lines.items():
            for key, cell_ids in line_map.items():
                if propagate_sum_line(domains, cell_ids, sums[direction][key]):
                    changed = True
        if propagate_notequal(domains, grid.neighbors):
            changed = True
        if not changed:
            break
    return domains


def solved_count(domains: list) -> int:
    return sum(1 for d in domains if len(d) == 1)


def is_fully_solved(domains: list) -> bool:
    return all(len(d) == 1 for d in domains)


def is_contradictory(domains: list) -> bool:
    return any(len(d) == 0 for d in domains)
