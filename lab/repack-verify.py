"""Independent red shadows, conflict graph, campaign thresholds and prize audit."""
from collections import Counter
from itertools import combinations, product
from pathlib import Path
import csv
import json
import math

root = Path(__file__).resolve().parent
def read(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf8'))

def table(name):
    with (root/(name+'.csv')).open(encoding='utf-8-sig') as stream:
        return list(csv.reader(stream))[1:]

def mask(rows):
    return sum(1 << i for i in rows)

def layout():
    base = []
    for i in range(50):
        if i < 20:
            sign, shift = 1, i
        elif i < 40:
            sign, shift = -1, i-20
        else:
            sign, shift = (1 if i % 4 < 2 else -1), 20+(i-40)//4*2+i%2
        red = {(shift+sign*j) % 31 for j in (0,1,3,8,12,18)}
        base.append((red, max(0, (i-18)//2)))
    live = base.copy()
    for i in (0,1,6,7,10,11):
        v = 18+i%2
        assert v in base[i][0]
        live[i] = (base[i][0]-{v}|{v+13}, 0)
    return base,live

def change(details):
    q = live.copy()
    for i,b,c in details['changes']:
        assert q[i-1][1] == b-1
        q[i-1] = (q[i-1][0], c-1)
    assert Counter(b for _,b in q) == Counter(b for _,b in live)
    for (r,b),(s,c) in combinations(q,2):
        assert len(r&s) <= (1 if b==c else 2)
    return q

def shadows():
    high, hits = set(), {}
    for i,(red,_) in enumerate(live):
        other = set(range(33))-red
        for n in range(3,7):
            inside = [mask(s) for s in combinations(red,n)]
            for s in combinations(other,6-n):
                out = mask(s)
                for part in inside:
                    draw = out | part
                    if n == 3:
                        hits[draw] = hits.get(draw,0) | (1 << i)
                    else:
                        high.add(draw)
    clean = math.comb(33,6)-len(high)
    counts = Counter(v for k,v in hits.items() if k not in high)
    counts[0] = clean-sum(counts.values())
    assert counts[0]>=0 and clean==search['clean']
    return clean,counts

def verify_search():
    # Enumerate compatible sets without splitting the recursion into two sides.
    edges = [mask(j for j,(s,_) in enumerate(live) if j>i and len(r&s)<=1)
             for i,(r,_) in enumerate(live)]
    bits = getattr(int,'bit_count',lambda n:bin(n).count('1'))
    def cliques(pool,need):
        if not need:
            yield 0
            return
        while bits(pool)>=need:
            first = pool & -pool
            pool ^= first
            for sub in cliques(pool & edges[first.bit_length()-1], need-1):
                yield sub | first
    full = (1 << 50)-1
    left = mask([*range(20),40,41,44,45,48,49])
    right = full ^ left
    tables = [Counter(),Counter()]
    singles = [sum(c for m,c in hits.items() if (m>>i)&1) for i in range(50)]
    for m,c in hits.items():
        tables[0][m & left] += c
        tables[1][m & right] += c
    sizes = [0,0,0]
    better = eligible = 0
    ties0 = search['ref']['paid'] - search['ref']['profit']
    best = safe = ties0
    for keep in cliques(full,20):
        side = 2 if keep&left and keep&right else int(bool(keep&right))
        sizes[side] += 1
        if side == 2:
            ties = sum(c for m,c in hits.items() if not m&keep)
        else:
            excluded = (right if side else left) ^ keep
            sub = excluded
            tally = tables[side]
            ties = tally[0]
            while sub:
                ties += tally.get(sub,0)
                sub = (sub-1)&excluded
        if ties >= ties0:
            continue
        better += 1
        best = min(best,ties)
        if sum(v for i,v in enumerate(singles) if not (keep>>i)&1) >= tail['baseline']['T']:
            eligible += 1
            safe = min(safe,ties)
    assert sizes == search['counts'] and better == tail['candidates']
    assert eligible == tail['both']['counts']['found']
    assert best == search['best'] == tail['worst']['winner']['ties']
    assert safe == tail['both']['winner']['ties']

def verify_tail(q,exact,dist):
    masks = [mask(i for i,(_,b) in enumerate(q) if b==j) for j in range(16)]
    ties = sum(c for m,c in hits.items() if not m&masks[0])
    worst = next_loss = 0
    for pair in masks[1:]:
        for m,c in hits.items():
            if not pair&m:
                worst += c
            elif pair&m != pair:
                next_loss += c
    assert (worst,next_loss) == (dist['losses']['90'],dist['losses']['85'])
    assert exact['paid'] == math.comb(33,6)+50*163*15+30*5265
    assert exact['profit'] == exact['paid']-ties
    assert exact['top4'] == 50*(16*163+5265)
    assert sum(c for v,t,c in dist['masses']) == total
    assert sum(v*5*c for v,t,c in dist['masses']) == 50*fixed

def order(code,n,salt,votes):
    x = int(code)^salt
    seq = list(range(1,n+1))
    for i in range(n-1,0,-1):
        x ^= (x<<13)&0xffffffff
        x ^= x>>17
        x ^= (x<<5)&0xffffffff
        j = x*(i+1)//2**32
        seq[i],seq[j] = seq[j],seq[i]
    return sorted(seq,key=lambda v:-votes[v])

def verify_history():
    events = {str(c):(set(r),b) for c,r,b,*_ in read('../research/v11/events')}
    prices = {str(c):[0,a,b,3000,200,10,5] for c,a,b in read('prices')}
    books = table('repack-history'),table('repack-tail')
    inputs = [table(name)[384:] for name in ('focus','../v13/results','history')]
    assert all(len(v)==2340 for v in (*inputs,*books))
    fixed_series = {key:[] for key in layouts}
    totals = {key:Counter() for key in layouts}
    for f,p,h,old,new in zip(*inputs,*books):
        code = f[0]
        assert p[0]==h[0]==old[0]==new[0]==code and old[1]==new[1]
        rv,bv = Counter(),Counter()
        for cells in (f[1],f[2],p[7],h[2],f[3]):
            nums = [int(cells[j:j+2]) for j in range(0,70,2)]
            rv.update(v for j,v in enumerate(nums) if j%7!=6)
            bv.update(nums[6::7])
        red,blue = order(code,33,0x312eee63,rv),order(code,16,0x51a09fb2,bv)
        win,b = events[code]
        reds = {i for i,v in enumerate(red) if v in win}
        k = blue.index(b)
        special = '2026014'<=code<='2026075'
        cells = old[2:]+new[2:]
        for idx,(key,q) in enumerate(layouts.items()):
            hits_red = [(len(r&reds),v) for r,v in q]
            grades = [((6,6,6,5,4,3,1) if v==k else (0,0,0,0,5,4,2))[z] for z,v in hits_red]
            gross = sum(prices[code][g] for g in grades)
            fu = 5*sum(z==3 and v!=k for z,v in hits_red) if special else 0
            five = int(any(z>=5 for z,v in hits_red))
            fx = sum(prices[code][g] for g in grades if g>2)+fu
            avg = sum((5,5,5,85 if special else 10,350,6000,0)[z] for z,v in hits_red)
            row = cells[idx*6:idx*6+6]
            assert row[0]=='L'+''.join(map(str,grades)) and list(map(int,row[1:]))==[gross,fu,five,fx,avg]
            fixed_series[key].append(fx)
            cost = 2*len(q)
            totals[key].update(regular=gross,fu=fu,five=five,hit=int(gross>0),paid=int(gross>=cost),
                               profit=int(gross>cost),fixedNet=fx-cost,net=gross+fu-cost,blueMeanNet=avg/16-cost)
    for key,a in totals.items():
        expected = rep['stats'][key] if key in rep['stats'] else tail[key]['stats']
        assert all(expected[k]==v for k,v in a.items())
    for k,j in [('live','base'),('repack','live'),('both','live'),('worst','live')]:
        delta = [x-y for x,y in zip(fixed_series[k],fixed_series[j])]
        blocks = [sum(delta[i:i+180]) for i in range(0,len(delta),180)]
        check = rep['comparisons'][k+'Vs'+j.title()] if k in rep['stats'] else tail[k]['vsLive']
        assert blocks==check['blocks']
        assert check['extreme']==sum(abs(sum(x*v for x,v in zip(blocks,s)))>=abs(sum(blocks))
                                     for s in product((-1,1),repeat=13))

def verify_promo():
    for item in rep['promotion']['cases'].values():
        a,b = item['a'],item['b']
        for field,key in [('pre','neededPre'),('after','neededAfter')]:
            def ev(extra):
                tax = 0
                if field=='after':
                    for k in [20]+[2]*15:
                        for j in range(50):
                            value = a+(k-1)*(5+extra) if j<k else b+k*(5+extra)
                            if value>10000:
                                tax += value/5
                return (fixed+a+15*b+1043640*extra-tax/50)/total-2
            assert ev(item[key]-1)<0<=ev(item[key])
            assert math.isclose(item['full'][field],ev(5),abs_tol=1e-10)

rep,tail = read('repack-results'),read('repack-tail')
search = rep['search']
base,live = layout()
total = math.comb(33,6)*16
fixed = 162*3000+7695*200+137475*10+1043640*5
layouts = dict(five=[(set(range(i*6,i*6+6)),i//2) for i in range(5)],base=base,live=live,
               repack=change(rep),both=change(tail['both']['winner']),worst=change(tail['worst']['winner']))
clean,hits = shadows()
verify_search()
for key,exact,dist in [('live',search['ref'],rep['riskLive']),('repack',search['result'],rep['riskNew']),
                        *((k,tail[k]['exact'],tail[k]['values']) for k in ('both','worst'))]:
    verify_tail(layouts[key],exact,dist)
verify_history()
verify_promo()
print('V16.12 独立复核通过 ·',sum(search['counts']),'组首蓝、两档亏损约束、六组逐注核奖与加奖缺口')
