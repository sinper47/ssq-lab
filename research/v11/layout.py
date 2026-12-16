from functools import lru_cache
from itertools import combinations
from math import comb
from pathlib import Path
import json
pop=getattr(int,"bit_count",lambda x: bin(x).count("1"))
# A maximum of a finite orbit in row-major lexicographic order has both rows
# and columns sorted nonincreasingly. Duplicate rows cannot improve a union.
masks=[x for x in range(4095,-1,-1) if pop(x)==6]
cap=[(x&~(x>>1),x) for x in masks]
@lru_cache(None)
def allowed(edges):return [x for starts,x in cap if starts&~edges==0]
layers={i:[x for x in range(4096) if pop(x)==i] for i in [4,5,6]}
coverage={t:tuple(sum(1<<j for j,x in enumerate(xs) if pop(x&t)>=4) for xs in layers.values()) for t in masks}
best=0;seen=0;sol=None
def visit(rows,edges,lim,a,b,c):
 global best,seen,sol
 for x in allowed(edges):
  if x>=lim:continue
  h,i,j=coverage[x];u=a|h;v=b|i;w=c|j
  if len(rows)==4:
   seen+=1
   z=pop(u)*210+pop(v)*21+pop(w)
   if z>best:best=z;sol=rows+[x]
  else:visit(rows+[x],edges|(x^(x>>1)),x,u,v,w)
visit([],2048,4096,0,0,0)
layout=[[i for i in range(12) if t&(2048>>i)] for t in sol]
hit=0
for k in range(4,7):
 hit+=comb(21,6-k)*sum(any(len(set(a)&set(t))>=4 for a in layout) for t in combinations(range(12),k))
assert hit==best and best<5*5428
result=dict(matrices=seen,rows=layout,covered=hit,probability=(5*comb(33,6)+11*hit)/17721088)
print(result)
(Path(__file__).resolve().parent/'layout.json').write_text(json.dumps(result,separators=(',',':')))
