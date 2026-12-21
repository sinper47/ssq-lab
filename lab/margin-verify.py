"""Recreate both policies, rolling prices, tickets and control estimates independently."""
import csv
import json
import math
from bisect import bisect_right
from pathlib import Path
from statistics import fmean

root = Path(__file__).resolve().parent
def read(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf-8'))

def table(name):
    with (root/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]

def close(actual,expected):
    assert abs(float(actual)-expected)<1e-8,(actual,expected)

def features(r,prev):
    gaps=[y-x for x,y in zip(r,r[1:])]
    rep=sum(i in prev for i in r)
    z=(sum(r)-102)/20
    return [1,z,abs(z),abs(sum(i%2 for i in r)-3),sum(i>31 for i in r),
            sum(i<=12 for i in r)-2,rep,rep==0,sum(i in (7,8) for i in r),
            gaps.count(1),gaps.count(1)>=2,max(gaps)/6,
            len({(i-1)//11 for i in r})==3,6-len({i%10 for i in r}),
            (r[-1]-r[0]-24)/6,r[0]==1,r[-1]==33]

def fit(m):
    # Cholesky on the ridge-regularized normal equations.
    L=[[0.]*17 for _ in m]
    y=[0.]*17
    for i in range(17):
        for j in range(i+1):
            x=m[i][j]-sum(L[i][k]*L[j][k] for k in range(j))
            L[i][j]=math.sqrt(x) if i==j else x/L[j][j]
        y[i]=(m[i][17]-sum(L[i][k]*y[k] for k in range(i)))/L[i][i]
    for i in reversed(range(17)):
        y[i]=(y[i]-sum(L[j][i]*y[j] for j in range(i+1,17)))/L[i][i]
    return y

def demand(r):
    return sum(x*y for x,y in zip(coef,features(r,prev)))

M=(1<<32)-1
def generator(seed):
    def next_int(n):
        nonlocal seed
        seed=(seed+0x6D2B79F5)&M
        a=((seed^(seed>>15))*(seed|1))&M
        a^=(a+(a^(a>>7))*(a|61))&M
        return (a^(a>>14))*n//(1<<32)
    return next_int

def shuffle(a,rand):
    for i in range(len(a)-1,0,-1):
        j=rand(i+1)
        a[i],a[j]=a[j],a[i]
    return a

N=math.comb(33,6)
space=N*16
choose=[[math.comb(i,k) for i in range(33)] for k in range(7)]
def unrank(v):
    red=[]
    for k in range(6,0,-1):
        slot=bisect_right(choose[k],v)-1
        v-=choose[k][slot]
        red.append(slot+1)
    return red[::-1]

def bucket(b):
    return sorted((unrank(b+i*(N//16)) for i in range(16)),
                  key=lambda r: math.floor(1e8*demand(r)+.5))

def grade(q):
    hits=[(len(win.intersection(r)),b==blue) for r,b in q]
    levels=[((6,6,6,5,4,3,1) if ok else (0,0,0,0,5,4,2))[k] for k,ok in hits]
    cash=sum([0,first,second,3000,200,10,5][k] for k in levels)
    fu=5*hits.count((3,False))*special
    return ['L'+''.join(map(str,levels)),str(cash),str(fu),str(int(max(hits)[0]>=5))]

def layout(n):
    if n==5:
        return [(list(range(i*6,i*6+6)),i//2) for i in range(n)]
    out=[]
    for i in range(n):
        offset=i if i<20 else i-20 if i<40 else 20+2*((i-40)//4)+i%2
        sign=1 if i<20 or (i>=40 and i%4<2) else -1
        r={(offset+sign*v)%31 for v in [0,1,3,8,12,18]}
        if i in (0,1,6,7,10,11):
            r.remove(18+i%2)
            r.add(31+i%2)
        out.append((sorted(r),max(0,(i-18)//2)))
    return out

shapes={n:layout(n) for n in (5,50)}
def shape_check(n,row,repeat):
    template=shapes[n]
    def stream(batch):
        return generator(int(code)^1613^(n*0x85ebca6b)^(batch*0x9e3779b9))
    def sample(rand,matched=False):
        if matched:
            r=template[rand(n)][0]
            positions=r+[j for j in range(33) if j not in r]
            pool=shuffle(sorted(win),rand)+shuffle(sorted(set(range(1,34))-win),rand)
            labels=[0]*33
            for j,v in zip(positions,pool):
                labels[j]=v
        else:
            labels=shuffle(list(range(1,34)),rand)
        reds=[sorted(labels[j] for j in slots) for slots,_ in template]
        return (math.floor(sum(map(demand,reds))/n*1e8+.5),rand(2**32)),reds
    rand=stream(0)
    colours=shuffle(list(range(1,17)),rand)
    choices=[sample(rand) for _ in range(8)]
    idx=min(range(8),key=lambda t:choices[t][0])
    assert row[:3]==[code,str(n),str(idx+1)]
    for off,j in [(3,0),(7,idx)]:
        q=[(r,colours[b]) for r,(_,b) in zip(choices[j][1],template)]
        assert grade(q)==row[off:off+4],(code,n,off)
    weights=[]
    for batch in [1,2]:
        counts=[int(x,33) for x in row[10+batch][1:]]
        assert len(counts)==32
        if repeat:
            rand=stream(batch)
            opponents=[sample(rand)[0] for _ in range(32)]
            cond=[sample(rand,True)[0] for _ in range(32)]
            assert counts==[sum(x<y for y in opponents) for x in cond]
        weights.append(sum(math.comb(h,7) for h in counts)/(4*math.comb(32,7)))
        close(row[12+batch],weights[-1])
    x=estimate(fmean(weights))
    for actual,expected in zip(row[15:],x[3:7]):
        close(actual,expected)
    return x[3]

def first_round(j,arm,weights):
    rng=generator(int(code)^1613)
    buckets={}
    while len(buckets)<50:
        buckets[rng(N//16)]=None
    samples=[]
    for b in buckets:
        a=bucket(b)
        k=rng(16)
        samples.append([a[k],a[k%4],a[12+k%4],a[0],a[k%4 if arm=='low' else k]])
    colours=shuffle(list(range(1,17)),rng)
    for i,n in enumerate((5,50)):
        row=tickets[2*j+i]
        assert row[:2]==[code,str(n)]
        for t in range(len(weights)):
            q=[(s[t],colours[z]) for s,(_,z) in zip(samples,shapes[n])]
            off=2+6*t
            assert grade(q)==row[off:off+4],(code,n,t)

def money(a,b,c,d):
    x=(a or 0)*c//(c+1)
    y=b*d//(d+1)
    def tax(v):
        return v*.8 if v>10000 else v
    s=tax(x)
    t=15*tax(y)
    return [v/space for v in [s,t,x+15*y,10000000+15*b,(s if c else 8000000)+t]]

def estimate(w):
    u,v,pre,opt,missing=[m+w*(value-m) for value,m in zip(g,avg)]
    net=base+fu
    return [w,u,v,net+u+v,net+w*(g[0]+g[1]),net+pre,net+opt,net+missing]

def decision():
    blocks=[daily[-360:-180],daily[-180:]]
    gains=[fmean(b-a for a,b in part) for part in blocks]
    arm=int(min(gains)>0)
    est=[fmean(x[arm] for x in part)+fu for part in blocks]
    return gains,arm,est

events=read('../research/v11/events')
db=read('../cloud')
for key in ('2026145','2026146'):
    d=next(t for t in db['draws'] if t['code']==key)
    events.append([key,d['red'],d['blue']])
market=read('joint-market')
price=read('prices')
market.append([2026146,*next(t for t in db['release13']['locks'] if t['source']=='2026146')['market']])
del market[-1][2]
price.append([2026146,*[db['frozen']['prices']['2026146'][k] for k in ('p1m','p2m')]])
assert len(events)==len(price)==len(market)==3543
hist,tickets,ledger=map(table,['margin-history','margin-tickets','margin-shape'])
r,s=read('margin-results'),read('margin-shape')
assert len(hist)*2==len(tickets)==len(ledger)==4680
base=(162*3000+7695*200+137475*10+1043640*5)/space-2
moments=[[40 if i==j and i else 0 for j in range(18)] for i in range(17)]
prev=set()
daily,series=[],[]
shape_net={5:[],50:[]}
for i,(event,m,p) in enumerate(zip(events,market,price)):
    code=str(event[0])
    win=set(event[1])
    blue=event[2]
    _,sales,c1,c2=m
    _,first,second=p
    assert int(code)==m[0]==p[0]
    special='2026014'<=code<='2026075'
    fu=58500*15*5/space if special else 0
    if i>=637:
        g=money(first,second,c1,c2)
    if i>=817:
        if (i-817)%60==0:
            coef=fit(moments)
        rank=sum(math.comb(v-1,k) for k,v in enumerate(sorted(win),1))
        pos=bucket(rank%(N//16)).index(sorted(win))
        avg=list(map(fmean,zip(*series[-180:])))
        vals=[estimate(1),estimate(4 if pos<4 else 0)]
        if 1201<=i<=3540:
            j=i-1201
            row=hist[j]
            gains,arm,est=decision()
            assert row[0]==code and int(row[2])==pos+1 and row[8]==('low' if arm else 'uniform')
            assert int(row[11])==int(min(est)>0)
            for h,v in zip(row[6:8]+row[9:11],gains+est):
                close(h,v)
            scores=vals+[estimate(4 if pos>=12 else 0),estimate(16 if not pos else 0),vals[arm]]
            for h,v in zip(row[12:],[item for x in scores for item in x]):
                close(h,v)
            first_round(j,row[8],scores)
            for k,n in enumerate((5,50)):
                shape_net[n].append(shape_check(n,ledger[2*j+k],j%180 in [0,179]))
        daily.append([v[3]-fu for v in vals])
    if i>=637:
        series.append(g)
    x=features(sorted(win),prev)
    y=math.log((c1+c2+.5)*2*N/sales)
    for a,v in enumerate(x):
        for b,z in enumerate(x+[y]):
            moments[a][b]+=v*z
    prev=win
fu=0
gains,arm,est=decision()
for h,v in zip(r['current']['estimates'],est):
    close(h,v)
close(r['current']['after'],fmean(est))
for n in [5,50]:
    close(s[str(n)]['combined']['net'],fmean(shape_net[n]))
for k,name in enumerate(['uniform','low','high','one','adaptive']):
    close(r['measures'][name]['net'],fmean(float(v[15+8*k]) for v in hist))
print('V16.13 独立复算通过 · 2340 期需求顺位、全部票组奖级、两批权重和每段首末期条件抽样')
