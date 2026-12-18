"""Independent red selection, prize and cost audit. Python standard library only."""
import json, csv, hashlib
from pathlib import Path
from itertools import combinations
from collections import Counter
p=Path(__file__).resolve().parent
def table(f):
    with (p/f).open(encoding="utf-8-sig") as file:
        a=list(csv.reader(file))[1:]
        assert len(a)==2724
        return a
def tickets(raw):
    assert len(raw)==70
    return [[int(raw[j:j+2]) for j in range(i,i+14,2)] for i in range(0,70,14)]
def pairs(t):
    return combinations(sorted(t[:6]),2)
def change(base,ref):
    support=Counter(pair for t in ref for pair in pairs(t))
    used=Counter(pair for t in base for pair in pairs(t))
    assert max(used.values())==1 and len(set(t[-1] for t in base))==5
    best=0
    choice=base
    for i,t in enumerate(base):
        for x in t[:6]:
            left=set(t[:6])-{x}
            for y in range(1,34):
                if y in t[:6]: continue
                edges=[tuple(sorted([y,z])) for z in left]
                if any(used[e] for e in edges): continue
                gain=sum(support[e] for e in edges)-sum(support[tuple(sorted([x,z]))] for z in left)
                if gain>best:
                    best=gain
                    choice=base[:i]+[sorted(left|{y})+[t[6]]]+base[i+1:]
    return choice
def grade(t,r,b):
    n=len(set(r)&set(t[:6]))
    if n==6:return 1 if b==t[6] else 2
    if n==5:return 3 if b==t[6] else 4
    if n==4:return 4 if b==t[6] else 5
    if b==t[6]:return 5 if n==3 else 6
    return 0
events=json.loads((p.parent/'research/v11/events.json').read_text())[-2724:]
stored=json.loads((p/'upgrade-results.js').read_text().split('=',1)[1])
assert hashlib.sha256((p/'upgrade.csv').read_bytes()).hexdigest()==stored['csv']
scores=[]
for orig,c1,c2,data,(code,r,b,_) in zip(table('focus.csv'),table('history.csv'),table('transfer.csv'),table('upgrade.csv'),events):
    assert orig[0]==c1[0]==c2[0]==data[0]==code
    q=tickets(orig[3])
    new=change(q,tickets(c1[2])+tickets(c2[1]))
    assert new==tickets(data[1])
    levels=[[grade(t,r,b) for t in portfolio] for portfolio in [q,new]]
    assert ['L'+''.join(map(str,v)) for v in levels]==data[2:]
    scores.append(levels)
periods={'all':scores,'early':scores[:1228],'late':scores[1228:],'last':scores[-180:],'prev':scores[-360:-180],
         'last60':scores[-60:],'prev60':scores[-120:-60],'development':scores[:-360],'test':scores[-360:]}
for key,rows in periods.items():
    summary=stored['summaries'][key]
    assert len(rows)==summary['n']
    assert sum(any(b) and not any(a) for a,b in rows)==summary['gained']
    assert sum(any(a) and not any(b) for a,b in rows)==summary['lost']
    for i,arm in enumerate(['baseline','candidate']):
        values=summary[arm]
        counts=Counter(level for row in rows for level in row[i])
        assert sum(any(row[i]) for row in rows)==values['hit']
        assert [counts[k] for k in range(1,7)]==values['prizes']
        assert not (counts[1] or counts[2])
        if key=='all':
            gross=sum(counts[k]*v for k,v in enumerate([0,0,0,3000,200,10,5]))
            print(arm,'winning draws',values['hit'],'gross',gross,'net',gross-10*len(rows))
            assert gross==[12305,12905][i]
print('PASS',len(scores),'aligned draws with 2 x 5 tickets,',len(periods),'intervals')
