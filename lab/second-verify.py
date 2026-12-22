"""Audit phase 17 with exact integer cash flows; previous verifier reconstructs J2 ranks."""
import csv
import json
import math
from fractions import Fraction
from itertools import product
from pathlib import Path
from statistics import fmean

root=Path(__file__).resolve().parent
def read(key):
    return json.loads((root/(key+'.json')).read_text(encoding='utf8'))

def table(key):
    with (root/(key+'.csv')).open(encoding='utf-8-sig') as f:
        return list(csv.reader(f))[1:]

def close(a,b):
    assert math.isclose(float(a),float(b),abs_tol=1e-8,rel_tol=1e-10),(a,b)

N=math.comb(33,6)*16
six=1043640
fixed=3000*162+200*7695+10*137475+5*six
def money(x,n):
    z=(x or 0)*n//(n+1)
    return z*(4 if z>10000 else 5)

def threshold(net,weight,offset=0,q=Fraction(1),fee=Fraction(0)):
    if not q:
        return None
    gap=(fee-net)*N/q-offset
    minimum=max(0,gap//weight+1)
    assert minimum*weight>gap and (minimum==0 or (minimum-1)*weight<=gap)
    return minimum

market=read('joint-market')
prices=read('prices')
events=read('../research/v11/events')
cloud=read('../cloud')
for code in ('2026145','2026146'):
    d=next(t for t in cloud['draws'] if t['code']==code)
    events.append([code,d['red'],d['blue']])
lock=next(t['market'] for t in cloud['release13']['locks'] if t['source']=='2026146')
market.append([2026146,lock[0],*lock[2:]])
prices.append([2026146,*[cloud['frozen']['prices']['2026146'][k] for k in ('p1m','p2m')]])
assert len(events)==len(market)==len(prices)==3543
for row in market:
    if row[0]==2019026:
        row[1:]=[349411720,10,105]
heat=table('heat-history')
r=read('second-results')
history,bonus=table('second-history'),table('second-bonus')
campaign=table('value-promo')
assert len(bonus)==len(campaign)==19 and len(history)==len(heat)==2340
units=[]
for (_,_,c1,c2),(_,a,b) in zip(market,prices):
    units.append((money(a,c1),15*money(b,c2)))
samples=[]
values=[]
for j,line in enumerate(history):
    i=1201+j
    code=heat[j][0]
    assert line[0]==code==str(market[i][0])==str(prices[i][0])==str(events[i][0])
    sale=market[i-1][1]
    window=sorted(t[1] for t in market[i-181:i-1])
    bucket='salesLow' if sale<=window[44] else 'salesHigh' if sale>window[134] else 'salesMid'
    assert list(map(int,line[1:5]))==[j//180+1,sale,window[44],window[134]]
    assert line[5:8]==[bucket,'poolHigh' if int(heat[j][6]) else 'poolRest',heat[j][7]]
    rank=int(heat[j][2])
    assert rank==int(line[8])
    w=4*int(rank<=4)
    first,second=units[i]
    ma,mb=map(sum,zip(*units[i-180:i]))
    diff=(w-1)*(180*second-mb)
    centered=180*w*(first+second)+(1-w)*(ma+mb)
    values.append((centered,180*(first+second)))
    base=Fraction(fixed-2*N+(58500*15*5 if line[7]=='fu' else 0),N)
    check=[second/75,diff/(900*N),(w-1)*second/(5*N),base+Fraction(centered,900*N),base+Fraction(first+second,5*N)]
    for a,b in zip(line[9:14],check):
        close(a,b)
    red=set(events[i][1])
    flags=[max(red)>31,len(red & {x+1 for x in red})>1,bool(red & set(events[i-1][1])),
           len({x%10 for x in red})<6,len({(x-1)//11 for x in red})==3,abs(sum(x%2 for x in red)-3)>1]
    assert list(map(int,line[14:]))==flags
    samples.append((line[5:8],diff,check,flags,j//180))

for k,v in r['markets'].items():
    a=[x for x in samples if k in x[0]]
    assert len(a)==v['n']
    amounts=[sum(x[1] for x in a if x[4]==j) for j in range(13) if any(x[4]==j for x in a)]
    assert v['positive']==sum(x>0 for x in amounts)
    close(sum(amounts)/(len(a)*900*N),v['effect'])
    for z,col in [('raw',2),('net',3),('uniform',4)]:
        close(fmean(x[2][col] for x in a),v[z])
    hits=sum(abs(sum(x*y for x,y in zip(amounts,sign)))>=abs(sum(amounts)) for sign in product([-1,1],repeat=len(amounts)))
    close(v['p8'],min(1,8*hits/2**len(amounts)))
    if len(amounts)>1:
        close(v['worst'],min(fmean(x[2][1] for x in a if x[4]!=block) for block in set(x[4] for x in a)))
for j,key in enumerate(('over31','adjacent','repeat','sameTail','zones','parity')):
    def effect(a):
        return fmean(t[2][0] for t in a if t[3][j])-fmean(t[2][0] for t in a if not t[3][j])
    v=r['features'][key]
    close(effect(samples),v['gap'])
    for group,gap in v['sales'].items():
        close(effect([x for x in samples if group in x[0]]),gap)
    for i,gap in enumerate(v['blocks']):
        close(effect(samples[180*i:180*(i+1)]),gap)

def windows(values,col):
    return [Fraction(sum(row[col] for row in part),900*N*180)+Fraction(fixed-2*N,N)
            for part in (values[-360:-180],values[-180:])]
# The last J2 fit is reused through issue 146. The 145/146 ranks only roll
# the next two estimates forward and are excluded from the segment analysis.
def features(r,prev):
    gaps=[b-a for a,b in zip(r,r[1:])]
    n=len(set(r)&set(prev))
    return [1,(sum(r)-102)/20,abs(sum(r)-102)/20,abs(sum(x%2 for x in r)-3),
            sum(x>31 for x in r),sum(x<=12 for x in r)-2,n,int(n==0),sum(x in (7,8) for x in r),
            gaps.count(1),int(gaps.count(1)>1),max(gaps)/6,int(len({(x-1)//11 for x in r})==3),
            6-len({x%10 for x in r}),(r[-1]-r[0]-24)/6,int(r[0]==1),int(r[-1]==33)]

def unrank(value):
    out=[]
    for j in range(6,0,-1):
        x=32
        while math.comb(x,j)>value:
            x-=1
        out.append(x+1)
        value-=math.comb(x,j)
    return out[::-1]

def fit(n):
    a=[[40. if i==j and i else 0. for j in range(18)] for i in range(17)]
    for i in range(n):
        x=features(sorted(events[i][1]),events[i-1][1] if i else [])
        _,sales,c1,c2=market[i]
        y=math.log((c1+c2+.5)*2*math.comb(33,6)/sales)
        for row,mul in zip(a,x):
            for j,v in enumerate(x+[y]):
                row[j]+=mul*v
    for j in range(17):
        pivot=a[j][j]
        a[j]=[x/pivot for x in a[j]]
        for k in range(17):
            if k!=j:
                a[k]=[x-a[k][j]*y for x,y in zip(a[k],a[j])]
    return [row[-1] for row in a]
coef=fit(817+(3541-817)//60*60)
for i in (3541,3542):
    red=sorted(events[i][1])
    rid=sum(math.comb(x-1,j) for j,x in enumerate(red,1))
    def score(n):
        f=features(unrank(n),events[i-1][1])
        return math.floor(sum(x*y for x,y in zip(coef,f))*1e8+.5)
    w=4*int(sorted(range(rid%69223,1107568,69223),key=score).index(rid)<4)
    prior=sum(map(sum,units[i-180:i]))
    g=180*sum(units[i])
    values.append((w*g+(1-w)*prior,g))

awards=[]
for j,(data,out) in enumerate(zip(campaign,bonus)):
    code=data[0]
    i=3524+j
    assert code==out[0]==str(market[i][0])
    c,b,_,h,u,k,l=map(int,data[1:8])
    assert l==5 and b*c//(c+1)>10000
    net=min(windows(values[:i-1201],0))
    close(net,out[1])
    want=threshold(net,12,5*six)
    room=70000000-(c+1)*b
    if h:
        shared=min(5000000,20000000//(h+1),room//(h+1))
        if awards:
            close(net+Fraction(5*six,N)+Fraction(sum(awards)*12,N*len(awards)),out[2])
        else:
            assert out[2]==''
        awards.append(shared)
        assert list(map(int,out[7:10]))==[room,(h+1)*want,min(room,20000000)//want]
    else:
        shared=0
        close(net+Fraction(5*six,N),out[2])
        assert out[7:10]==['','','']
    assert list(map(int,out[3:7]))==[h,u,shared,want]
    for col,amount in [(10,u),(11,shared)]:
        close(net+Fraction(six*5+12*amount,N),out[col])
    need=threshold(net,six,12*shared)
    assert list(map(int,out[12:]))==[need,k,k*5,k*need]
assert len(awards)==18
for col,name in enumerate(('low','uniform')):
    expected=windows(values,col)
    case=r['next']['cases'][name]
    for x,y in zip(expected,case['estimates']):
        close(x,y)
    for k,sc in case['scenarios'].items():
        q={'none':0,'half':Fraction(1,2)}.get(k,1)
        fee=Fraction(1,100) if k=='fee' else 0
        for label,amount in [('withSix',5),('withoutSix',0)]:
            z=sc[label]
            assert z['needB']==threshold(min(expected),12,six*amount,q,fee)
            assert z['needL']==threshold(min(expected),six,0,q,fee)
            close(z['net'],min(expected)-fee+Fraction(six*amount,N)*q)
print('V16.17 独立复核通过 · 8 个环境、6 项特征、18 期实际派发、146 期及 147 期有理数门槛')
