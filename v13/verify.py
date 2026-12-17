"""Independent score, switch, and permutation verification using plain CSV inputs."""
from pathlib import Path
import csv, json, itertools, math
p=Path(__file__).resolve().parent
def rows(f):
 with (p/f).open(encoding='utf-8-sig') as src:return list(csv.reader(src))[1:]
def decode(s):
 assert len(s) in (14,70)
 return [tuple(int(s[i+j:i+j+2]) for j in range(0,14,2)) for i in range(0,len(s),14)]
def score(q,r,b):
 assert len(q)==len({t[6] for t in q})==5
 assert all(len(set(t[:6]))==6 and min(t)>0 and max(t[:6])<=33 and t[6]<=16 for t in q)
 assert all(len(set(x[:6])&set(y[:6]))<=1 for x,y in itertools.combinations(q,2))
 s={t[6]:len(r&set(t[:6])) for t in q};h=max(s.values());w=s.get(b,-1)
 return [int(v) for v in [w>=0 or h>=4,w>=0,h>=4,h>=5,w>=4,w>=5,w==6,any(i!=b and x==6 for i,x in s.items())]]
data=rows('results.csv');old=rows('../v12/results.csv')
study=json.loads((p/'study.js').read_text().split('=',1)[1])
assert len(data)==len(old)==2724
wins=[];scores=[];prior=[]
def choose():
 if len(wins)<180:return 1
 best=0;idx=1
 for j in range(24):
  if j==1:continue
  seq=[v[j]-v[1] for v in wins[-180:]]
  v=sum(seq);count=sum(abs(x) for x in seq)
  if v<=0 or min(sum(seq[x:x+60]) for x in [0,60,120])<0 or v*v<=4*count:continue
  if v*v/count>best:idx=j;best=v*v/count
 return idx
for i,(x,y) in enumerate(zip(data,old)):
 assert x[0:2]==y[0:2] and x[8]==y[5].replace(' / ','')
 idx=choose();chosen=idx if x[25][idx+1]=='1' else 1
 assert (idx,chosen)==(int(x[2]),int(x[3]))
 q=[decode(x[z]) for z in [7,8,9,10,26]]
 draw=decode(x[1])[0];r=set(draw[:6]);b=draw[6]
 stats=[score(t,r,b) for t in q]
 assert stats[0]==list(map(int,x[11:19])) and stats[1][0]==int(x[19]) and stats[4][0]==int(x[27]) and stats[4][6:]==list(map(int,x[28:30]))
 for a,c in [(0,2),(3,1)]:
  assert [v[:6] for v in q[a]]==[v[:6] for v in q[c]]
  assert sorted(t[6] for t in q[a])==sorted(t[6] for t in q[c])
  assert stats[a][0]==stats[c][0] and sum(stats[a][6:])==sum(stats[c][6:])
  if i%113==0:
   mat=[[sum(len(set(t[:6])&oldr) for oldr,oldb in prior[-180:] if oldb==b0) for b0 in range(17)] for t in q[c]]
   def total(v):return sum(m[u] for m,u in zip(mat,v))
   assert total([t[6] for t in q[a]])==max(total(seq) for seq in itertools.permutations([t[6] for t in q[c]]))
 assert set(t[6] for t in q[4])==set(t[6] for t in q[1])
 w=list(map(int,x[24][1:]));assert len(w)==24 and max(w)==int(x[20]) and w[chosen]==stats[0][0] and w[1]==stats[1][0]
 assert int(x[21])==max(map(int,x[22:24]))
 wins.append(w);scores.append(stats);prior.append((r,b))
for k,l,h in [('all',0,2724),('early',0,1228),('late',1228,2724),('last',2544,2724)]:
 t=study['results'][k]
 for j in range(5):assert list(t['arms'][j].values())==[sum(s[j][z] for s in scores[l:h]) for z in range(8)]
 assert t['max']['value']==max(sum(e[0][0] for e in scores[i:i+180]) for i in range(l,h-179))
 for z,name in [(30,'old'),(31,'count'),(32,'covered'),(33,'back')]:assert sum(int(a[z]) for a in data[l:h])==t[name]
p0=5836380/17721088
tail=sum(math.comb(180,i)*p0**i*(1-p0)**(180-i) for i in range(108,181))
bound=math.exp(-180*(.6*math.log(.6/p0)+.4*math.log(.4/(1-p0))))
print('PASS | 2724 periods, 68100 tickets, switch decisions, pairing, 180-draw windows. Fair null:',tail,bound)
