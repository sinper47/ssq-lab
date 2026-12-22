"""Rebuild V16.14 using a colex table and rolling subset counts, independently of JS."""
from collections import Counter
from itertools import combinations
from statistics import fmean
from pathlib import Path
import csv
import json
import math

root=Path(__file__).resolve().parent
def read(key):
    return json.loads((root/(key+'.json')).read_text(encoding='utf8'))

def table(key):
    with (root/(key+'.csv')).open(encoding='utf-8-sig') as f:
        return list(csv.reader(f))[1:]

def close(a,b):
    assert abs(float(a)-b)<1e-8,(a,b)

def stream(x):
    m=2**32-1
    def next_int(n):
        nonlocal x
        x=(x+0x6D2B79F5)&m
        v=((x^(x>>15))*(x|1))&m
        v^=(v+(v^(v>>7))*(v|61))&m
        return (v^(v>>14))*n//(m+1)
    return next_int

N=math.comb(33,6)
space=N*16
buckets=N//16
base=(162*3000+7695*200+137475*10+1043640*5)/space-2
keys=('all','density','value','mix')
cases=('uniform','copy')+keys
data=read('../research/v11/events')
db=read('../cloud')
market=read('joint-market')
prices=read('prices')
for code in ['2026145','2026146']:
    d=next(x for x in db['draws'] if x['code']==code)
    data.append([code,d['red'],d['blue']])
last=next(x for x in db['release13']['locks'] if x['source']=='2026146')['market']
market.append([2026146,last[0],*last[2:]])
prices.append([2026146,10000000,280519])
assert len(data)==len(market)==len(prices)==3543
source=read('top-source')
i=next(i for i,d in enumerate(data) if str(d[0])=='2019026')
assert market[i][1:]==market[i-1][1:]==[345714892,5,74]
assert sorted(data[i][1])+[data[i][2]]==source[1]['balls']
assert prices[i][1:]==[6689534,201135]
market[i]=[2019026,349411720,10,105]

def money(unit,count):
    x=(unit or 0)*count//(count+1)
    return 4*x if x>10000 else 5*x

ids=[]
draws=[]
cash=[]
density=[]
value=[]
for e,m,p in zip(data,market,prices):
    assert int(e[0])==m[0]==p[0]
    ids.append(str(e[0]))
    draws.append((tuple(sorted(e[1])),e[2]))
    a,b=money(p[1],m[2]),money(p[2],m[3])
    density.append((m[2]+m[3])/m[1])
    value.append(a+15*b)
    cash.append((a/(5*space),3*b/space,15*(p[2] or 0)/space))

# Reversed descending lexicographic order equals the combinadic rank order.
reds=[r[::-1] for r in combinations(range(33,0,-1),6)]
reds.reverse()
assert len(reds)==N
class Pool:
    def __init__(self):
        self.counts=Counter()
        self.blue=Counter()
        self.seen=set()
    def update(self,indices):
        new=set(indices)
        for j in self.seen^new:
            r,b=draws[j]
            delta=1 if j in new else -1
            self.blue[b]+=delta
            for k in (2,3):
                for s in combinations(r,k):
                    self.counts[s]+=delta*(16 if k==2 else 93)
        self.seen=new

pools=[Pool() for _ in range(3)]
def ranking(bucket):
    # Score the sixteen candidates in ascending code order, stable in case of ties.
    items=[]
    for i in range(bucket,N,buckets):
        r=reds[i]
        terms=list(combinations(r,2))+list(combinations(r,3))
        a,b,c=[sum(map(pool.counts.__getitem__,terms)) for pool in pools]
        items.append((r,(a,b,c,b+c)))
    return [[v[0] for v in sorted(items,key=lambda t:-t[1][k])] for k in range(4)]

def grade(q):
    levels=[]
    fu=five=0
    for r,b in q:
        h=len(win.intersection(r))
        levels.append(((6,6,6,5,4,3,1) if blue==b else (0,0,0,0,5,4,2))[h])
        if h>=5:
            five=1
        if special and h==3 and b!=blue:
            fu+=5
    unit=(0,*prices[i][1:],3000,200,10,5)
    gross=sum(unit[x] for x in levels)
    fixed=fu+sum(unit[x] for x in levels if x>=3)
    return ['L'+''.join(map(str,levels)),str(gross),str(fu),str(fixed),str(five)]

def portfolios():
    g=stream(int(code)^1614^0xa5f32419)
    bins={}
    while len(bins)<50:
        bins[g(buckets)]=True
    ans={k:[] for k in cases}
    for u in bins:
        rows=ranking(u)
        j=g(16)
        ans['uniform'].append(reds[j*buckets+u])
        for k,row in zip(keys,rows):
            ans[k].append(row[j%4])
    copy={}
    for t in dense:
        r,b=draws[t]
        copy.setdefault(r,b)
        if len(copy)==50:
            break
    return ans,list(copy.items())

orig=table('top-tickets')
est=table('top-ranks')
rep=read('top-results')
assert len(orig)==4680 and len(est)==18720
floats={(n,k):[] for n in (5,50) for k in keys}
first_hits=[]
for i in range(841,len(ids)):
    code=ids[i]
    sample=1201<=i<=3540
    special='2026014'<=code<='2026075'
    period=range(i-720,i)
    dense=sorted(period,key=lambda t:(density[t],t),reverse=True)[:180]
    best=sorted(period,key=lambda t:(value[t],t),reverse=True)[:180]
    for pool,indices in zip(pools,[period,dense,best]):
        pool.update(indices)
    rng=stream(int(code)^1614)
    order=list(range(1,17))
    for j in range(15,0,-1):
        t=rng(j+1)
        order[t],order[j]=order[j],order[t]
    colours={'uniform':order,'mix':sorted(order,key=lambda b:-pools[1].blue[b]-pools[2].blue[b])}
    for pool,k in zip(pools,keys):
        colours[k]=sorted(order,key=lambda b:-pool.blue[b])
    if sample:
        redlist,copy=portfolios()
    # The preceding block does not look at the draw being scored.
    target,blue=draws[i]
    win=set(target)
    ranks=ranking(sum(math.comb(v-1,j) for j,v in enumerate(target,1))%buckets)
    mu=list(map(fmean,zip(*cash[i-180:i])))
    payoff=base+(58500*75/space if special else 0)
    for h,n in enumerate([5,50]):
        row_index=2*(i-1201)+h
        slots=[0,0,1,1,2] if n==5 else [0]*20+[j for j in range(1,16) for _ in range(2)]
        if sample:
            tape=orig[row_index]
            assert tape[:2]==[code,str(n)]
            for j,k in enumerate(cases):
                q=copy[:n] if k=='copy' else list(zip(redlist[k],map(colours[k].__getitem__,slots)))
                result=grade(q)
                assert result==tape[2+6*j:7+6*j],(code,n,k)
                if '1' in result[0]:
                    first_hits.append((code,n,k,result[0].index('1')))
        for j,k in enumerate(keys):
            pos=ranks[j].index(target)
            b=colours[k].index(blue)
            w=4 if pos<4 else 0
            c=slots.count(b)
            u,v=16*w*c/n,16*w*(n-c)/(15*n)
            def centered(t,z):
                return mu[t]+z*(cash[i][t]-mu[t])
            f=centered(0,u)+centered(1,v)
            a=floats[n,k]
            if sample:
                t=est[row_index*4+j]
                assert t[:5]==[code,str(n),k,str(pos+1),str(b+1)]
                gates=[payoff+fmean(a[-360:-180]),payoff+fmean(a[-180:])]
                fields=(u,v,payoff+f,payoff+u*cash[i][0]+v*cash[i][1],payoff+centered(0,w)+centered(1,w),
                        payoff+10000000/space+centered(2,v),payoff+sum(cash[i][:2]),*gates,int(min(gates)>0))
                for x,y in zip(t[5:],fields):
                    close(x,y)
            a.append(f)
assert first_hits==[('2019026',50,'all',30)]
for (n,k),a in floats.items():
    v=rep['next'][str(n)][k]
    close(v['net'],base+fmean(a[-360:]))
    assert not rep['trial'][str(n)][k]['threshold']
for k in keys:
    for key,denom,r in [('red',4,1),('blue1',64,1),('blue3',64,3)]:
        item=rep['tests'][k][key]
        prob=r/denom
        count=item['count']
        # Exact integer binomial tail for a rational null probability.
        total=sum(math.comb(2340,h)*r**h*(denom-r)**(2340-h) for h in range(count))
        close(item['prob'],1-total/denom**2340)
print('V16.14 独立复核通过 · 两档六组逐票重建、十二项尾概率、2340 期分奖估值及 2019026 第 30 注')
