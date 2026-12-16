from pathlib import Path
from itertools import combinations
import csv,json,math,hashlib
p=Path(__file__).resolve().parent
def load(f):return json.loads((p/f).read_text())
def filehash(f):return hashlib.sha256((p/f).read_bytes()).hexdigest()
assert all(filehash(k)==v for k,v in load('lock.json')['sha256'].items())
assert filehash('lock.json')==load('c1.json')['O1']==load('xlock.json')['O1']
spec=load('layout-result.json');events=load('events.json')[2045:]
def mask(row):return sum(1<<j for j in row)
pop=getattr(int,'bit_count',lambda x:bin(x).count('1'))
def covered(layout):
 a,b,c,d,e=map(mask,layout)
 return sum(pop(i&a)>=4 or pop(i&b)>=4 or pop(i&c)>=4 or pop(i&d)>=4 or pop(i&e)>=4 for i in map(mask,combinations(range(33),6)))
assert covered(spec['spec']['rows'])==25954
assert covered([range(k,k+6) for k in range(0,30,6)])==27140
with (p/'布局复核.csv').open(encoding='utf-8-sig') as f:detail=list(csv.reader(f))[1:]
assert len(events)==len(detail)==1496
main=load('raw.json')['main']
for offset,key in [(2,'core'),(6,'hybrid')]:
 count=[0]*9
 for i,(code,r,b,flag) in enumerate(events):
  row=detail[i];assert row[0]==code
  tickets=[[int(t[j:j+2]) for j in range(0,14,2)] for t in row[offset].split(' / ')]
  assert len(tickets)==5 and set(t[-1] for t in tickets)==set(main[i]['b'][:5])
  assert all(len(set(t[:6]))==6 and max(t[:6])<=33 and min(t[:6])>0 for t in tickets)
  assert sum(set(t[:6])<=set(main[i]['r'][:12]) for t in tickets)==(5 if key=='core' else 2)
  hits=[len(set(t[:6])&set(r)) for t in tickets];mx=max(hits)
  h=next((v for t,v in zip(tickets,hits) if t[-1]==b),-1)
  score=[h>=0 or mx>=4,h>=0,mx>=4,mx>=5,mx==6,h>=3,h>=4,h>=5,h==6]
  assert list(map(int,row[offset+1:offset+4]))==[score[0],score[2],score[-1]]
  count=[v+x for v,x in zip(count,score)]
 assert count==list(spec['totals']['all'][key].values())
print('PASS | two complete enumerations of 1,107,568 sets, both empirical layouts, hashes')
