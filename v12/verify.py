"""Independent scoring and exact checks of the public V12 replay."""
import csv,json,math,hashlib
from pathlib import Path
from itertools import combinations
p=Path(__file__).resolve().parent
def read(f):return json.loads((p/f).read_text())
rep=json.loads((p/'study.js').read_text().split('=',1)[1])
lock=read('lock.json')
assert rep['lock']==lock
for f,h in lock['hashes'].items():assert hashlib.sha256((p/f).read_bytes()).hexdigest()==h
for f,k in [('repair.js','sha256'),('extension.json','spec')]:assert hashlib.sha256((p/f).read_bytes()).hexdigest()==lock['exploratory'][k]
def unpack(t):return [[int(x[i:i+2]) for i in range(0,14,2)] for x in t.split(' / ')]
def scores(a,r,b):
 assert len(a)==len(set(t[6] for t in a))==5
 assert all(0<t[6]<=16 and min(t[:6])>=1 and max(t[:6])<=33 and len(set(t[:6]))==6 for t in a)
 assert all(len(set(x[:6])&set(y[:6]))<=1 for x,y in combinations(a,2))
 hits={x[6]:len(r&set(x[:6])) for x in a};mx=max(hits.values());h=hits.get(b,-1)
 return [int(v) for v in [h>=0 or mx>=4,h>=0,mx>=4,mx>=5,mx==6,h>=4,h>=5,h==6,any(k!=b and j==6 for k,j in hits.items())]]
events=read('../research/v11/events.json')[-2724:]
with (p/'results.csv').open(encoding='utf-8-sig') as f:rows=list(csv.reader(f))[1:]
assert len(rows)==len(events)==2724
replayed=[]
for (code,order,b,_),a in zip(events,rows):
 r=set(order);q=unpack(a[4]);old=unpack(a[5]);d=unpack(a[25])
 assert code==a[0] and unpack(a[1])[0]==sorted(order)+[b]
 reds=set(map(int,a[2].split()));blues=set(map(int,a[3].split()))
 assert len(reds)==20 and reds==set().union(*(t[:6] for t in q)) and blues=={t[-1] for t in q}
 assert all(len(set(x[:6])&set(y[:6]))==1 for x,y in combinations(q,2))
 assert (int(a[15]),int(a[16]))==(int(r<=reds),int(r<=reds and b in blues))
 assert [t[-1] for t in d]==[t[-1] for t in old] and [j+1 for j in range(5) if d[j]!=old[j]]==([int(a[24])] if int(a[24]) else [])
 if int(a[24]):assert set(d[int(a[24])-1][:6])<=reds
 pair=lambda x,y:[t[:6]+[u[6]] for t,u in zip(x,y)]
 s=[scores(t,r,b) for t in [q,old,pair(q,old),pair(old,q),pair(q,q[::-1]),d]]
 assert s[0]==list(map(int,a[6:15])) and [v[0] for v in s[1:4]]==list(map(int,a[19:22]))
 assert s[4][-2:]==list(map(int,a[22:24])) and [s[-1][0],*s[-1][-2:]]==list(map(int,a[26:29]))
 h=len(r&reds)
 expected=1 if b in blues else 5*sum(math.comb(h,j)*math.comb(20-h,6-j) for j in range(4,7))/math.comb(20,6)
 assert abs(expected-float(a[29]))<1e-12
 replayed.append(s)
for k,i,j in [('all',0,2724),('early',0,1228),('late',1228,2724),('last',2544,2724)]:
 g=rep['segments'][k]
 for arm in range(6):
  assert [sum(t[arm][z] for t in replayed[i:j]) for z in range(9)]==list(g['arms'][arm].values())
 for c,key in [(15,'keep'),(16,'joint')]:assert g[key]==sum(int(t[c]) for t in rows[i:j])
def tail(n,p,v):
 return math.fsum(math.exp(math.lgamma(n+1)-math.lgamma(k+1)-math.lgamma(n-k+1)+k*math.log(p)+(n-k)*math.log1p(-p)) for k in range(v,n+1))
for t in rep['tests']:
 prob=rep['rates'][t['k']]
 assert abs(t['p']-tail(2724,prob,t['v']))<1e-9
 for n,c in [(2724,t['cut']),(180,t['forwardCut'])]:
  assert tail(n,prob,c)<=.05/3<tail(n,prob,c-1)
print('PASS | 2724 issues | six arms | 81720 tickets | exact binomial thresholds')
