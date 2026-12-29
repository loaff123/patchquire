"""Enumerate feasible sections and set covers for the complete motif."""
from collections import defaultdict, Counter
from functools import lru_cache
import json
from math import prod
from pathlib import Path
import subprocess
from oracle import hull, twice_area, partitions

if not __debug__:
    raise RuntimeError('Assertions required')
root = Path(__file__).resolve().parents[1]
data = json.loads((root/'star.json').read_text())
patches = data['patches']
areas = list(map(twice_area, patches))
ids = frozenset(range(len(patches)))


@lru_cache(None)
def convex(group):
    border = hull(pt for i in group for pt in patches[i])
    return twice_area(border) == sum(areas[i] for i in group)


ways = Counter()
choices = defaultdict(list)


def extend(group):
    if group:
        ways[group] += 1
    if len(group) < data['cap']:
        for i in ids-group:
            if convex(group | {i}):
                extend(group | {i})


@lru_cache(None)
def merges(groups):
    if len(groups) == 1:
        return {frozenset()}
    possible = set()
    for a in groups:
        for b in groups:
            if min(a) < min(b) and convex(a | b):
                for tree in merges((groups - {a,b}) | {a | b}):
                    possible.add(tree | {a | b})
    return possible


extend(frozenset())
for g in ways:
    choices[min(g)].append(g)
report = json.loads(subprocess.check_output(['node','cli.mjs','star.json'], cwd=root))
assert report['input'] == data
minimum = (len(ids)+data['cap']-1)//data['cap']
covers = candidates = plans = trees = 0
crossings = Counter()
for cover in partitions(ids, choices, minimum):
    candidates += 1
    n = len(merges(cover))
    if n:
        covers += 1
        trees += n
        plans += n * prod(ways[g] for g in cover)
        for i, contact in enumerate(report['contacts']):
            if not any({contact['a'],contact['b']} <= g for g in cover):
                crossings[i] += 1
assert plans > 0 and report['minimum'] == minimum and report['count'] == str(plans)
for i, contact in enumerate(report['contacts']):
    kind = 'never' if crossings[i] == 0 else 'always' if crossings[i] == covers else 'sometimes'
    assert contact['status'] == kind
print(json.dumps(dict(feasibleSections=len(ways), minimum=minimum, candidates=candidates,
                      feasiblePartitions=covers, assemblyTrees=trees, plans=plans,
                      partitionsCrossingEachContact=[crossings[i] for i in range(len(report['contacts']))])))
