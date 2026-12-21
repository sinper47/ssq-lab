"""Independent combinatorial average, ledger checks and post-hoc stability bounds."""
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path
import csv
import json
import math
import statistics
import sys

root = Path(__file__).resolve().parent

def read(name):
    return json.loads((root / (name+'.json')).read_text(encoding='utf8'))

def table(name):
    with (root/(name+'.csv')).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[1:]

def close(a,b,eps=2e-6):
    assert abs(float(a)-b) < eps, (a,b)

def unpack(s):
    return [[int(s[j:j+2]) for j in range(i,i+14,2)] for i in range(0,70,14)]

def perm(code,n,salt):
    x = int(code)^salt
    a = list(range(1,n+1))
    for j in range(n-1,0,-1):
        x ^= (x<<13)&0xffffffff
        x ^= x>>17
        x ^= (x<<5)&0xffffffff
        k = x*(j+1)//2**32
        a[k],a[j] = a[j],a[k]
    return a

def forms(n):
    if n == 5:
        a = [(tuple(range(i,i+6)),i//12) for i in range(0,30,6)]
        return a,a[:1]+[((0,7,8,9,10,11),0)]+a[2:]
    used = [0,0]
    a = []
    for j,width in enumerate([20]+[2]*15):
        side = int(used[0]>used[1])
        for _ in range(width):
            a.append((tuple((used[side]+(1-2*side)*i)%31 for i in (0,1,3,8,12,18)),j))
            used[side] += 1
    b = a[:]
    for i in (0,1,6,7,10,11):
        b[i] = (tuple(k+13 if k==18+i%2 else k for k in a[i][0]),0)
    return a,b

# Reverse the view: distribute the draw's winning labels among all positions.
# Count allocations that land exactly j labels inside this ticket.
@lru_cache(None)
def pmf(pattern):
    counts = [1]
    denom = 1
    for size,wins,take in pattern:
        weights = [math.comb(take,k)*math.comb(size-take,wins-k) if k<=wins else 0 for k in range(take+1)]
        denom *= math.comb(size,wins)
        c = [0]*(len(counts)+take)
        for a,x in enumerate(counts):
            for b,y in enumerate(weights):
                c[a+b] += x*y
        counts = c
    assert len(counts)==7 and sum(counts)==denom
    return [v/denom for v in counts]

modes = ['original','red','blue','both']
arms = ['base','test','dynamic']
def day(info,q):
    order,blue,rc,bc,r,b,special = info
    sizes = Counter(rc.values())
    won = Counter(rc[x] for x in r)
    blue_size = sum(bc[x]==bc[b] for x in blue)
    out = [[0.]*7 for _ in modes]
    for slots,j in q:
        pattern = Counter(rc[order[i]] for i in slots)
        mixed = pmf(tuple(sorted((sizes[v],won[v],t) for v,t in pattern.items())))
        hits = sum(order[i] in r for i in slots)
        raw = [0]*7
        raw[hits] = 1
        for i,z in enumerate(out):
            p = mixed if i%2 else raw
            v = (bc[blue[j]]==bc[b])/blue_size if i>=2 else int(blue[j]==b)
            z[0] += p[6]*v
            z[1] += p[6]*(1-v)
            z[2] += p[5]*v
            z[3] += p[4]*v+p[5]*(1-v)
            z[4] += p[3]*v+p[4]*(1-v)
            z[5] += sum(p[:3])*v
            z[6] += p[3]*(1-v)*special
    return out

def fixed(z):
    return sum(x*y for x,y in zip(z[2:],(3000,200,10,5,5)))

def totals(z,pr):
    return fixed(z),z[0]*(pr[0] or 0)+z[1]*pr[1]

def sensitivity(n,days):
    # Upper bound the fixed payout MGF separately on third, fourth and all smaller outcomes.
    # Third and fourth are mutually exclusive across each group by construction.
    count = len(days)
    cost = count*2*n
    u = sum(fixed(z) for z,pr in days)
    p3,p4 = [sum(z[j] for z,pr in days) for j in (2,3)]
    remainder = u-3000*p3-200*p4
    def log_bound(t):
        rare = max(0,10*(n-1)) if t>0 else 0
        bump = (remainder*math.expm1(t*10*n)/(10*n)
                + p3*math.expm1(t*(3000+rare)) + p4*math.expm1(t*(200+rare)))
        return count*math.log1p(bump/count)
    eps = .0001
    grid = [i/1000000 for i in range(1,5001)]
    upper = math.ceil(min((log_bound(t)-math.log(eps))/t for t in grid))
    lower = max(0,math.floor(max((log_bound(-t)-math.log(eps))/-t for t in grid)))
    only = math.exp(min(log_bound(t)-t*cost for t in grid))
    # One floating payout at most on a date. No independence of fixed vs floating is needed.
    zero = 1.
    one = 0.
    no_sufficient = 1.
    for z,pr in days:
        p = z[0]+z[1]
        small = sum(x for x,v in zip(z,pr) if (v or 0)<=cost-upper)
        high = sum(x for x,v in zip(z,pr) if (v or 0)>cost-lower)
        zero,one = zero*(1-p),one*(1-p)+zero*small
        no_sufficient *= 1-high
    once = 0.
    none = 1.
    for z,pr in days:
        p = z[0]+z[1]
        none,once = none*(1-p),once*(1-p)+none*p
    assert lower<upper<cost
    return dict(fixedLow=lower,fixedHigh=upper,fixedTail=only,
                positiveLow=max(0,1-no_sufficient-eps),positiveHigh=min(1,1-zero-one+eps),
                noMaxHigh=min(1,1-none-once+only))

def verify():
    result = read('tie-results')
    ledger = table('tie-history')
    assert len(ledger)==4680
    prices = {str(c):(a,b) for c,a,b in read('prices')}
    draws = {str(c):(set(r),b) for c,r,b,*_ in read('../research/v11/events')}
    series = [table(name) for name in ('focus','../v13/results','history')]
    assert all(len(a)==2724 for a in series)
    shapes = {n:forms(n) for n in (5,50)}
    daily,delta,blocks = defaultdict(list),defaultdict(list),defaultdict(lambda:[0.]*13)
    switches = Counter()
    for i,(f,p,h) in enumerate(zip(*series)):
        code = f[0]
        assert p[0]==h[0]==code
        r,b = draws[code]
        groups = [t for s in [f[1],f[2],p[7],h[2],f[3]] for t in unpack(s)]
        rc = Counter({x:0 for x in range(1,34)})
        rc.update(x for t in groups for x in t[:6])
        bc = Counter(t[6] for t in groups)
        order = sorted(perm(code,33,0x312eee63),key=lambda x:-rc[x])
        blue = sorted(perm(code,16,0x51a09fb2),key=lambda x:-bc[x])
        info = order,blue,rc,bc,r,b,'2026014'<=code<='2026075'
        for j,n in enumerate((5,50)):
            if i>=384:
                diffs = [sum(delta[n][k:k+60]) for k in (i-180,i-120,i-60)]
                use = int(min(diffs)>.01)
                switches[str(n)] += use
            v = [day(info,q) for q in shapes[n]]
            delta[n].append(fixed(v[1][3])-fixed(v[0][3]))
            if i<384:
                continue
            row = ledger[(i-384)*2+j]
            assert row[:3]==[code,str(n),arms[use]]
            a,c = [z[3] for z in v]
            pr = prices[code]
            vals = [*diffs,fixed(a),fixed(c),totals(a,pr)[1],totals(c,pr)[1],a[0],c[0],a[1],c[1]]
            orig = v[use][0]
            vals += [sum(totals(orig,pr))-orig[-1]*5,orig[-1]*5,int(sum(orig[:3])>0 or any(
                len(set(order[k] for k in slots)&r)>=5 for slots,_ in shapes[n][use])),orig[0],orig[1]]
            assert len(row)==3+len(vals)
            for field,value in zip(row[3:],vals):
                close(field,value,1e-7)
            for arm,x in zip(arms,[*v,v[use]]):
                for mode,z in zip(modes,x):
                    daily[n,arm,mode].append((z,pr))
                blocks[n,arm][(i-384)//180] += fixed(x[3])-2*n
    assert dict(switches)==result['chosen']
    output = {}
    for n in (5,50):
        t = output[n] = {}
        for k in arms:
            for mode in modes:
                z = daily[n,k,mode]
                ref = result['exact'][str(n)][k][mode]
                for j,field in enumerate(('first','second','third','fourth','fifth','sixth','fu')):
                    close(ref[field],sum(x[j] for x,pr in z))
                close(ref['net'],sum(sum(totals(x,pr)) for x,pr in z)-4680*n)
                if mode=='both':
                    for a,b in zip(ref['blocks'],blocks[n,k]):
                        close(a,b)
            t[k] = sensitivity(n,daily[n,k,'both'])
        choices = list(zip(daily[n,'base','both'],daily[n,'test','both']))
        t['oracleNet'] = sum(max(sum(totals(x,pr)) for x,pr in pair) for pair in choices)-4680*n
        t['oracle10m'] = sum(max(sum(totals(x,pr))+x[0]*1e7*(pr[0] is None) for x,pr in pair) for pair in choices)-4680*n
        t['oracleFixed'] = sum(max(fixed(x) for x,pr in pair) for pair in choices)-4680*n
    runs = defaultdict(list)
    for row in table('tie-runs'):
        index,n,k = int(row[0]),int(row[1]),row[2]
        assert n in shapes and k in arms and index==len(runs[n,k])+1
        assert int(row[9])+int(row[10])-4680*n == int(row[12])
        assert int(row[12])+10000000*int(row[14])==int(row[15])
        assert (row[-1]=='true') == (min(float(row[i]) for i in (12,13,16,18))>0 and int(row[17])>=7)
        runs[n,k].append(row)
    for n in shapes:
        for k in arms:
            rows = runs[n,k]
            assert len(rows)==1000
            ref = result['random'][str(n)][k]
            for j,key in [(11,'fixedNet'),(12,'net'),(13,'taxNet')]:
                v = sorted(float(r[j]) for r in rows)
                for field,val in zip(['lo','median','hi','mean'],(v[49],statistics.median(v),v[949],statistics.mean(v))):
                    close(ref[key][field],val)
            for j,key in [(11,'fixedPositive'),(12,'positive'),(13,'taxPositive'),(15,'positive10m'),(16,'noMaxPositive')]:
                assert ref[key]==sum(float(r[j])>0 for r in rows)
            assert ref['stress']==sum(r[-1]=='true' for r in rows)
    return output

if __name__=='__main__':
    data = verify()
    if sys.argv[1:]==['--write']:
        with (root/'tie-bounds.json').open('x',encoding='utf8') as out:
            json.dump(data,out,indent=2)
            out.write('\n')
    else:
        assert not sys.argv[1:]
        prior = read('tie-bounds')
        for n,t in data.items():
            for k,v in t.items():
                if isinstance(v,dict):
                    for field,x in v.items():
                        assert math.isclose(prior[str(n)][k][field],x,rel_tol=1e-8,abs_tol=1e-12)
                else:
                    close(prior[str(n)][k],v)
    print('V16.10 · 独立组合计数、4680 条决策、6000 组回放摘要和概率界核验通过')
