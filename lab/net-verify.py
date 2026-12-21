"""Independent forward reconstruction plus a retrospective upper bound, not a predictor."""
from pathlib import Path
import json,csv,math,hashlib
root=Path(__file__).resolve().parent
def load(p):
    return json.loads((root/(p+'.json')).read_text(encoding='utf8'))
def rows(p):
    with (root/(p+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]
def parse(p):
    x=[int(p[i:i+2]) for i in range(0,70,2)]
    return [(set(x[i:i+6]),x[i+6]) for i in range(0,35,7)]
def perm(code,n,seed):
    x=int(code)^seed
    a=list(range(1,n+1))
    for j in range(n-1,0,-1):
        x^=(x<<13)&0xffffffff
        x^=x>>17
        x^=(x<<5)&0xffffffff
        k=x*(j+1)//2**32
        a[k],a[j]=a[j],a[k]
    return a
def layout(n,red,blue):
    if n==5:
        return [(set(red[6*i:6*i+6]),blue[i//2]) for i in range(5)]
    out=[]
    sides=[0,0]
    for b,c in zip(blue,[20]+[2]*15):
        s=int(sides[0]>sides[1])
        for _ in range(c):
            out.append(({red[(sides[s]+v*(1-2*s))%31] for v in (0,1,3,8,12,18)},b))
            sides[s]+=1
    return out

assert hashlib.sha256((root/'net-forward.json').read_bytes()).hexdigest()=='8afcdb5e307b195688236a1ca00c118f2d2ecc81ae6bc46259eec31b4b2f56a4'
plan=load('net-forward')
data=load('net-results')
draws={str(c):(set(r),b) for c,r,b,*_ in load('../research/v11/events')}
prices={str(c):[0,a,b,3000,200,10,5] for c,a,b in load('prices')}
win=[30,60,120,180,360]
net=rows('net-history')
fusion=rows('fusion-history')
assert len(net)==len(fusion)==2340
def settle(code,q):
    r,b=draws[code]
    levels=[]
    gross=avg=0
    five=0
    for a,v in q:
        m=len(a&r)
        if m>=5:five=1
        hit=(6,6,6,5,4,3,1)[m]
        miss=(0,0,0,0,5,4,2)[m]
        level=hit if b==v else miss
        levels.append(str(level))
        gross+=prices[code][level]
        avg+=(prices[code][hit]+15*prices[code][miss])/16
    return ('L'+''.join(levels),gross,five,avg)
def rank(past):
    vectors=[]
    for w in win:
        ll=[sum(a[-w:]) for a in past]
        z=[math.exp(v-max(ll)) for v in ll]
        vectors.append([x/sum(z) for x in z])
    return [sum(a)/len(win) for a in zip(*vectors)],vectors
def order(weights,groups,base,reds):
    v=[int(x*1e9+.5) for x in weights]
    return sorted(base,key=lambda t:-sum(s for s,q in zip(v,groups) for r,b in q if (t in r if reds else t==b)))
past=[[[] for _ in range(6)] for _ in range(2)]
scores=[]
allkeys=['A','B','C','D','E','U']+['B'+str(v) for v in win]
books={n:[] for n in [5,50]}
files=[rows(p) for p in ('focus','../v13/results','history')]
assert all(len(f)==2724 for f in files)
for i,(f,p,c) in enumerate(zip(*files)):
    code=f[0]
    assert code==p[0]==c[0]
    groups=list(map(parse,[f[1],f[2],p[7],c[2],f[3]]))
    rw,splits=rank(past[0])
    bw,_=rank(past[1])
    if i>=384:
        row=net[i-384]
        prev=fusion[i-384]
        assert row[0]==code==prev[0]
        gate=all(sum(scores[i-j-60:i-j])>0 for j in [0,60,120])
        assert int(row[1])==int(gate)
        red0=perm(code,33,0x312eee63)
        blue=perm(code,16,0x51a09fb2)
        red=order(rw,groups,red0,True)
        other=order(bw,groups,blue,False)
        choices={'B':(red,blue),'C':(red,other if gate else blue),'U':(red,other)}
        for w,v in zip(win,splits):
            choices['B'+str(w)]=order(v,groups,red0,True),blue
        for n,offset,ref in [(5,4,6),(50,62,16)]:
            book={}
            for j,k in enumerate(allkeys+['P','X','zero']):
                pos=offset+2+4*j
                a,b,h,m=row[pos:pos+4]
                book[k]=a,int(b),int(h),float(m)
                assert sum(prices[code][int(l)] for l in a[1:])==int(b)
                if k in choices:
                    assert book[k]==settle(code,layout(n,*choices[k])),(code,n,k)
                if k in ('A','D','E'):
                    u=ref+{'A':0,'D':4,'E':8}[k]
                    assert [a,b]==prev[u:u+2]
            if (i-384)%180==0:
                block=data['blocks'][(i-384)//180]['p'][str(n)]
                if books[n]:
                    tail=books[n][-180:]
                    def value(k):
                        return sum(b[k][1]-2*n for b in tail)
                    winner=max(allkeys[:6],key=value)
                    assert winner==block['winner'] and value(winner)==block['before']
                    assert value(winner)-max(b[winner][1] for b in tail)==block['stress']
            sel=data['blocks'][(i-384)//180]['p'][str(n)]
            assert row[offset:offset+2]==[sel['winner'],str(int(sel['active']))]
            assert book['P']==book[sel['winner']] and book['X']==book['P' if sel['active'] else 'zero']
            books[n].append(book)
    r,b=draws[code]
    hits=[[sum(len(s&r) for s,_ in g)*33/180 for g in groups],[16/5*int(any(t==b for _,t in g)) for g in groups]]
    for j,(x,weights) in enumerate(zip(hits,(rw,bw))):
        v=[.8+.2*t for t in x]+[1]
        score=math.log(sum(a*u for a,u in zip(v,weights)))
        if j:scores.append(score)
        if i>=384: assert math.isclose(float(row[2+j]),score,abs_tol=1e-11)
        for a,u in zip(past[j],v):a.append(math.log(u))
for n in books:
    for k in allkeys+['P']:
        gross=[t[k][1] for t in books[n]]
        report=data['results'][str(n)][k]
        assert sum(gross)-2340*n*2==report['net']
        assert sum(v>=2*n for v in gross)==report['paid']
        assert sum(v[k][2] for v in books[n])==report['five']
    for length in (180,90,60,30,10,1):
        hindsight=sum(max(sum(t[k][1]-n*2 for t in books[n][i:i+length]) for k in allkeys) for i in range(0,2340,length))
        print(n,length,hindsight)
        if length==1:assert hindsight=={5:-1860,50:-122855}[n]
print('PASS: split ranking, five windows, grades, net results, switching and hindsight upper bounds')
