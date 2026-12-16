"""Second scoring pass using only the original draw rows and exported tickets."""
from pathlib import Path
import math,json,csv,hashlib
root=Path(__file__).resolve().parent
def read(p):return json.loads((root/p).read_text())
data={r['code']:r for r in read('../data/draws.json')}
report=read('results.json')
with (root/'逐期验证.csv').open(encoding='utf-8-sig') as f:full=list(csv.reader(f))[1:]
assert len(full)==1496*7
def unpack(s):
    return [(set(int(v[i:i+2]) for i in range(0,12,2)),int(v[12:])) for v in s.split(' / ')]
for i in range(0,len(full),7):
    subset=full[i:i+7]
    draw=data[subset[0][0]]
    q=[unpack(x[-1]) for x in subset]
    for line,t in zip(subset,q):
        assert line[0]==draw['code'] and len(t)==5 and len(set(b for r,b in t))==5
        assert all(len(r)==6 and all(len(r&s)<=1 for s,_ in t[:j]) for j,(r,b) in enumerate(t))
        hits=[len(r&set(draw['red'])) for r,b in t]
        blue=max((h for h,(_,b) in zip(hits,t) if b==draw['blue']),default=-1)
        m=max(hits)
        assert list(map(int,line[3:12]))==[int(v) for v in [m>=4 or blue>=0,blue>=0,m>=4,m>=5,m==6,blue>=3,blue>=4,blue>=5,blue==6]]
    for a,b in [(0,4),(3,5)]:
        assert [r for r,u in q[a]]==[r for r,u in q[b]]
        assert sorted(u for r,u in q[a])==sorted(u for r,u in q[b])
    for (r,_),(s,_) in zip(q[5],q[6]):assert len(r&s)>=5
for label,start,end in [('all',0,1496),('early',0,741),('late',741,1496),('recent',1043,1496),('last',1316,1496)]:
    for j,r in enumerate(report[label]['stats']):
        for k,m in enumerate('h b r4 r5 r6 p3 p4 p5 j'.split()):
            assert sum(int(a[k+3]) for a in full[7*start+j:7*end:7])==r[m]
        assert abs(r['p']-sum(math.comb(end-start,t)*(5836380/17721088)**t*(1-5836380/17721088)**(end-start-t) for t in range(r['h'],end-start+1)))<1e-8 if end-start<850 else True
assert read('前瞻记录.json')['modelHash']==hashlib.sha256((root/'model.js').read_bytes()).hexdigest()
print('PASS 10472 forecasts / 52360 tickets / 5 windows, 7 arms, 9 event counts')
