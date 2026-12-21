"""Recheck Q/L CSV using a separate draw archive and exhaustive 5! matchings."""
from pathlib import Path
from itertools import permutations
from statistics import pstdev
import json, csv, math

root = Path(__file__).resolve().parent
data = json.loads((root/'stable-results.js').read_text().split('=', 1)[1])
draws = {str(c):(set(r), b) for c,r,b,*_ in json.loads((root/'../research/v11/events.json').read_text())}
prizes = {str(c):[0,a,b,3000,200,10,5] for c,a,b in json.loads((root/'prices.json').read_text())}
keys = ('base','spread','stable','multiply','blend')
orders = list(permutations(range(5)))

def verify():
    stats = {k:[] for k in keys}
    past = {}
    with (root/'stable-history.csv').open(encoding='utf-8-sig') as f:
        table = list(csv.reader(f))[1:]
    assert [x[0] for x in table] == sorted(c for c in draws if '2008147' <= c <= '2026144')
    for code,*cols in table:
        r,b = draws[code]
        assert len(cols) == 25
        for j,k in enumerate(keys):
            raw,levels,gross,red,blue = cols[5*j:5*j+5]
            assert raw.startswith('Q') and len(raw) == 71
            v = [int(raw[p:p+2]) for p in range(1,71,2)]
            a = [set(v[p:p+6]) for p in range(0,35,7)]
            z = v[6::7]
            assert all(len(t)==6 and 1<=min(t)<=max(t)<=33 for t in a)
            assert len(set(z)) == 5 and 1<=min(z)<=max(z)<=16
            assert k=='base' or len(set.union(*a))==30
            hits = [(len(t&r),u==b) for t,u in zip(a,z)]
            grade = [([6,6,6,5,4,3,1] if y else [0,0,0,0,5,4,2])[x] for x,y in hits]
            assert levels=='L'+''.join(map(str,grade))
            assert int(gross)==sum(prizes[code][g] for g in grade)
            if k in past:
                old,blues = past[k]
                cost = [[6-len(t&u) for u in a] for t in old]
                best = min(sum(cost[i][p[i]] for i in range(5)) for p in orders)
                assert best == int(red) and len(set(z)-set(blues))==int(blue)
                if k=='stable':
                    assert max(cost[i][i] for i in range(5))<=1
                    assert sum(x!=y for x,y in zip(z,blues))<=1
            else:
                assert red==blue==''
            past[k] = a,z
            stats[k].append((int(gross),int(red or 0),int(blue or 0),any(x>=5 for x,_ in hits)))
    for k,records in stats.items():
        for section,rows in [('all',records),('recent',records[-360:])]:
            s = data[section][k]
            payouts,red,blue,five = zip(*rows)
            assert s['n']==len(rows) and sum(payouts)-10*len(rows)==s['net']
            assert [sum(v>=n for v in payouts) for n in (1,10,11)]==[s[x] for x in ('hit','paid','profit')]
            assert sum(five)==s['five']
            for name,vals in [('red',red),('blue',blue)]:
                assert math.isclose(s[name],sum(vals[1:])/(len(vals)-1),abs_tol=.000051)
            blocks = [sum(payouts[i:i+60])-600 for i in range(len(rows)%60,len(rows),60)]
            assert min(blocks)==s['worst'] and math.isclose(pstdev(blocks),s['sd'],abs_tol=.000051)
    print('PASS · 68,100 tickets and 13,615 comparisons checked by enumeration')

if __name__=='__main__':
    verify()
