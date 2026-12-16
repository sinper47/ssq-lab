import json,math
from pathlib import Path
p=Path(__file__).resolve().parent
def tails(pr):
 n=1496
 a=[math.exp(n*math.log1p(-pr))]
 for i in range(n):a.append(a[-1]*(n-i)/(i+1)*pr/(1-pr))
 for j in range(n,0,-1):a[j-1]+=a[j]
 return a
S=[(24,8),(24,5),(20,5),(16,5),(12,5)]
def compute():
 ref=tails(4620/17721088)[3]
 cuts=[]
 for r in range(6,25):
  for b in range(1,9):
   size=math.comb(r,6)*b;t=tails(size/17721088)
   cut=next(k for k,x in enumerate(t) if x<=ref*(1+1e-11))
   cuts.append(dict(r=r,b=b,size=size,cut=cut,chosen=(r,b) in S))
 (p/'cuts.json').write_text(json.dumps(cuts,separators=(',',':')))
 print(ref,[j for j in cuts if j['chosen']])
if __name__=='__main__':compute()
