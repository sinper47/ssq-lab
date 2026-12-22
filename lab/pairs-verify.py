"""Independent reconstruction of V16.15, including both award and fixed-gap ledgers."""
from collections import Counter
from itertools import combinations, product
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

def payout(unit,count):
    t=(unit or 0)*count//(count+1)
    return t*(4 if t>10000 else 5)

def key(r):
    return sum(math.comb(x-1,k) for k,x in enumerate(r,1))

def value(r):
    return 16*sum(pairs[t] for t in combinations(r,2))+93*sum(triples[t] for t in combinations(r,3))

def groups(b):
    ordered=bucket(b)
    def priority(r):
        return -value(r),r[::-1]
    u,v=sorted(ordered[:2],key=priority),sorted(ordered[2:4],key=priority)
    return [ordered,ordered[:4],sorted(ordered,key=priority)[:4],[u[0],v[0]],[u[1],v[1]]]

def audit_tickets(j):
    rng=generator(int(code)^1615)
    ids={}
    while len(ids)<50:
        ids[rng(N//16)]=True
    portfolios=[[] for _ in names]
    for b in ids:
        index=rng(16)
        for v,h in zip(portfolios,groups(b)):
            v.append(h[index%len(h) if len(h)>2 else (index%4)//2])
    blue_order=shuffle(list(range(1,17)),rng)
    for off,n in enumerate((5,50)):
        entry=tickets[2*j+off]
        assert entry[:2]==[code,str(n)]
        for z,selected in enumerate(portfolios):
            cash=bonus=fixed=five=0
            levels=''
            for slot,r in enumerate(selected[:n]):
                ball=blue_order[slot//2 if n==5 else max(0,(slot-18)//2)]
                h=len(win.intersection(r))
                level=((6,6,6,5,4,3,1) if ball==blue else (0,0,0,0,5,4,2))[h]
                if level in (1,2):
                    high.append((code,n,z,slot+1,r,ball,level))
                amount=[0,first,second,3000,200,10,5][level]
                cash+=amount
                fixed+=amount*(level>2)
                bonus+=5*int(bool(extra) and h==3 and ball!=blue)
                five=max(five,int(h>=5))
                levels+=str(level)
            assert entry[2+6*z:7+6*z]==['L'+levels,*map(str,[cash,bonus,five,fixed+bonus])]
            sums[n][z].append((cash,bonus,fixed+bonus,five))

def ideal(values,cap):
    # Expand the sample, then take its largest original-size subset.
    return fmean(sorted(values*cap)[-len(values):])

def window(series):
    parts=[series[-360:-180],series[-180:]]
    return [[base+extra+fmean(x[k] for x in part) for part in parts] for k in range(5)]+[
        [base+extra+ideal([x[0] for x in part],8) for part in parts]]

def check_gap():
    # Independent product formula for no individually sufficient prize
    # and for the probabilities of zero or exactly one positive prize.
    for n in (5,50):
        budget=gap['budgets'][str(n)]
        target=-n*math.fsum(fixed_net)
        close(budget['gap'],target)
        for k,name in enumerate(names):
            for mode in ('posted','adjusted'):
                no_big=no_cash=1
                odds=0
                for w,original,net in risks:
                    p=n*w[k]/space
                    a,b=original if mode=='posted' else net
                    hit=p*((a>0)+15*(b>0))
                    big=p*((a>=target)+15*(b>=target))
                    no_big*=1-big
                    no_cash*=1-hit
                    odds+=(hit-big)/(1-hit)
                close(budget[name][mode]['lower'],1-no_big)
                close(budget[name][mode]['upper'],1-no_cash*(1+odds))

names=['uniform','low','value','higher','lower']
events,market,prices=map(read,['../research/v11/events','joint-market','prices'])
db=read('../cloud')
for code in ('2026145','2026146'):
    d=next(v for v in db['draws'] if v['code']==code)
    events.append([code,d['red'],d['blue']])
m=next(t['market'] for t in db['release13']['locks'] if t['source']=='2026146')
market.append([2026146,m[0],*m[2:]])
prices.append([2026146,*[db['frozen']['prices']['2026146'][k] for k in ('p1m','p2m')]])
assert len(events)==len(market)==len(prices)==3543
r,gap=read('pairs-results'),read('pairs-gap')
history,tickets=map(table,['pairs-history','pairs-tickets'])
assert len(history)*2==len(tickets)==4680
moments=[[40 if i==j and i else 0 for j in range(18)] for i in range(17)]
prev=set()
base=(162*3000+7695*200+137475*10+1043640*5)/space-2
series,values,past,high,risks,fixed_net,delta=[],[],[],[],[],[],[]
sums={n:[[] for _ in names] for n in [5,50]}
for i,(e,m,p) in enumerate(zip(events,market,prices)):
    code=str(e[0])
    assert int(code)==m[0]==p[0]
    red=sorted(e[1])
    win=set(red)
    blue=e[2]
    _,sales,c1,c2=m
    if code=='2019026':
        sales,c1,c2=349411720,10,105
    _,first,second=p
    aa,bb=payout(first,c1),payout(second,c2)
    g=(aa/(5*space),3*bb/space)
    extra=58500*15*5/space if '2026014'<=code<='2026075' else 0
    if i>=817:
        if (i-817)%60==0:
            coef=fit(moments)
        recent=sorted(past[-720:],reverse=True)[:180]
        pairs=Counter(t for _,_,v in recent for t in combinations(v,2))
        triples=Counter(t for _,_,v in recent for t in combinations(v,3))
        pool=groups(key(red)%(N//16))
        w=[16//len(v) if red in v else 0 for v in pool]
        center=list(map(fmean,zip(*values[-180:])))
        estimate=[[c+z*(x-c) for x,c in zip(g,center)] for z in w]
        if 1201<=i<=3540:
            j=i-1201
            line=history[j]
            assert line[0]==code and list(map(int,line[1:6]))==[1+j//180,pool[0].index(red)+1,c1,c2,second]
            gate=window(series)
            actual=[*g]
            for k in range(5):
                actual.extend([w[k],*estimate[k],sum(estimate[k])+base+extra,*gate[k]])
            actual.extend(gate[-1])
            assert len(line)==6+len(actual)
            for x,y in zip(line[6:],actual):
                close(x,y)
            delta.append(sum(estimate[3])-sum(estimate[1]))
            risks.append((w,(first or 0,second),(aa/5,bb/5)))
            fixed_net.append(base+extra)
            audit_tickets(j)
        series.append(list(map(sum,estimate)))
    values.append(g)
    past.append((aa+15*bb,i,red))
    x=features(red,prev)
    y=math.log((c1+c2+.5)*2*N/sales)
    for a,v in enumerate(x):
        for b,z in enumerate(x+[y]):
            moments[a][b]+=v*z
    prev=win

assert high==[('2013036',50,4,41,[4,5,9,27,29,31],6,2)]
extra=0
for k,part in zip(names+['ideal'],window(series)):
    d=r['decisions'][k]
    assert not d['positive']
    for x,y in zip(d['next']['net'],part):
        close(x,y)
    assert d['next']['bonusNeeded']==math.ceil(-min(part)*space/1043640)
for n in sums:
    for k,name in enumerate(names):
        t=sums[n][k]
        s=r['trials'][str(n)][name]
        assert [sum(x>0 for x,b,f,v in t),sum(x>=2*n for x,b,f,v in t),sum(x>2*n for x,b,f,v in t),
                sum(v for x,b,f,v in t),sum(x+b-2*n for x,b,f,v in t),sum(f-2*n for x,b,f,v in t)]==[
                    s[z] for z in ('hit','paid','profit','five','net','fixedNet')]
for tag,n in [('full',2340),('recent',360)]:
    for cap in [4,8,16]:
        close(r[tag][str(cap)],ideal([x[0] for x in series[-n-2:-2]],cap)+fmean(fixed_net[-n:]))
    close(r[tag]['optimistic'],ideal([(1e7+15*x[1][1])/space for x in risks[-n:]],8)+fmean(fixed_net[-n:]))
close(r['main']['gain'],fmean(delta))
blocks=[fmean(delta[i:i+180]) for i in range(0,len(delta),180)]
assert sum(abs(sum(x*y for x,y in zip(blocks,z)))+1e-12>=abs(sum(blocks)) for z in product([1,-1],repeat=13))==r['main']['extreme']
for t in r['power'].values():
    def tail(k,p):
        return sum(math.comb(180,j)*p**j*(1-p)**(180-j) for j in range(k,181))
    assert tail(t['need'],t['p']) < .05/12 <= tail(t['need']-1,t['p'])
    close(t['power'],tail(t['need'],t['rate']))
check_gap()
print('V16.15 独立复核通过 · 五种方法逐票核奖、配对增量、双窗口、经验分布上限及浮动奖缺口')
