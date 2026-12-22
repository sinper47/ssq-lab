"""Verify heat effects and calendars from archived ranks, tickets and raw market files."""
import csv
import json
import math
from collections import defaultdict
from itertools import product
from pathlib import Path
from statistics import fmean, variance

root=Path(__file__).resolve().parent
def read(key):
    return json.loads((root/(key+'.json')).read_text(encoding='utf8'))

def table(key):
    with (root/(key+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]

def close(x,y):
    assert math.isclose(float(x),float(y),rel_tol=1e-10,abs_tol=1e-8),(x,y)

def taxed(x):
    return x*4/5 if x>10000 else x

def share(unit,count):
    return taxed((unit or 0)*count//(count+1))

r,s=read('heat-results'),read('heat-random')
rows=table('heat-history')
# J2 ranks and every grade are rebuilt by pairs-verify.py immediately before this check.
prior=table('pairs-history')
tickets=table('pairs-tickets')
assert len(rows)==len(prior)==2340 and len(tickets)==4680
pool=table('value-pools')
balances=[int(y) for _,y in pool]
promo={a[0]:list(map(int,a[1:8])) for a in table('value-promo')}
market={str(v[0]):v[1:] for v in read('joint-market')}
market['2019026']=[349411720,10,105]
price={str(v[0]):v[1:] for v in read('prices')}
space=math.comb(33,6)*16
six=5*1043640/space
special=5*58500*15/space
base=(162*3000+7695*200+137475*10+1043640*5)/space-2
awards=[]
data=[]
fu=False
fund=840000000
second=360000000
def prices(code):
    sales,c1,c2=market[code]
    a,b=price[code]
    return dict(c1=c1,c2=c2,adjA=share(a,c1),adjB=share(b,c2),postedA=a if c1 else None,postedB=b,
                fillA=share(a,c1) if c1 else 8000000,density=(c1+c2)*2*(space//16)/sales)

for i,(code,_) in enumerate(pool):
    if i<384:
        continue
    previous=balances[i-1]
    cutoff=sorted(balances[i-181:i-1])[134]
    high=previous>cutoff
    fu=code>='2026014' and previous>=(300000000 if fu else 1500000000)
    active=code>='2026128' and fund>0
    regime='fu' if fu else 'promo' if active else 'other'
    z=m=0
    estimate=0
    if active:
        c,b,_,h,u,k,unit=promo[code]
        assert unit==5
        if second:
            assert h>0
            m=fmean(awards) if awards else 0
            estimate=m+six if awards else None
            pay=max(0,min(5000000,20000000//(h+1),(70000000-(c+1)*b)//(h+1)))
            diluted=b*c//(c+1)
            z=15*(taxed(diluted+pay)-taxed(diluted))/space
            second-=20000000
            fund+=20000000-h*u
            awards.append(z)
        else:
            assert h==0
            estimate=six
        fund-=unit*k
    j=i-384
    if j>=2340:
        continue
    line,old=rows[j],prior[j]
    assert line[0]==old[0]==code and int(line[1])==j//180+1
    rank=int(old[2])
    tier='cold' if rank<=4 else 'hot' if rank>12 else 'middle'
    assert line[2:4]==[str(rank),tier] and line[7]==regime
    assert list(map(int,line[4:7]))==[previous,cutoff,high]
    assert list(map(int,line[8:10]))==[high or fu,high or fu or active]
    d=prices(code)
    assert list(map(int,line[10:12]))==[d['c1'],d['c2']]
    assert (int(line[12]) if line[12] else None)==d['postedA']
    for v,x in zip(line[13:18],[d['postedB'],d['adjA'],d['adjB'],special*fu,z]):
        close(v,x)
    d.update(code=code,segment=j//180,tier=tier,regime=regime,poolGroup=int(previous>=1e8)+int(previous>=15e8),
             high=high,fu=special*fu,active=active)
    for k,ix,col in [('uniform',8,18),('low',14,22)]:
        w=1 if k=='uniform' else 4*int(tier=='cold')
        one,two=map(float,old[ix+1:ix+3])
        net=base+d['fu']+one+two
        worst=min(map(float,old[ix+4:ix+6]))
        eligible=net+six*active+m+w*(z-m)
        raw=base+d['fu']+w*(d['adjA']+15*d['adjB'])/space
        for x,y in zip(line[col:col+3],[net,eligible,worst]):
            close(x,y)
        if estimate is None:
            assert not line[col+3]
        else:
            close(line[col+3],estimate)
        d[k]=dict(first=one,second=two,net=net,worst=worst,eligible=eligible,raw=raw,
                  rawEligible=raw+six*active+w*z,sixth=six*active,bonus=m+w*(z-m),
                  eligibleWorst=worst+estimate if estimate is not None else None)
    data.append(d)
assert r['next']['pool']==balances[-1] and r['next']['dates']['50']['threshold']==sorted(balances[-181:-1])[134]
assert r['next']['promo']==dict(left=fund,bonus=second,share=0) and len(awards)==18
for k in ['uniform','low']:
    g=r['gates'][k]
    for label,key in [('positive','worst'),('eligible','eligibleWorst')]:
        valid=[d for d in data if d[k][key] is not None]
        assert g[label]==[d['code'] for d in valid if d[k][key]>0]
        close(g['best' if label=='positive' else 'eligibleBest']['net'],max(d[k][key] for d in valid))
    assert g['unknown']==[d['code'] for d in data if d[k]['eligibleWorst'] is None]

for tier,basic in r['heat']['basic'].items():
    a=[x for x in data if x['tier']==tier]
    assert len(a)==basic['n'] and sum(x['c1']==0 for x in a)==basic['missing']
    for key in basic.keys()-{'n','missing'}:
        close(basic[key],fmean(x[key] for x in a if x[key] is not None))

# Fixed-effects regression via within-stratum demeaning of the cold indicator.
for arm,field in [('main','poolGroup'),('relativePool','high'),('sensitivity','poolGroup')]:
    for key,out in r['heat'][arm].items():
        cells=defaultdict(list)
        for t in data:
            if t['tier']!='middle' and t[key] is not None:
                cells[t['segment'],t[field],t['regime']].append((int(t['tier']=='cold'),t[key]))
        num,den=[0.]*13,[0.]*13
        for (seg,_,_),values in cells.items():
            xbar,ybar=map(fmean,zip(*values))
            for x,y in values:
                num[seg]+=(x-xbar)*(y-ybar)
                den[seg]+=(x-xbar)**2
        close(sum(num)/sum(den),out['estimate'])
        close(sum(num[-2:])/sum(den[-2:]),out['latest'])
        assert sum(t>0 for t in num)==out['positive']
        for x,y,z in zip(num,den,out['byBlock']):
            close(x/y,z)
        if arm=='main':
            extreme=sum(abs(sum(a*b for a,b in zip(num,sign)))+1e-6>=abs(sum(num)) for sign in product([-1,1],repeat=13))
            close(min(1,2*extreme/8192),out['adjusted'])
            close(sum(num[:-1])/sum(den[:-1]),s['earlyHeat'][key]['estimate'])

def included(t,n,k):
    special=bool(t['fu']) or (n==50 and t['active'])
    return dict(union=special or t['high'],policy=special,both=special and t['high'],high=t['high'],
                onlyHigh=t['high'] and not special,fu=bool(t['fu']),promo=n==50 and t['active'])[k]

for off,n in enumerate([5,50]):
    for k,m in [('uniform',2),('low',8)]:
        for mode,row in r['timing'][str(n)][k].items():
            ids=[j for j,t in enumerate(data) if included(t,n,mode)]
            if not ids:
                assert row is None
                continue
            counts=[sum(j//180==i for j in ids) for i in range(13)]
            assert counts==row['counts'] and len(ids)==row['n']
            logs=[]
            for j,t in enumerate(data):
                l=tickets[2*j+off]
                assert l[:2]==[t['code'],str(n)]
                regular,extra,five=map(int,l[m+1:m+4])
                logs.append(dict(regular=regular,fu=extra,five=five,hit=regular>0,paid=regular>=2*n,profit=regular>2*n,
                                 first='1' in l[m],second='2' in l[m],stake=2*n,net=regular+extra-2*n,after=taxed(regular+extra)-2*n))
            for key,v in row['replay'].items():
                close(v,sum(logs[j][key] for j in ids))
            for label,b in list(row['changes'].items())+[('replay',None)]:
                prop=label if n==50 else {'eligible':'net','rawEligible':'raw'}.get(label,label)
                if prop=='replay':
                    values=[x['net'] for x in logs]
                elif prop=='fu':
                    values=[t['fu'] for t in data]
                elif n==5 and prop in ('sixth','bonus'):
                    values=[0]*len(data)
                else:
                    values=[t[k][prop] for t in data]
                denom=1 if label=='replay' else len(ids)
                selected=math.fsum(values[j] for j in ids)/denom
                random=math.fsum(v*counts[j//180]/180 for j,v in enumerate(values))/denom
                if b:
                    close(selected,b['selected'])
                    close(random,b['random'])
                    close(selected-random,b['gain'])
                if k=='low' and mode=='union' and label in ('net','eligible','replay'):
                    v=s['summaries'][str(n)]['all'][label]
                    close(v['exact'],random)
                    close(v['selected'],selected)
                    var=sum(c*(1-c/180)*variance(values[i*180:i*180+180]) for i,c in enumerate(counts))
                    close(v['sd'],math.sqrt(var)/denom)
print('V16.16 独立复核通过 · 层内去均值回归、两档活动递推、同期核奖与随机选日均值和方差')
