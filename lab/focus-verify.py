"""Independent score, shadow control and rolling pair checks for S1. No writes or network."""
import csv, json, itertools
from collections import Counter
from pathlib import Path

p=Path(__file__).resolve().parent
events=json.loads((p.parent/'research/v11/events.json').read_text())
with (p/'focus.csv').open(encoding='utf-8-sig') as f:
    data=list(csv.reader(f))[1:]
assert len(data)==2724 and len(events)==3541
reports=json.loads((p/'focus-results.js').read_text().split('=',1)[1])['results']
def unpack(t):
    assert len(t)==70
    return [[int(t[i+j:i+j+2]) for j in range(0,14,2)] for i in range(0,70,14)]
def score(t,r,b):
    n=len(set(t[:6])&r)
    if n==6:return 1 if t[6]==b else 2
    if n==5:return 3 if t[6]==b else 4
    if n==4:return 4 if t[6]==b else 5
    if t[6]==b:return 5 if n==3 else 6
    return 0
def counts(q):return Counter(x for t in q for x in t[:6])
def diffs(q):return [set(t[:6]) for t in q]
def blues(q):return [t[6] for t in q]
def pairs(group):return list(itertools.combinations(sorted(group),2))
def rerun_pair(q,k):
    old=diffs(q)
    blocks=[]
    for end in (k-360,k-180,k):
        blocks.append(Counter(pair for _,r,*_ in events[end-180:end] for pair in pairs(r)))
    best=(0,0)
    ans=old
    for i,j in itertools.combinations(range(5),2):
        left=old[i]
        right=old[j]
        for x,y in itertools.product(sorted(left-right),sorted(right-left)):
            alt=old.copy()
            alt[i]=(left-{x})|{y}
            alt[j]=(right-{y})|{x}
            if any(len(a&b)>1 for a,b in itertools.combinations(alt,2)):continue
            def total(a,c):return sum(c[z] for h in [i,j] for z in pairs(a[h]))
            gains=[total(alt,c)-total(old,c) for c in blocks]
            key=(min(gains),sum(gains))
            if key[0]>0 and key>best:best,ans=key,alt
    return ans
scores=[]
delta=[]
for i,line in enumerate(data):
    k=len(events)-len(data)+i
    code,r,b,_=events[k]
    assert line[0]==code
    q=[unpack(t) for t in line[1:6]]
    assert all(counts(t)==counts(q[0]) and len(set(blues(t)))==5 for t in q)
    assert diffs(q[0])==diffs(q[1])==diffs(q[2])
    assert diffs(q[3])==diffs(q[4])
    assert sum(a!=b for a,b in zip(diffs(q[4]),diffs(q[0]))) in (0,2)
    assert all(len(a&b)<=1 for a,b in itertools.combinations(diffs(q[4]),2))
    flag=i>=180 and sum(sum(delta[j:j+60])<0 for j in range(i-180,i,60))>=2
    assert flag==bool(int(line[11]))
    assert blues(q[4])==blues(q[2])==blues(q[0 if flag else 1])
    assert blues(q[3])==blues(q[1])
    if i%71==0 or i==len(data)-1:assert rerun_pair(q[0],k)==diffs(q[4])
    s=[[score(t,set(r),b) for t in group] for group in q]
    assert ['L'+''.join(map(str,t)) for t in s]==line[6:11]
    delta.append(int(any(s[1]))-int(any(s[0])))
    scores.append(s)
for period,rep in reports.items():
    a=next(i for i,row in enumerate(data) if row[0]==rep['start'])
    sample=scores[a:a+rep['n']]
    assert data[a+rep['n']-1][0]==rep['end']
    for j,metric in enumerate(rep['arms'][:5]):
        assert metric['hit']==sum(any(t[j]) for t in sample)
        assert metric['prizes']==[sum(t[j].count(v) for t in sample) for v in range(1,7)]
        for prize,key in [(1,'first'),(2,'second')]:
            assert metric[key]==sum(prize in t[j] for t in sample)
print('PASS | 68,100 tickets, six prize tiers, all blue decisions, 40 independently rebuilt pair rankings, seven study intervals')
