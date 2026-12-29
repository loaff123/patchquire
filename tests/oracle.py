"""Independent exhaustive check for small tilings. Uses only the standard library."""

import json
import math
import random
import subprocess
from collections import Counter, defaultdict
from copy import deepcopy
from itertools import combinations
from pathlib import Path

SEED = 70313


def turn(a, b, c):
    return (b[0]-a[0]) * (c[1]-a[1]) - (b[1]-a[1]) * (c[0]-a[0])


def hull(points):
    def chain(seq):
        path = []
        for p in seq:
            while len(path) >= 2 and turn(path[-2], path[-1], p) <= 0:
                path.pop()
            path.append(p)
        return path[:-1]

    points = sorted(set(map(tuple, points)))
    return chain(points) + chain(reversed(points))


def edges(polygon):
    return zip(polygon, polygon[1:] + polygon[:1])


def twice_area(polygon):
    return abs(sum(turn((0, 0), a, b) for a, b in edges(polygon)))


def seam(first, second):
    for a, b in edges(first):
        for c, d in edges(second):
            if turn(a, b, c) == turn(a, b, d) == 0:
                lo, hi = max(min(a, b), min(c, d)), min(max(a, b), max(c, d))
                if lo < hi:
                    return [list(lo), list(hi)]
    return None


def partitions(remaining, choices, k):
    """Place the least unassigned patch to avoid permutations of the blocks."""
    if not remaining:
        if k == 0:
            yield frozenset()
    elif 1 <= k <= len(remaining):
        for block in choices[min(remaining)]:
            if block <= remaining:
                for rest in partitions(remaining - block, choices, k-1):
                    yield rest | {block}


def trees(groups, convex):
    """Merge forward in all possible sequences. Internal patch sets uniquely
    identify an unordered tree, so taking a set removes schedule duplicates.
    """
    if len(groups) == 1:
        yield frozenset()
    for a, b in combinations(groups, 2):
        whole = a | b
        if whole in convex:
            for rest in trees((groups - {a, b}) | {whole}, convex):
                yield rest | {whole}


class Oracle:
    def __init__(self, design):
        patches = design['patches']
        self.all = frozenset(range(len(patches)))
        self.convex = {}
        areas = list(map(twice_area, patches))
        # Our generators tile by construction. On a disjoint tiling a subset
        # is convex iff it fills its hull. This needs no candidate cut lines.
        for size in range(1, len(patches)+1):
            for indices in combinations(self.all, size):
                shape = hull(p for i in indices for p in patches[i])
                if twice_area(shape) == sum(areas[i] for i in indices):
                    self.convex[frozenset(indices)] = shape
        assert twice_area(self.convex[self.all]) == 2 * design['width'] * design['height']
        self.orders = defaultdict(set)

        def extend(group, order):
            if group:
                self.orders[group].add(order)
            if len(group) < design['cap']:
                for i in self.all - group:
                    if group | {i} in self.convex:
                        extend(group | {i}, order + (i,))

        extend(frozenset(), ())
        choices = defaultdict(list)
        for block in self.orders:
            choices[min(block)].append(block)
        self.optima = {}
        self.count = 0
        self.minimum = None
        for k in range(1, len(patches)+1):
            for groups in partitions(self.all, choices, k):
                assemblies = set(trees(groups, self.convex))
                if assemblies:
                    self.optima[groups] = assemblies
                    self.count += len(assemblies) * math.prod(len(self.orders[g]) for g in groups)
            if self.count:
                self.minimum = k
                break

        self.contacts = {}
        for i, j in combinations(range(len(patches)), 2):
            line = seam(self.convex[frozenset([i])], self.convex[frozenset([j])])
            if line:
                crosses = {not any({i, j} <= g for g in groups) for groups in self.optima}
                status = ('blocked' if not crosses else 'sometimes' if len(crosses) == 2
                          else 'always' if True in crosses else 'never')
                self.contacts[i, j] = (line, status)

    def check(self, report):
        assert report['minimum'] == self.minimum, self.minimum
        assert report['count'] == str(self.count), self.count
        actual = {(c['a'], c['b']): (sorted(c['line']), c['status']) for c in report['contacts']}
        assert len(actual) == len(report['contacts']) and actual == self.contacts, self.contacts
        if not self.count:
            assert report['sections'] == report['joins'] == [] and report['greedy'] is None
            stuck = frozenset(report['blocked'])
            assert len(report['blocked']) == len(stuck) > 1 and stuck in self.convex
            assert not any(g < stuck and stuck - g in self.convex for g in self.convex)
            # Reconstruct an ancestor chain from the certificate to the full
            # rectangle. Each sibling must itself be convex.
            ancestors = {stuck}
            for parent in sorted(self.convex, key=len):
                if any(g < parent and parent - g in self.convex for g in ancestors):
                    ancestors.add(parent)
            assert self.all in ancestors
            return

        assert report['blocked'] == [] and len(report['sections']) == self.minimum
        active = {}
        for i, section in enumerate(report['sections']):
            order = tuple(section['order'])
            group = frozenset(order)
            assert order in self.orders[group]
            assert len(section['seams']) == len(order)-1
            for j, line in enumerate(section['seams'], start=1):
                assert sorted(line) == seam(self.convex[frozenset(order[:j])],
                                            self.convex[frozenset([order[j]])])
            active[i] = group
        groups = frozenset(active.values())
        assert groups in self.optima
        internal = set()
        for i, join in enumerate(report['joins'], start=self.minimum):
            left, right = active.pop(join['left']), active.pop(join['right'])
            assert sorted(join['line']) == seam(self.convex[left], self.convex[right])
            internal.add(left | right)
            active[i] = left | right
        assert list(active.values()) == [self.all] and frozenset(internal) in self.optima[groups]


def box(x, y, u, v):
    return [(x, y), (u, y), (u, v), (x, v)]


def cases():
    rng = random.Random(SEED)

    def design(w, h, patches, cap):
        rng.shuffle(patches)
        for p in patches:
            i = rng.randrange(len(p))
            p[:] = p[i:] + p[:i]
            if rng.randrange(2):
                p.reverse()
        return dict(width=w, height=h, patches=patches, cap=cap)

    square = [box(x, y, x+1, y+1) for x in range(2) for y in range(2)]
    yield design(2, 2, square, 2)
    for cap in (1, 64):
        yield design(7, 1, [box(x, 0, x+1, 1) for x in range(7)], cap)
    yield design(10000, 10000, [box(0, 0, 10000, 10000)], 1)

    for t in range(360):
        w, h = (64 * rng.randint(8, 156) for _ in range(2))
        n = rng.randint(3, 7)
        if t % 6 == 0:
            # Five interlocking rectangles, optionally embedded in a larger block.
            u, v = w - rng.choice([0, 64]), h - rng.choice([0, 64])
            x, X = sorted(rng.sample(range(1, u), 2))
            y, Y = sorted(rng.sample(range(1, v), 2))
            patches = [box(0, 0, X, y), box(X, 0, u, Y), box(x, Y, u, v),
                       box(0, y, x, v), box(x, y, X, Y)]
            if u < w:
                patches.append(box(u, 0, w, v))
            if v < h:
                patches.append(box(0, v, w, h))
        elif t % 6 == 1:
            # Radial triangles with aligned or offset centres.
            p = rng.choice([(w//2, h//2), (w//4, h//4), (w//3, h//5)])
            rim = box(0, 0, w, h)
            rim[1:1] = [(x, 0) for x in sorted(rng.sample(range(1, w), max(0, n-4)))]
            patches = [[p, a, b] for a, b in edges(rim)]
        else:
            # Up to six successive bisections keep midpoint coordinates integral.
            patches = [box(0, 0, w, h)]
            while len(patches) < n:
                poly = patches.pop(rng.randrange(len(patches)))
                if t % 6 in (2, 3):
                    (x, y), (u, v) = poly[0], poly[2]
                    if rng.randrange(2):
                        m = (x+u)//2
                        patches.extend([box(x, y, m, v), box(m, y, u, v)])
                    else:
                        m = (y+v)//2
                        patches.extend([box(x, y, u, m), box(x, m, u, v)])
                else:
                    rim = []
                    for a, b in edges(poly):
                        rim.extend([a, ((a[0]+b[0])//2, (a[1]+b[1])//2)])
                    # On the doubled boundary, skip endpoint pairs on one edge.
                    i, j = rng.choice([(i, j) for i, j in combinations(range(len(rim)), 2)
                                       if min(j-i, len(rim)-j+i) >= (3 if i % 2 == 0 else 2)])
                    patches.extend([hull(rim[i:j+1]), hull(rim[j:] + rim[:i+1])])
        yield design(w, h, patches, rng.choice([1, 2, 3, 4, len(patches), 64]))


def negative_controls(oracle, report):
    changes = [
        ('minimum', 3), ('count', '9'), ('contacts', 0, 'status', 'never'),
        ('contacts', 0, 'line', [[0, 0], [0, 0]]), ('joins', 0, 'line', []),
        ('sections', 0, 'order', [0, 0]), ('sections', 0, 'seams', []),
    ]
    for *path, key, value in changes:
        bad = deepcopy(report)
        node = bad
        for k in path:
            node = node[k]
        node[key] = value
        try:
            oracle.check(bad)
        except AssertionError:
            continue
        raise AssertionError(f'accepted corrupted field {path + [key]}')
    return len(changes)


def main():
    if not __debug__:
        raise RuntimeError('Run without -O to enable assertions')
    inputs = list(cases())
    result = subprocess.run(['node', 'cli.mjs', '--batch'], cwd=Path(__file__).resolve().parents[1],
                            input=json.dumps(inputs), text=True, stdout=subprocess.PIPE, check=True)
    reports = json.loads(result.stdout)
    statuses = Counter()
    blocked = 0
    for i, (design, report) in enumerate(zip(inputs, reports, strict=True)):
        oracle = Oracle(design)
        try:
            oracle.check(report)
            if i == 0:
                assert oracle.count == 8
                rejected = negative_controls(oracle, report)
            if i in (1, 2):
                assert oracle.count == (132 if i == 1 else 64)
        except Exception as exc:
            raise AssertionError(f'case {i}: {json.dumps(design)}\nreport: {report}') from exc
        statuses.update(status for _, status in oracle.contacts.values())
        blocked += not oracle.count
    assert set(statuses) == {'always', 'sometimes', 'never', 'blocked'}
    print(json.dumps(dict(seed=SEED, cases=len(inputs), blocked=blocked, contacts=statuses,
                          corruptionsRejected=rejected), sort_keys=True))


if __name__ == '__main__':
    main()
