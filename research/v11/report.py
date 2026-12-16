from pathlib import Path
from math import comb,lgamma,log,exp,fsum,ceil,sqrt,log1p
import csv,hashlib,json,itertools
p=Path(__file__).resolve().parent
def read(name):return json.loads((p/name).read_text())
def out(name,a):(p/name).write_text(json.dumps(a,ensure_ascii=False,separators=(',',':')))
def sha(name):return hashlib.sha256((p/name).read_bytes()).hexdigest()
answers=read('events.json')[2045:]
data=read('raw.json')
m=data['main']
n=len(m)
assert n==len(answers)==1496
R=comb(33,6);N=16*R;M=8*comb(24,6)
single=sum(comb(6,k)*comb(27,6-k) for k in range(4,7))
win=(5*R+11*5*single)/N
keep=M/N
assert single==5428 and N==17721088
names={'94':'V9.4 主方案','95':'V9.5 去重投票','main':'V11 出球顺序','no':'去掉顺序','pos':'仅用位置差','masked':'屏蔽分歧','X':'高分换 V11 · 其余 V9.5','Y':'高分换 V11 · 其余 V9.4','B':'V9.5 红＋排名前五蓝'}
metrics=['hit','blue','r4','r5','r6','p3','p4','p5','jack']
def unpack(s):
 return [[a[:6],a[6]] for t in s.split(' / ') for a in [[int(t[i:i+2]) for i in range(0,len(t),2)]]]
def pack(t):return ' / '.join(''.join('%02d'%i for i in r+[b]) for r,b in t)
def judge(tix,red,blue):
 assert len(tix)==len({b for r,b in tix})==5
 assert all(1<=b<=16 and len(r)==len(set(r))==6 and min(r)>0 and max(r)<34 for r,b in tix)
 assert all(len(set(a[0])&set(b[0]))<=1 for a,b in itertools.combinations(tix,2))
 hits={b:len(set(red)&set(r)) for r,b in tix}
 mx=max(hits.values());k=hits.get(blue,-1)
 return dict(zip(metrics,map(int,[k>=0 or mx>=4,k>=0,mx>=4,mx>=5,mx==6,k>=3,k>=4,k>=5,k==6])))
with (p/'../v10/逐期验证.csv').open(encoding='utf-8-sig') as f:old=list(csv.reader(f))[1:]
assert len(old)==7*n
for tag in ['94','95','X','Y','B']:data[tag]=[]
for i,(code,r,b,_) in enumerate(answers):
 x=m[i]
 for tag in ['main','no','pos','masked']:
  z=data[tag][i]
  assert z['code']==code and len(set(z['r']))==24 and len(set(z['b']))==8
  assert set(z['r'])==set().union(*(set(t[0]) for t in z['tickets'])) and all(t[1] in z['b'] for t in z['tickets'])
  assert z['take']==(z['strength']>z['threshold'])
  if i>=360:assert z['threshold']==sorted(a['strength'] for a in data[tag][i-360:i])[269]
  assert judge(z['tickets'],r,b)=={k:z[k] for k in metrics}
  h=len(set(r)&set(z['r']));j=int(b in z['b'])
  assert (h,j,int(h==6 and j))==(z['h'],z['inBlue'],z['keep'])
  redok=5*sum(comb(h,f)*comb(24-h,6-f) for f in range(4,7))
  assert abs(z['mean']-(5*j*comb(24,6)+(8-5*j)*redok)/M)<1e-13
 for j,tag in enumerate(['94','95']):
  row=old[i*7+j];assert row[0]==code and row[2]==names[tag]
  t=unpack(row[-1]);a=judge(t,r,b)
  assert list(a.values())==list(map(int,row[3:12]))
  data[tag].append(dict(tickets=t,**a))
 for tag,base in [('X','95'),('Y','94')]:data[tag].append(x if x['take'] else data[base][i])
 t=[[row[0],x['b'][j]] for j,row in enumerate(data['95'][i]['tickets'])]
 data['B'].append(dict(tickets=t,**judge(t,r,b)))
 x['rank']=x['b'].index(b)+1 if b in x['b'] else 9
def binom(n,s,p):
 return min(1.,fsum(exp(lgamma(n+1)-lgamma(i+1)-lgamma(n-i+1)+i*log(p)+(n-i)*log1p(-p)) for i in range(s,n+1)))
def wilson(n,k):
 z=1.95996398454;u=k/n
 return [(u+z*z/(2*n)+q*z*sqrt(u*(1-u)/n+z*z/(4*n*n)))/(1+z*z/n) for q in [-1,1]]
def group(ids):
 num=len(ids);mark=[i for i in ids if m[i]['take']]
 s={}
 for tag in names:
  a=[data[tag][i] for i in ids]
  s[tag]={k:sum(x[k] for x in a) for k in metrics}
  if tag in ['main','no','pos','masked']:
   s[tag].update({k:sum(x[k] for x in a) for k in ['inBlue','keep']})
   s[tag]['mean']=fsum(x['mean'] for x in a)/num
 oracle={'+'.join(arms):sum(any(data[t][i]['hit'] for t in arms) for i in ids) for arms in [('94','main'),('95','main'),('94','95','main')]}
 paired={}
 for tag,base in [('X','95'),('Y','94')]:
  delta=[data[tag][i]['hit']-data[base][i]['hit'] for i in ids]
  paired[tag]=[delta.count(1),delta.count(-1)]
 pools=[]
 for nr,nb in [(24,8),(24,5),(20,5),(16,5),(12,5)]:
  retained=sum(set(answers[i][1]).issubset(m[i]['r'][:nr]) and m[i]['rank']<=nb for i in ids)
  pools.append([nr,nb,retained,num*comb(nr,6)*nb/N])
 ranks=[sum(lo<=m[i]['rank']<=hi for i in ids) for lo,hi in [(1,5),(6,8),(9,9)]]
 return dict(n=num,selected=len(mark),start=m[ids[0]]['code'],end=m[ids[-1]]['code'],s=s,oracle=oracle,goal=ceil(num*3/5),paired=paired,pools=pools,ranks=ranks)
idx=list(range(n));g=[i for i,x in enumerate(m) if x['take']]
groups=dict(all=idx,early=idx[:741],late=idx[741:],pick=g,skip=[i for i in idx if not m[i]['take']],first=g[:180],later=g[180:],last=idx[-180:])
groups={k:group(v) for k,v in groups.items()}
tests=[]
for tag in ['all','first']:
 a=groups[tag]
 for k,prob in [('hit',win),('keep',keep)]:
  z=a['s']['main'][k];v=binom(a['n'],z,prob)
  cut=next(t for t in range(int(prob*a['n']),a['n']+1) if binom(a['n'],t,prob)<=.0125)
  tests.append(dict(segment=tag,k=k,n=a['n'],v=z,p=v,adjusted=min(1,4*v),interval=wilson(a['n'],z),cutoff=cut))
reps=read('shuffle.json');assert len(reps)==999
perms=[]
for j,key in enumerate(['keep','mean']):
 values=sorted(x[j] for x in reps)
 obs=groups['all']['s']['main'][key]
 ge=sum(y>=obs for y in values)
 perms.append(dict(k=key,obs=obs,ge=ge,mean=fsum(values)/999,p=(ge+1)/1000,adjusted=min(1,(ge+1)/500),lo=values[24],hi=values[974]))
forecast=read('lock.json')
oldf=read('../v10/前瞻记录.json')
assert all(sha(k)==v for k,v in forecast['sha256'].items()) and forecast['forecast']['code']==oldf['target']
xlock={'protocol':'V11-X1','source':forecast['through'],'target':oldf['target'],'status':'事后提出，另行观察','O1':sha('lock.json'),'X1':sha('followup.json'),'V95':oldf['groups'][1],'use':'O1' if forecast['forecast']['take'] else 'V9.5','original':oldf['originalHash']}
out('xlock.json',xlock)
out('results.json',dict(names=names,groups=groups,tests=tests,perms=perms,win=win,keep=keep,jack=5/N,lockHash=sha('lock.json')))
with (p/'逐期复核.csv').open('w',encoding='utf-8-sig') as f:
 w=csv.writer(f,lineterminator="\n")
 w.writerow(['期号','红球出球顺序','蓝球','顺序分歧','强度','滚动门槛','入选','红球范围（按排名）','蓝球范围（按排名）','范围内红球数','保留蓝球','保留6+1','排列平均常规奖概率','常规奖','中蓝','至少4红','至少5红','6红','同注至少3红中蓝','同注至少4红中蓝','同注至少5红中蓝','一等奖','五注编码','V9.4中','V9.5中','X1中','X1五注编码','前五蓝替换中','去顺序中','去顺序保留6+1','只用位置中','屏蔽分歧中','屏蔽分歧保留6+1','三方案任一中'])
 for i,(code,r,b,flag) in enumerate(answers):
  x=m[i];s=lambda a:' '.join('%02d'%z for z in a)
  w.writerow([code,s(r),b,flag,x['strength'],x['threshold'],int(x['take']),s(x['r']),s(x['b']),x['h'],x['inBlue'],x['keep'],x['mean'],*[x[k] for k in metrics],pack(x['tickets']),*[data[t][i]['hit'] for t in ['94','95','X']],pack(data['X'][i]['tickets']),data['B'][i]['hit'],data['no'][i]['hit'],data['no'][i]['keep'],data['pos'][i]['hit'],data['masked'][i]['hit'],data['masked'][i]['keep'],int(any(data[t][i]['hit'] for t in ['94','95','main']))])
for k,a in groups.items():print(k,a['n'],a['selected'],[x['hit'] for x in a['s'].values()],a['s']['main']['keep'],a['paired']['X'],a['ranks'],a['oracle']['94+95+main'])
print(tests,perms,groups['all']['pools'])
