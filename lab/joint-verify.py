"""Independently reconcile J3 across all intervals, including disjoint hit pairs and prize money."""
import json, csv, math, hashlib
from pathlib import Path
from collections import Counter
p=Path(__file__).resolve().parent
events=json.loads((p.parent/'research/v11/events.json').read_text())[-2724:]
published=json.loads((p/'joint-results.js').read_text().split('=',1)[1])
assert hashlib.sha256((p/'joint.csv').read_bytes()).hexdigest()==published['csv']
def csvfile(name):
    with (p/name).open(encoding='utf-8-sig') as f:
        result=list(csv.reader(f))[1:]
    assert len(result)==2724
    return result
def unpack(s):
    assert len(s)==70
    vals=[int(s[k:k+2]) for k in range(0,70,2)]
    return [(set(vals[j:j+6]),vals[j+6]) for j in range(0,len(vals),7)]
def grade(t,r,b):
    n=len(t[0]&set(r))
    if n==6:return 1 if t[1]==b else 2
    if n==5:return 3 if t[1]==b else 4
    if n==4:return 4 if t[1]==b else 5
    return (5 if n==3 else 6) if t[1]==b else 0
def check(tickets,r,b):
    reds,blues=zip(*tickets)
    assert len(set(blues))==5 and min(blues)>0 and max(blues)<=16
    assert all(len(g)==6 and 0<min(g) and max(g)<=33 for g in reds)
    levels=[grade(t,r,b) for t in tickets]
    assert 1 not in levels and 2 not in levels
    money=sum([0,0,0,3000,200,10,5][l] for l in levels)
    top=max(len(g&set(r)) for g in reds)
    return [int(any(levels)),money,int(b in blues),int(top>=4),int(top>=5),levels]
rows=[]
for (code,r,b,_),old,alt,new in zip(events,csvfile('focus.csv'),csvfile('upgrade.csv'),csvfile('joint.csv')):
    assert code==old[0]==alt[0]==new[0]
    q=list(map(unpack,[old[1],old[3],alt[1],new[1]]))
    assert len(set.union(*(t[0] for t in q[3])))==30
    assert {t[1] for t in q[3]}=={t[1] for t in q[1]}
    scores=[check(t,r,b) for t in q]
    h,m,blue,r4,r5,levels=scores[-1]
    assert new[2]=='L'+''.join(map(str,levels))
    assert list(map(int,new[3:10]))==[m,scores[2][1],blue,r4,r5,0,0]
    rows.append(scores)
for k,v in published['summary'].items():
    filtered=[x for x,e in zip(rows,events) if v['start']<=e[0]<=v['end']]
    assert len(filtered)==v['n']
    for j,key in enumerate(['formal','b1','r1','candidate']):
        arm=v[key]
        for i,label in enumerate(['hit','gross','blue','four','five']):
            assert sum(row[j][i] for row in filtered)==arm[label]
        assert sum(row[j][1]>=10 for row in filtered)==arm['redeem']
        counts=Counter(n for row in filtered for n in row[j][-1])
        assert arm['prizes']==[counts[i] for i in range(1,7)]
        if j==3:continue
        plus=sum(row[3][0]>row[j][0] for row in filtered)
        minus=sum(row[3][0]<row[j][0] for row in filtered)
        a,b,vp=v['comparisons'][j]
        assert (plus,minus)==(a,b)
        assert math.isclose(sum(math.comb(a+b,i) for i in range(a,a+b+1))/2**(a+b),vp)
assert len(rows)==2724
print('PASS',len(rows)*20,'tickets and',len(published['summary']),'segments')
