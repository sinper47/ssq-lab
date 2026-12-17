'use strict'
// Score all red and blue outcomes for each of the first five independently locked portfolios.
const assert=require('node:assert/strict'),P=require('../v13/engine.js')()
const raw=require('../research/reference/cloud.json')
const arms=[...raw.frozen.locks.at(-1).groups.slice(0,2),require('../v13/lock.json').groups[0],require('./lock.json').groups,require('./transfer-lock.json').groups]
const names=['V9.4','V9.5','V13-P1','V14-C1','V14-C2']
for(const [i,code] of arms.entries()){
 const q=P.unpack(code)
 const red=q.map(t=>Array.from({length:34},(_,k)=>Number(t.slice(0,6).includes(k))))
 const blue=new Set(q.map(t=>t[6]))
 let hit=0,first=0,second=0,n=0,missing
 for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
 for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
  let best=0,full=0
  for(let j=0;j<5;j++){
   const r=red[j],x=r[a]+r[b]+r[c]+r[d]+r[e]+r[f]
   best=Math.max(best,x)
   if(x===6)full=q[j][6]
  }
  for(let z=1;z<=16;z++){
   n++
   if(best>=4||blue.has(z))hit++
   else if(!missing)missing=[a,b,c,d,e,f,z]
   if(full===z)first++
   else if(full)second++
  }
 }
 assert.equal(P.score(q,missing).hit,0)
 assert.deepEqual([n,hit,n-hit,first,second],[17721088,5836380,11884708,5,75])
 console.log(names[i],{n,hit,miss:n-hit,first,second,missing})
}
