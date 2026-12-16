import csv,json
from pathlib import Path
p=Path(__file__).resolve().parent
data=json.loads((p/'events.json').read_text())
records=json.loads((p/'replication.json').read_text())
with (p/'replication.csv').open(encoding='utf-8-sig') as f:
    rows=list(csv.reader(f))[1:]
def check(t,r,b):
    groups=[[int(v[i:i+2]) for i in range(0,14,2)] for v in t.split(' / ')]
    assert len(groups)==len(set(v[-1] for v in groups))==5
    assert all(len(set(v[:6]))==6 and min(v)>0 and max(v[:6])<=33 and v[-1]<=16 for v in groups)
    return int(any(b==v[-1] or len(set(r)&set(v[:6]))>=4 for v in groups)),int(any(b==v[-1] and set(r)==set(v[:6]) for v in groups))
assert len(rows)==1228 and data[2045][0]=='2016147'
for rec,(c,r,b,_) in zip(rows,data[2045-len(rows):2045]):
    assert c==rec[0]
    high,base,o1,x,gain,loss,full,c1,jack,refjack=map(int,rec[2:12])
    assert high==int(float(rec[12])>float(rec[13]))
    assert x==(o1 if high else base)
    assert check(rec[16],r,b)==(base,refjack)
    assert check(rec[17],r,b)==(x,jack)
    assert high or rec[16]==rec[17]
    assert (gain,loss)==(max(x-base,0),max(base-x,0))
    red=set(map(int,rec[14].split()));blue=set(map(int,rec[15].split()))
    assert len(red)==12 and len(blue)==5
    assert c1==int(set(r)<=red and b in blue)
for i,key in enumerate(['high','base','o1','x','gain','loss','full','c1','jack','refJack'],2):
    assert records['normal'][key]==sum(int(t[i]) for t in rows)
    assert records['normal'][key]==sum(row[key] for row in records['years'])
assert records['masked']['x']==sum(int(t[18]) for t in rows)
assert records['masked']['c1']==sum(int(t[19]) for t in rows)
print('PASS | 1228 earlier draws, X1 and V9.5 tickets, C1 ranges')
