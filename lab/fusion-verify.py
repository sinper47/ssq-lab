"""Independent probability checks, online weights, layouts and six-tier settlement."""
import math, csv, json
from pathlib import Path
root = Path(__file__).resolve().parent
def table(name):
    with (root/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]
def load(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf8'))
result=json.loads((root/'fusion-results.js').read_text().split('=',1)[1])
draws={str(c):(set(r),b) for c,r,b,*_ in load('../research/v11/events')}
price={str(c):[0,a,b,3000,200,10,5] for c,a,b in load('prices')}
total=math.comb(33,6)*16

def perm(code,n,seed):
    x=seed^int(code)
    a=list(range(1,n+1))
    for j in range(n-1,0,-1):
        x^=(x<<13)&0xffffffff
        x^=x>>17
        x^=(x<<5)&0xffffffff
        k=x*(j+1)//2**32
        a[k],a[j]=a[j],a[k]
    return a

def parse(raw):
    a=[int(raw[i:i+2]) for i in range(0,len(raw),2)]
    return [(set(a[i:i+6]),a[i+6]) for i in range(0,35,7)]

def layout(n,red,blue,even):
    counts=([1]*5 if even else [2,2,1]) if n==5 else ([4,4]+[3]*14 if even else [20]+[2]*15)
    sides=[0,0]
    tickets=[]
    for b,c in zip(blue,counts):
        side=int(sides[0]>sides[1])
        for _ in range(c):
            s=sides[side]
            nums=red[6*len(tickets):6*len(tickets)+6] if n==5 else [red[(s+(-1 if side else 1)*v)%31] for v in (0,1,3,8,12,18)]
            tickets.append((set(nums),b))
            sides[side]+=1
    return tickets

def grade(code,q):
    red,blue=draws[code]
    levels=[([6,6,6,5,4,3,1] if b==blue else [0,0,0,0,5,4,2])[len(s&red)] for s,b in q]
    return ['L'+''.join(map(str,levels)),str(sum(price[code][v] for v in levels))]

def verify():
    hist=table('fusion-history')
    ledger=table('time-ledger')
    assert len(hist)==len(ledger)==2340
    banks=[[1]*6 for _ in range(2)]
    data=[table(n) for n in ('focus','../v13/results','history')]
    assert all(len(d)==2724 for d in data)
    for i,(f,p,c) in enumerate(zip(*data)):
        code=f[0]
        assert code==c[0]==p[0]
        q=list(map(parse,[f[1],f[2],p[7],c[2],f[3]]))
        w=[sum(int(1e9*a[j]/sum(a)+.5) for a in banks) for j in range(6)]
        if i>=384:
            row=hist[i-384]
            prior=ledger[i-384]
            assert row[0]==code==prior[0] and row[1]=='W'+'/'.join(map(str,w))
            fixed=perm(code,33,0x312eee63),perm(code,16,0x51a09fb2)
            def rank(weights):
                return [sorted(a,key=lambda t:-sum(v for v,g in zip(weights,q) for s,b in g if (t==b if j else t in s))) for j,a in enumerate(fixed)]
            dyn=rank(w)
            eq=rank([1]*6)
            assert row[2:4]==[prefix+'/'.join(map(str,t)) for prefix,t in zip('RB',dyn)]
            values=[]
            for n,pos in [(5,9),(50,21)]:
                values+=prior[pos:pos+2]
                for order,even in [(fixed,False),(eq,False),(dyn,True),(dyn,False)]:
                    values+=grade(code,layout(n,*order,even))
            assert row[6:]==values,code
        r,b=draws[code]
        ratios=[(.8+.2*sum(len(s&r) for s,_ in g)*33/180)*(.8+.2*int(b in [t for _,t in g])*16/5) for g in q]+[1]
        if i>=384:
            assert abs(float(row[4])-math.log(sum(x*v for x,v in zip(w,ratios))/sum(w)))<1e-12
            assert abs(float(row[5])-math.log(sum(ratios)/6))<1e-12
        for j,s in enumerate([60,180]):
            obs=[x*v for x,v in zip(banks[j],ratios)]
            banks[j]=[int(1e9*((1-1/s)*v/sum(obs)+1/s/6)+.5) for v in obs]
    print('Verified 2340 dates, 5 arms per budget, paired 5/50 grades and likelihoods')

def risk():
    for n in [5,50]:
        for entry in result['risk'][str(n)]:
            masses=entry['masses']
            assert sum(c for _,_,c in masses)==total
            assert sum(c for _,top,c in masses if top)==16*n
            assert sum(5*p*c for p,_,c in masses)==n*(162*3000+7695*200+137475*10+1043640*5)
            loss=sum(c for p,top,c in masses if not top and p*5<2*n)/total
            # Probability of no run via first occurrence recurrence.
            safe=[1.0]*30+[1-loss**30]
            for d in range(31,181):
                safe.append(safe[-1]-safe[d-31]*(1-loss)*loss**30)
            assert abs(1-safe[-1]-entry['run'])<1e-11
            if entry['key']!=('cover' if n==5 else 'floor10'):
                continue
            for bound in ('lo','hi'):
                # Kill paths already above target. Upper scenario removes every jackpot path.
                limit=180*2*n//5
                pmf=[(v,c/total) for v,t,c in masses if v<limit and not (t and bound=='hi')]
                dist=[1.]+[0.]*(limit-1)
                for _ in range(180):
                    nxt=[0.]*limit
                    for v,p in pmf:
                        for k in range(v,limit):
                            nxt[k]+=dist[k-v]*p
                    dist=nxt
                assert abs((1-sum(dist))-entry[bound])<1e-11
    print('Verified fixed prize moments, loss runs and both budget horizon intervals')

verify()
risk()
