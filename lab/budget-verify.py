"""Run the V16.0 independent check, then verify all V16.2 strategy/size pairs."""
import json
import runpy
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parent
old = runpy.run_path(str(root / 'time-verify.py'))
draws, prices = old['draws'], old['prices']
focus, _, joint, _, _ = old['basefiles']
blocks = json.loads((root / 'budget-results.js').read_text(encoding='utf-8').split('=', 1)[1])
sizes = range(5, 51)
methods = 'DHRPQ'
assert len(blocks) == 13


def add(row, code, reds, blues):
    """Score a batch by red intersection count and blue match."""
    winner = draws[code][1]
    pay = prices[code]
    awards = [0] * 7
    extra = 0
    blue_delta = [0] * 16
    floor = 0
    for matches, blue in zip(reds, blues):
        low = pay[(0, 0, 0, 0, 5, 4, 2)[matches]]
        high = pay[(6, 6, 6, 5, 4, 3, 1)[matches]]
        floor += low
        blue_delta[blue - 1] += high - low
        if blue == winner:
            tier = (6, 6, 6, 5, 4, 3, 1)[matches]
        else:
            tier = (0, 0, 0, 0, 5, 4, 2)[matches]
            extra += matches == 3
        awards[tier] += 1
    if '2026014' <= code <= '2026075':
        row['bonus'] += extra
    gross = 0
    for level in range(1, 7):
        if awards[level]:
            gross += awards[level] * pay[level]
            row['prizes'][level - 1] += awards[level]
            row['periods'][level - 1] += 1
    stake = 2 * len(blues)
    assert floor + blue_delta[winner - 1] == gross
    row['blueGross'] += 16 * floor + sum(blue_delta)
    row['blueHit'] += 16 if floor else 16 - blue_delta.count(0)
    row['bluePaid'] += sum(x >= stake - floor for x in blue_delta)
    row['blueProfit'] += sum(x > stake - floor for x in blue_delta)
    row['gross'] += gross
    row['hit'] += gross > 0
    row['paid'] += gross >= 2 * len(blues)
    row['profit'] += gross > 2 * len(blues)
    row['five'] += max(reds[:len(blues)]) >= 5


def blank():
    return dict(gross=0, hit=0, paid=0, profit=0, five=0, bonus=0,
                periods=[0] * 6, prizes=[0] * 6, blueGross=0, blueHit=0, bluePaid=0, blueProfit=0)


prior = None
history = [draws[line[0]][1] for line in focus[:384]]
for index, block in enumerate(blocks):
    offset = 180 * index
    rows = {k + str(n): blank() for k in methods + 'FG' for n in sizes}
    rows.update(J3=blank(), T6=blank())
    picks = {str(n): 'D' if prior is None else max(
        methods, key=lambda k: prior[k + str(n)]['gross']) for n in sizes}
    assert picks == block['picks']
    assert block['n'] == 180
    assert block['start'] == focus[offset + 384][0]
    assert block['end'] == focus[offset + 563][0]
    for i in range(offset, offset + 180):
        j = i + 384
        code = focus[j][0]
        freq = Counter(history[-180:])
        hot = sorted(range(1, 17), key=lambda v: -freq[v])
        rotation = [(i + v) % 16 + 1 for v in range(16)]
        full = old['expand'](code, old['parse'](focus[j][1]))
        red, blue = draws[code]
        matches = [len(red & r) for r, _ in full]
        spread = [b for _, b in full]
        for n in sizes:
            add(rows['D' + str(n)], code, matches, spread[:n])
            for order, cover, split, reserve in [(hot, 'H', 'P', 'F'), (rotation, 'R', 'Q', 'G')]:
                seq = order + [order[0]] * 20 + [order[1]] * 14
                add(rows[cover + str(n)], code, matches, seq[:n])
                need = next(x for x in range(n + 1) if 5 * x > 2 * n)
                seq = [order[0]] * need + [order[1]] * need + order[2:]
                add(rows[split + str(n)], code, matches, seq[:n])
                distinct = min(12, 3 * n // 4)
                seq = order[:distinct]
                for _ in range(n - distinct):
                    seq.append(order[int(seq.count(order[0]) >= need)])
                add(rows[reserve + str(n)], code, matches, sorted(seq, key=order.index))
        arm = old['arms'].index(old['ledger'][i][3])
        f, u, jj, c, p = (file[j] for file in old['basefiles'])
        t6 = (f[1], f[2], f[3], f[5], u[1], jj[1], c[2], p[7])[arm]
        for name, ticket in [('J3', joint[j][1]), ('T6', t6)]:
            group = old['parse'](ticket)
            add(rows[name], code, [len(red & r) for r, _ in group], [b for _, b in group])
        history.append(blue)
    for n, key in picks.items():
        rows['W' + n] = rows[key + n]
    assert len(block['rows']) == len(rows) == 370
    for name, result in rows.items():
        assert block['rows'][name] == result, (index, name, result)
    prior = rows
print('PASS | 370 portfolios, 16 blue outcomes, 13 blocks, previous-block selection, periods and ticket counts')
