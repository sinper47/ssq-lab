from pathlib import Path
from math import sqrt,comb
from thresholds import S,tails
import json,hashlib
p=Path(__file__).resolve().parent
def load(s):return json.loads((p/s).read_text())
def write(s,x):(p/s).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')))
def sha(s):return hashlib.sha256((p/s).read_bytes()).hexdigest()
events=load('events.json')
data=load('raw.json')
def rank(t,code,mask=False):
 # Direct sum over past transitions, independent of JS accumulator.
 a,b=[0]*49,[0]*49
 r=events[t-1][1]
 for prev,f in zip(events[:t-1],events[1:t]):
  common=len(set(prev[1]).intersection(r))
  if not common:continue
  diff=6*sum(i==j for i,j in zip(r,prev[1]))-common
  if mask and (prev[3] or events[t-1][3]):diff=0
  for i in f[1]+[33+f[2]]:
   a[i-1]+=common;b[i-1]+=diff
 def norm(x):
  m=sum(x)/len(x);s=sqrt(sum((v-m)**2 for v in x)/len(x)) or 1
  return [(v-m)/s for v in x]
 z=[(u+v)/2 for u,v in zip(norm(a[:33])+norm(a[33:]),norm(b[:33])+norm(b[33:]))]
 order=lambda i:(-z[i-1],((int(code)^i)*2654435761)&0xffffffff)
 return sorted(range(1,34),key=order)[:24],[i-33 for i in sorted(range(34,50),key=order)[:8]]
ep=events[2045:]
examples=[]
cnt={}
for tag in ['main','no','pos','masked']:
 cnt[tag]=[sum(b in x['b'][:nb] and set(r).issubset(x['r'][:nr]) for x,(_,r,b,_) in zip(data[tag],ep)) for nr,nb in S]
for j,(x,(c,r,b,f)) in enumerate(zip(data['main'],ep)):
 if j%125==0 or (b in x['b'][:5] and set(r)<=set(x['r'][:12])):
  for tag in ['main','masked']:
   y=data[tag][j];assert (y['r'],y['b'])==rank(j+2045,c,tag=='masked')
 if b in x['b'][:5] and set(r)<=set(x['r'][:12]):
  y=data['masked'][j]
  examples.append(dict(code=c,red=sorted(r),blue=b,redRanks=sorted(x['r'].index(i)+1 for i in r),blueRank=x['b'].index(b)+1,take=x['take'],hit=x['hit'],jack=x['jack'],verified=bool(b in y['b'][:5] and set(r)<=set(y['r'][:12])),maxRed=max(len(set(rr)&set(r)) for rr,_ in x['tickets'])))
l=load('lock.json')['forecast']
assert (l['r'],l['b'])==rank(len(events),l['code'])
write('c1.json',dict(protocol='V11-C1',through=events[-1][0],target=l['code'],r=l['r'][:12],b=l['b'][:5],O1=sha('lock.json'),plan=sha('compress-plan.json'),role='范围筛查，单独记录保留次数，不计入中奖'))
print(cnt,examples)
reps=load('compress.json');assert len(reps)==9999
tail=[tails(comb(nr,6)*nb/17721088) for nr,nb in S]
obs=[tail[i][k] for i,k in enumerate(cnt['main'])]
threshold=min(obs);assert threshold==obs[-1]
point=sum(j[-1]>=cnt['main'][-1] for j in reps)
family=sum(min(a[b] for a,b in zip(tail,j))<=threshold for j in reps)
print(point,family)
stats=dict(counts=cnt,examples=examples,binom=obs,point=(1+point)/10000,family=(1+family)/10000,grid=load('grid.json'))
write('audit.json',stats)
