"""Rebuild the red signal, rolling demand regression and settlements independently."""
from collections import Counter
import csv
import io
import sys
import json
import math
from pathlib import Path
from statistics import fmean

root = Path(__file__).resolve().parent

def data(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf8'))

def table(name):
    with (root/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]

def close(x,y,eps=1e-7):
    assert abs(float(x)-y)<eps, (x,y)

def unpack(q):
    a = [int(q[i:i+2]) for i in range(0,70,2)]
    return [tuple(a[i:i+7]) for i in range(0,35,7)]

def order(code,counts,n,variant=0):
    x = (int(code) ^ (0x312eee63 if n==33 else 0x51a09fb2) ^ (variant*0x9e3779b9)) & 0xffffffff
    a = list(range(1,n+1))
    for j in range(n-1,0,-1):
        x ^= (x<<13)&0xffffffff
        x ^= x>>17
        x ^= (x<<5)&0xffffffff
        k = x*(j+1)//2**32
        a[k],a[j] = a[j],a[k]
    return sorted(a,key=lambda v:-counts[v])

def votes(groups):
    c = Counter(v for q in groups for ticket in q for v in ticket[:6])
    freq = Counter(c[i] for i in range(1,34))
    threshold = sorted((c[i] for i in range(1,34)),reverse=True)[5]
    frac = (6-sum(v for k,v in freq.items() if k>threshold))/freq[threshold]
    top = [0 if c[i]<threshold else frac if c[i]==threshold else 1 for i in range(1,34)]
    return c,top

def signal(c,top,size,r):
    # Newton identities give the same normalizer without using the model's polynomial update.
    w = [1+.25*(c[i]/size-30/33) for i in range(1,34)]
    p = [sum(x**k for x in w) for k in range(7)]
    e = [1]
    for k in range(1,7):
        e.append(sum((-1)**(j-1)*e[k-j]*p[j] for j in range(1,k+1))/k)
    return sum(top[i-1] for i in r),math.log(math.prod(w[i-1] for i in r)*math.comb(33,6)/e[6])

def tickets(n,r,b):
    if n==5:
        return [(set(r[i:i+6]),b[i//12]) for i in range(0,30,6)]
    q,used = [],[0,0]
    for colour,k in zip(b,[20]+[2]*15):
        side = int(used[0]>used[1])
        for _ in range(k):
            slots = {(used[side]+(1-2*side)*v)%31 for v in [0,1,3,8,12,18]}
            i = len(q)
            if i in (0,1,6,7,10,11):
                slots.remove(18+i%2)
                slots.add(31+i%2)
            q.append(({r[v] for v in slots},colour))
            used[side] += 1
    return q

def grade(q,r,b,active,pr):
    matches = [(len(nums&r),colour==b) for nums,colour in q]
    levels = [((6,6,6,5,4,3,1) if blue else (0,0,0,0,5,4,2))[k] for k,blue in matches]
    award = [0,*pr,3000,200,10,5]
    return [str(sum(award[l] for l in levels)),str(5*matches.count((3,False))*active),
            str(int(max(matches)[0]>=5)),'L'+''.join(map(str,levels))]

def features(r,prev):
    gaps = [b-a for a,b in zip(r,r[1:])]
    adj = gaps.count(1)
    rep = len(set(r)&set(prev))
    return [1,(sum(r)-102)/20,abs(sum(r)-102)/20,abs(sum(x%2 for x in r)-3),sum(x>31 for x in r),
            sum(x<=12 for x in r)-2,rep,rep==0,len(set(r)&{7,8}),adj,adj>=2,max(gaps)/6,
            len({(x-1)//11 for x in r})==3,6-len({x%10 for x in r}),(r[5]-r[0]-24)/6,r[0]==1,r[5]==33]

def solve(xx):
    # Gaussian elimination with back substitution.
    a = [row[:] for row in xx]
    n = len(a)
    for j in range(n):
        for i in range(j+1,n):
            ratio = a[i][j]/a[j][j]
            for k in range(j,n+1):
                a[i][k] -= ratio*a[j][k]
    out = [0]*n
    for i in reversed(range(n)):
        out[i] = (a[i][n]-sum(a[i][j]*out[j] for j in range(i+1,n)))/a[i][i]
    return out

def quantile(x,p):
    return sorted(x)[math.ceil(len(x)*p)-1]

def check_demand():
    past,prev = [],[]
    moments = [[40 if i==j and i else 0 for j in range(18)] for i in range(17)]
    for i,((code,r,_,*rest),(issue,sales,c1,c2)) in enumerate(zip(events,market)):
        code = str(code)
        assert int(code)==issue
        x = features(sorted(r),prev)
        if i>=817:
            if (i-817)%60==0:
                coef = solve(moments)
            z = sum(v*w for v,w in zip(x,coef))
            a,b = prices[code]
            da = (a or 0)*c1//(c1+1)
            db = b*c2//(c2+1)
            active = '2026014'<=code<='2026075'
            if i>=1201:
                row = hist[i-1201]
                assert row[0]==code
                close(row[9],z)
                close(row[11],(c1+c2)*2*1107568/sales)
                window = past[-360:]
                scores = [t[0] for t in window]
                assert row[10]==('low' if z<=quantile(scores,.25) else 'high' if z>=quantile(scores,.75) else 'mid')
                close(row[12],fmean(t[1] for t in window))
                assert [int(row[j]) for j in (15,17,19)]==[b,da,db]
                plain = [t for t in window if not t[2]]
                mx = fmean(math.exp(-t[0]) for t in plain)
                my = fmean(t[1] for t in plain)
                cov = sum((math.exp(-t[0])-mx)*(t[1]-my) for t in plain)
                slope = max(0,cov/sum((math.exp(-t[0])-mx)**2 for t in plain))
                lo,hi = min(t[0] for t in plain),max(t[0] for t in plain)
                def raw(v):
                    return max(6000,my+slope*(math.exp(-max(lo,min(v,hi)))-mx))
                promo = [t for t in window if t[2]]
                factor = (10*my+sum(t[1] for t in promo))/(10*my+sum(raw(t[0]) for t in promo)) if active else 1
                base = min(5e6,max(6000,raw(z)*factor))
                close(row[13],base,.001)
                neighbors = sorted(plain,key=lambda t:(abs(t[0]-z),t[0]))[:60]
                correction = sum(t[1]-raw(t[0]) for t in neighbors)/90
                new = min(5e6,max(6000,base*(1+correction/raw(z))))
                close(row[14],new,.001)
                close(row[18],new*sum(t[3] for t in neighbors)/sum(t[1] for t in neighbors),.001)
            past.append((z,b,active,db))
        target = math.log((c1+c2+.5)*2*1107568/sales)
        for j,v in enumerate(x):
            for k,w in enumerate(x+[target]):
                moments[j][k] += v*w
        prev = r

def check_signals():
    stability,values = [],{5:[],50:[]}
    source = [table(k) for k in ('focus','../v13/results','history')]
    for i,(f,p,h) in enumerate(zip(*source)):
        groups = [unpack(k) for k in (f[1],f[2],p[7],h[2],f[3])]
        dedup = list(dict.fromkeys(tuple(sorted(tuple(sorted(t[:6])) for t in q)) for q in groups))
        dc,dt = votes(groups)
        uc,ut = votes(dedup)
        stable = fmean(sum(min(x,y) for x,y in zip(ut,votes(dedup[:j]+dedup[j+1:])[1]))/6
                       for j in range(len(dedup))) if len(dedup)>1 else 0
        high = len(stability)>=180 and round(stable,10)>quantile(stability[-180:],.75)
        stability.append(round(stable,10))
        if i<384:
            continue
        j = i-384
        row = hist[j]
        code,r,b,*_ = events[817+i]
        assert row[0]==f[0]==p[0]==h[0]==str(code)
        assert [int(row[1]),int(row[3])]==[len(dedup),int(high)]
        close(row[2],stable)
        for col,(counts,top,num) in enumerate(((dc,dt,5),(uc,ut,len(dedup)))):
            hit,log = signal(counts,top,num,r)
            close(row[4+col],hit)
            close(row[6+col],log)
        blue = order(code,Counter(t[6] for q in groups for t in q),16)
        for index,n in enumerate((5,50)):
            t = decisions[2*j+index]
            assert t[:3]==[code,str(n),str(int(high))]
            assert t[4]=='资料缺失'
            v = values[n]
            assert t[3]==('' if j<180 else str(int(float(t[35])>quantile(v[-180:],.75))))
            v.append(float(t[35]))
            assert float(t[35])>=float(t[30])-1e-9
            for k,(counts,variant) in enumerate(((dc,0),(uc,0),(uc,int(t[5])))):
                assert 0<=variant<8
                q = tickets(n,order(code,counts,33,variant),blue)
                assert t[10+k*4:14+k*4]==grade(q,set(r),b,row[8]=='fu',prices[code])
                a,w,pre,net = map(float,t[22+5*k:26+5*k])
                close(pre,(a+15*w-26824226+(4387500 if row[8]=='fu' else 0))/17721088)
                assert net<=pre and net<0
    for n in (5,50):
        by_size = decisions[0 if n==5 else 1::2]
        for name,column in [('stability',2),('price',3)]:
            selected = [t for t in by_size if t[column]=='1']
            ref = summary[str(n)][name]
            assert ref['periods']==len(selected)
            assert ref['net']==sum(int(t[18])+int(t[19])-2*n for t in selected)

hist,decisions = table('share-history'),table('share-decisions')
events,market = data('../research/v11/events'),data('joint-market')
prices = {str(code):(a,b) for code,a,b in data('prices')}
summary = data('share-results')
assert len(hist)==2340 and len(decisions)==4680 and len(events)==3541
check_demand()
check_signals()
for t,r in zip(table('conditional'),hist[360:]):
    assert t[0]==r[0]
    close(t[4],float(r[13]),.001)
print('V16.11 · 2340 期红球、需求与二等估值，4680 条择期决策及三种票组逐注核奖通过')

# Post-hoc checks: split the price spread by time and regime. These data never feed the picks.

def contrast(rows):
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator='\n')
    writer.writerow(['区间','需求组','期数','相对同中密度','一等有价期','一等有价均额','二等均额','新增一注后一等均额','新增一注后二等均额'])
    sections = [('全段',rows)]+[(a,[r for r in rows if r[8]==a]) for a in ('ordinary','low','fu')]
    sections += [(rows[j][0]+'至'+rows[j+179][0],rows[j:j+180]) for j in range(0,len(rows),180)]
    for name,window in sections:
        for k in ('low','mid','high'):
            sample = [r for r in window if r[10]==k]
            a = [prices[t[0]][0] for t in sample if prices[t[0]][0]]
            def avg(col):
                return round(fmean(float(r[col]) for r in sample),6)
            writer.writerow([name,k,len(sample),avg(11),len(a),round(fmean(a),2),avg(15),avg(17),avg(19)])
    return buf.getvalue()

def diagnostic(rows):
    out = []
    for r in rows:
        fu = 4387500 if r[8]=='fu' else 0
        def margin(a,b):
            return (a+15*b+fu-26824226)/17721088
        out.append((r[0],margin(10000000,int(r[15])),margin(int(r[17]),int(r[19]))))
    print('事后代入，未稀释乐观值大于零的期号',[k for k,x,y in out if x>0])
    print('分摊压力情景最大值',max((y,k) for k,x,y in out))

strata = contrast(hist)
if sys.argv[1:]==['--write']:
    with (root/'share-strata.csv').open('x',encoding='utf8') as f:
        f.write(strata)
else:
    assert not sys.argv[1:]
    assert (root/'share-strata.csv').read_text(encoding='utf8')==strata
diagnostic(hist)
