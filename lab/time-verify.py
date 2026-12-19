"""Independent reconstruction of six-tier matches and 5/10/16/25/50 tickets."""
from pathlib import Path
from collections import Counter
from math import log, comb
import csv, hashlib, json

root = Path(__file__).resolve().parent
def csvfile(name):
    with (root / (name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]
def load(name):
    return json.loads((root / (name+'.json')).read_text(encoding='utf-8'))

study=json.loads((root/'time-results.js').read_text(encoding='utf-8').split('=',1)[1])
assert hashlib.sha256((root/'time-ledger.csv').read_bytes()).hexdigest()==study['sha']
plan=load('time-plan')
tiers=load('tier-counts')
prices={str(c):[0,p1,p2,3000,200,10,5] for c,p1,p2 in load('prices')}
market={}
for (c,s,a,b),(d,*lower) in zip(load('joint-market'),tiers):
    assert c==d
    market[str(c)]=[log((x+.5)*2000000/s) for x in (a,b,*lower)]
draws={c:(set(red),blue) for c,red,blue,*_ in load('../research/v11/events')}
assert len(market)==3542

def rng(code,salt):
    x=int(code)^salt
    while True:
        x^=(x<<13)&0xffffffff
        x^=x>>17
        x^=(x<<5)&0xffffffff
        yield x

def perm(values,random):
    a=list(values)
    for j in range(len(a)-1,0,-1):
        i=next(random)*(j+1)//2**32
        a[j],a[i]=a[i],a[j]
    return a

def expand(code,base):
    g=rng(code,0x738fc913)
    h=rng(code,0x98d732e7)
    out=list(base)
    blues=[b for _,b in base]
    blues+=perm([v for v in range(1,17) if v not in blues],h)
    for _ in range(3):blues+=perm(range(1,17),h)
    use=Counter(r for reds,_ in out for r in reds)
    for b in blues[5:50]:
        for j in range(500):
            seq=perm(range(1,34),g)
            if j<6:seq.sort(key=use.__getitem__)
            red=set(seq[:6])
            if all(len(red&r)<4 for r,_ in out):break
        else:raise ValueError(code)
        out.append((red,b))
        use.update(red)
    assert set(blues[:16])==set(range(1,17))
    assert sorted(Counter(blues[:50]).values())==[3]*14+[4]*2
    return out

def parse(text):
    a=[int(text[i:i+2]) for i in range(0,len(text),2)]
    return [(set(a[i:i+6]),a[i+6]) for i in range(0,len(a),7)]

def settle(code,q):
    r,b=draws[code]
    levels=[]; bonus=0
    for reds,blue in q:
        n=len(r&reds)
        level=(1 if n==6 else 3 if n==5 else 4 if n==4 else 5 if n==3 else 6) if blue==b else {4:5,5:4,6:2}.get(n,0)
        levels.append(level)
        bonus+=int('2026014'<=code<='2026075' and n==3 and blue!=b)
    gross=sum(prices[code][n] for n in levels)
    return ('L'+''.join(map(str,levels)),str(gross),str(bonus))

ledger=csvfile('time-ledger')
arms=plan['base']
hist=[]; feats=[]; results=[]
basefiles=[csvfile(name) for name in ('focus','upgrade','joint','history','../v13/results')]
for i,(f,u,j,c,p) in enumerate(zip(*basefiles)):
    code=f[0]
    assert len({v[0] for v in (f,u,j,c,p)})==1
    sets=[parse(txt) for txt in (f[1],f[2],f[3],f[5],u[1],j[1],c[2],p[7])]
    if i>=384:
        row=ledger[i-384]
        assert row[0]==code
        # Use only closed periods to reselect T6 from the preceding 360 observations.
        xs=feats[i-361:i-1]
        assert len(xs)==360
        avg=[sum(col)/360 for col in zip(*xs)]
        var=[sum((x-m)**2 for x in col)/360 for col,m in zip(zip(*xs),avg)]
        distances=[sum((x-y)**2/max(v,1e-12) for x,y,v in zip(a,feats[-1],var)) for a in xs]
        near=sorted(range(360),key=lambda k:(distances[k],-k))[:60]
        scores=[sum(hist[i-360+k][a] for k in near) for a in range(8)]
        pick=scores.index(max(scores))
        assert row[3]==arms[pick]
        wide=expand(code,sets[0])
        random=rng(code,0x6d04ee26)
        uniform=[(set(perm(range(1,34),random)[:6]),1+next(random)*16//2**32) for _ in range(50)]
        q=[sets[pick]]+[wide[:n] for n in (5,10,16,25,50)]
        q+=[[(r,wide[k%5][1]) for k,(r,b) in enumerate(wide)],uniform,expand(code,sets[pick])]
        values=[settle(code,tickets) for tickets in q]
        assert row[6:]==[item for a in values for item in a],code
        results.append(values)
    grades=[min((int(x) for x in settle(code,t)[0][1:] if x!='0'),default=13) for t in sets]
    hist.append([13-x for x in grades])
    feats.append(market[code])

assert len(results)==len(ledger)==2340
for ix,name in enumerate(['T6','V9.4','D10','D16','D25','D50','C50','U50','T50']):
    a=study['all']['data'][name]
    col=[r[ix] for r in results]
    assert [sum(l.count(str(i)) for l,_,_ in col) for i in range(1,7)]==a['prizes']
    assert sum(int(g) for _,g,_ in col)==a['gross']
    assert sum(int(g)>=2*(len(l)-1) for l,g,_ in col)==a['paid']
    assert sum(int(g)>0 for _,g,_ in col)==a['hit']
    assert sum(int(n) for _,_,n in col)==a['bonus']
assert comb(33,6)*16==17721088
assert study['exact'][0]['any']==5*comb(33,6)+11*5*sum(comb(6,k)*comb(27,6-k) for k in range(4,7))
for a in study['exact']:
    assert a['top3']==(16+6*27)*a['size']
    assert a['first']+a['second']==16*a['size']
print('PASS | T6 selection, 2340 draws, nine separate portfolios, all grades and amounts')
