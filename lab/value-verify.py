"""Recompute roll-forward inputs, both layouts, scores and sensitivity to tie breaking."""
from collections import Counter
import csv
import hashlib
import json
import math
from pathlib import Path

root = Path(__file__).resolve().parent

def read(key):
    return json.loads((root / (key + '.json')).read_text(encoding='utf8'))

def table(key):
    with (root / (key + '.csv')).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[1:]

def unpack(s):
    v = [int(s[i:i+2]) for i in range(0, len(s), 2)]
    return [(set(v[i:i+6]), v[i+6]) for i in range(0, len(v), 7)]

def order(code, size, salt, votes):
    v = list(range(1, size+1))
    x = int(code) ^ salt
    for j in range(size-1, 0, -1):
        x ^= (x << 13) & 0xffffffff
        x ^= x >> 17
        x ^= (x << 5) & 0xffffffff
        k = x * (j+1) // 2**32
        v[k], v[j] = v[j], v[k]
    return sorted(v, key=lambda i: -votes[i])

def layouts(n, red, blue):
    if n == 5:
        old = [(set(red[i:i+6]), blue[i//12]) for i in range(0, 30, 6)]
        new = old[:]
        new[1] = (set(red[7:12]+red[:1]), blue[0])
    else:
        old = []
        used = [0, 0]
        for b, width in zip(blue, [20]+[2]*15):
            side = int(used[0] > used[1])
            for _ in range(width):
                s = used[side]
                used[side] += 1
                old.append(({red[(s + (1-2*side)*v) % 31] for v in (0,1,3,8,12,18)}, b))
        new = old[:]
        for j in (0, 1):
            for i in (j, 6+j, 10+j):
                nums, b = old[i]
                assert red[18+j] in nums
                new[i] = (nums - {red[18+j]} | {red[31+j]}, b)
    return old, new

def score(q, code):
    reds, blue = draws[code]
    levels = []
    five = bonus = 0
    for nums, b in q:
        r = len(nums & reds)
        five |= int(r >= 5)
        bonus += 5 * int(r == 3 and b != blue and '2026014' <= code <= '2026075')
        levels.append(((6,6,6,5,4,3,1) if b == blue else (0,0,0,0,5,4,2))[r])
    gross = sum(price[code][k] for k in levels)
    cash = gross + bonus
    return ['L'+''.join(map(str, levels)), five, gross, bonus, cash, cash/5 if cash > 10000 else 0]

def tied_second(q, code, red_votes, blue_votes):
    # Uniform independent permutations within vote-count buckets, with the draw fixed.
    reds, blue = draws[code]
    rc = Counter(red_votes[v] for v in range(1,34))
    win = Counter(red_votes[v] for v in reds)
    denominator = math.prod(math.comb(rc[k], v) for k, v in win.items())
    blue_ties = sum(blue_votes[v] == blue_votes[blue] for v in range(1,17))
    eligible = [b for s,b in q if Counter(red_votes[v] for v in s) == win]
    miss_blue = sum(1 - (blue_votes[b] == blue_votes[blue])/blue_ties for b in eligible)
    return miss_blue / denominator

def two_or_more(ps):
    zero, one, more = 1., 0., 0.
    for p in ps:
        more += one*p
        zero, one = zero*(1-p), one*(1-p)+zero*p
    return more

def close(x, y):
    assert math.isclose(float(x), y, rel_tol=1e-12, abs_tol=1e-7), (x, y)

def verify_inputs():
    pools = table('value-pools')
    inputs = table('value-conditions')
    assert len(pools) == 2726 and len(inputs) == 2340
    kinds, prev, errors = [], [], []
    active = False
    for i, (code, pool) in enumerate(pools[:2724]):
        last = int(pools[i-1][1]) if i else 0
        active = code >= '2026014' and last >= (300000000 if active else 1500000000)
        assert active == ('2026014' <= code <= '2026075')
        kind = 'fu' if active else 'low' if last < 100000000 else 'ordinary'
        b = price[code][2]
        if i >= 180:
            base = sum(prev[-180:])/180
            peers = [x for x, k in zip(prev[-180:], kinds[-180:]) if k == kind]
            forecast = (sum(peers)+30*base)/(len(peers)+30)
            if i >= 384:
                t = inputs[i-384]
                assert t[0] == code and t[5:8] == [*pools[i-1], kind]
                for j,n in enumerate((30,60,120,180,360)):
                    close(t[11+j], sum(prev[-n:])/n)
                close(t[16], forecast)
                residual = sorted(errors[-180:])
                close(t[17], max(0, forecast+residual[8]))
                close(t[18], forecast+residual[170])
                extra = active * 5 * math.comb(6,3)*math.comb(27,3)*15
                a = 5000000 if kind == 'low' else 10000000
                close(t[19], (26824226-a-extra)/15)
                close(t[22], (a+15*forecast+extra-26824226)/total)
                assert float(t[22]) < 0 and t[-5:-3] == ['资料缺失']*2
                assert int(t[-3]) == b
            errors.append(b-forecast)
        prev.append(b)
        kinds.append(kind)

assert hashlib.sha256((root/'value-forward.json').read_bytes()).hexdigest() == '3bec0095f6098fb90de8dd1baaa295bbdb78f378f2178a1c5ea146d3db842519'
draws = {str(c):(set(r),b) for c,r,b,*_ in read('../research/v11/events')}
price = {str(c):[0,a,b,3000,200,10,5] for c,a,b in read('prices')}
total = math.comb(33,6)*16
result = read('value-results')
verify_inputs()
ledger = table('value-log')
assert len(ledger) == 4680
tiers = [1,15,162,7695,137475,1043640]
for n in (5,50):
    for entry in result['search'][str(n)]['stats'].values():
        masses = entry['masses']
        assert sum(c for _,_,c in masses) == total
        assert sum(c for _,t,c in masses if t) == n*16
        assert sum(5*v*c for v,_,c in masses) == n*sum(p*w for p,w in zip([0,0,3000,200,10,5], tiers))
        assert sum(c for v,t,c in masses if t or v*5 > 2*n) == entry['profit']
        assert sum(c for v,t,c in masses if t or v*5 >= 2*n) == entry['paid']

market = {str(c):(sales,n1,n2) for c,sales,n1,n2 in read('joint-market')}
data = [table(key) for key in ('focus','../v13/results','history')]
assert all(len(rows) == 2724 for rows in data)
probs, large, daily, diluted = [], [], [], []
for i,(f,p,h) in enumerate(zip(*data)):
    if i < 384:
        continue
    code = f[0]
    assert code == p[0] == h[0]
    votes = [t for raw in (f[1],f[2],p[7],h[2],f[3]) for t in unpack(raw)]
    rv = Counter(v for s,_ in votes for v in s)
    bv = Counter(b for _,b in votes)
    red = order(code,33,0x312eee63,rv)
    blue = order(code,16,0x51a09fb2,bv)
    for j,n in enumerate((5,50)):
        row = ledger[2*(i-384)+j]
        assert row[:7] == [code,str((i-384)//180+1),str(n),'资料缺失','0','0','0']
        old,new = layouts(n,red,blue)
        for offset,q in ((13,old),(19,new)):
            values = score(q,code)
            assert values[0] == row[offset]
            for x,y in zip(row[offset+1:offset+6],values[1:]):
                close(x,y)
    probs.append(tied_second(new,code,rv,bv))
    daily.append(int(row[23]))
    if '2' in row[19]:
        winners = market[code][2]
        diluted.append(winners*price[code][2]//(winners+1))
        large.append(code)
        print('同分随机重排后二等条件概率',code,probs[-1])
assert large == ['2023103','2025064']
assert diluted == [278712, 205598]
cost = len(daily)*100
largest = sorted(daily)[-2:]
assert largest == [207154,281428]
assert sum(daily)-cost == 317032
assert sum(daily)-cost-sum(largest) == -171550
assert sum(daily)-cost-max(largest) == 35604
after = lambda v: v if v <= 10000 else v*0.8
close(sum(map(after,daily))-cost,219315.6)
close(sum(map(after,daily))-after(max(largest))-cost,-5826.8)
close(sum(daily)-sum(largest)+sum(after(v+10) for v in diluted)-cost,215914)
print('同分重排二等期数期望',sum(probs),'至少两次',two_or_more(probs))
print('独立均匀二等期数期望',2340*750/total,'至少两次',two_or_more([750/total]*2340))
print('V16.9 独立复算通过，含条件区间、12 份分布校验与 2340 期新旧票组逐注核奖')
