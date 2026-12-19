"""Check the upper bounds and reconstruct the historical portfolios independently."""
import csv
import json
from functools import lru_cache
from math import comb
from pathlib import Path

root = Path(__file__).resolve().parent
study = json.loads((root/'frontier-results.js').read_text(encoding='utf8').split('=', 1)[1])
events = json.loads((root/'../research/v11/events.json').read_text(encoding='utf8'))
prices = {str(c): [0, a, b, 3000, 200, 10, 5] for c, a, b in json.loads((root/'prices.json').read_text())}
R = comb(33, 6)
matches = [comb(6, x)*comb(27, 6-x) for x in range(7)]


def bound(n, need, least=0):
    # Distribute the remaining slots by recursion, including unused blue values.
    @lru_cache(None)
    def solve(colors, left):
        if colors == 0:
            return 0 if left == 0 else -16*R
        return max(per_color(k) + solve(colors-1, left-k)
                   for k in range(least, left-(colors-1)*least+1))

    @lru_cache(None)
    def per_color(k):
        if k >= need:
            return R
        deficit = need-k
        sure = n*sum(matches[5:]) + k*matches[4]
        partial = k*matches[3] + (n-k)*matches[4]*min(deficit, 2)
        return min(R, sure + partial//deficit)

    return solve(16, n)


def order(code, count, salt):
    x = int(code) ^ salt
    a = list(range(1, count+1))
    for i in reversed(range(1, count)):
        x ^= (x << 13) & 0xffffffff
        x ^= x >> 17
        x ^= (x << 5) & 0xffffffff
        j = x*(i+1)//(2**32)
        a[i], a[j] = a[j], a[i]
    return a


def tickets(groups):
    sides = [0, 0]
    out = []
    for blue, size in enumerate(groups):
        s = sides.index(min(sides))
        for _ in range(size):
            if sum(groups) == 5:
                red = range(6*len(out), 6*len(out)+6)
            else:
                red = [(sides[s]+(-1)**s*d) % 31 for d in (0, 1, 3, 8, 12, 18)]
            out.append((set(red), blue))
            sides[s] += 1
    for i, (red, blue) in enumerate(out):
        assert all(len(red & other) <= 1+(blue != b) for other, b in out[:i])
    return out


draws = []
for code, red, blue, *_ in events:
    if study['start'] <= code <= study['end']:
        mapping = order(code, 33, 0x312eee63)
        draws.append((code, {mapping.index(r) for r in red}, order(code, 16, 0x51a09fb2).index(blue)))
with (root/'time-ledger.csv').open(encoding='utf-8-sig', newline='') as f:
    assert [x[0] for x in draws] == [r[0] for r in list(csv.reader(f))[1:]]
assert len(draws) == study['draws'] == 2340


def replay(group):
    cost = 2*len(group)
    row = dict(hit=0, paid=0, profit=0, five=0, top4=0, top3=0, tiers=[0]*6,
               cost=cost*len(draws), gross=0)
    for code, red, blue in draws:
        levels = set()
        total = 0
        near = False
        for t, b in group:
            m = len(t & red)
            near |= m >= 5
            level = ((6, 6, 6, 5, 4, 3, 1) if b == blue else (0, 0, 0, 0, 5, 4, 2))[m]
            if level:
                levels.add(level)
                total += prices[code][level]
        for level in levels:
            row['tiers'][level-1] += 1
        row['hit'] += total > 0
        row['paid'] += total >= cost
        row['profit'] += total > cost
        row['five'] += near
        row['top4'] += min(levels, default=7) <= 4
        row['top3'] += min(levels, default=7) <= 3
        row['gross'] += total
    row['net'] = row['gross']-row['cost']
    return row


for item in study['rows']:
    n = item['n']
    threshold = (2*n+4)//5
    assert item['bound'] == bound(n, threshold)
    assert item['strictBound'] == bound(n, 2*n//5+1)
    for key, v in item['variants'].items():
        assert v['floorBound'] == bound(n, threshold, v['floor']//5)
        assert v['top4'] == n*(16*sum(matches[5:])+matches[4])
        assert v['top3'] == n*(16+matches[5])
        assert replay(tickets(v['counts'])) == v['history'], (n, key)
print('PASS | 46 budgets, conditional bounds, high-tier coverage, 2340 aligned draws')
