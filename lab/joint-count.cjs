'use strict'
const assert=require('node:assert/strict')
function count(q){
 const masks=q.map(t=>Uint8Array.from({length:34},(_,i)=>+t.slice(0,6).includes(i)))
 const blues=q.map(t=>t[6]),payout=[0,0,0,0,10,200,6000],withBlue=[5,5,5,10,200,3000,12000]
 const lift=new Int32Array(17)
 let hit=0,first=0,second=0,paid=0,profit=0,n=0,near=0
 for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
 for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
  let base=0,full=0,max=0
  for(let i=0;i<5;i++){
   const r=masks[i],x=r[a]+r[b]+r[c]+r[d]+r[e]+r[f]
   base+=payout[x];lift[blues[i]]=withBlue[x]-payout[x]
   if(x===6)full=blues[i]
   if(x>max)max=x
  }
  for(let blue=1;blue<=16;blue++){
   const amount=base+lift[blue]
   hit+=+(amount>0);paid+=+(amount>=10);profit+=+(amount>10);near+=+(max>=5)
   if(full)blue===full?first++:second++
   n++
  }
 }
 let overlaps=0
 q.forEach((t,i)=>q.slice(0,i).forEach(u=>{const k=t.slice(0,6).filter(v=>u.slice(0,6).includes(v)).length;assert.ok(k<=1);overlaps+=k}))
 assert.deepEqual([n,hit,first,second,near,paid],[17721088,5836380,5,75,13040,726740-200*overlaps])
 return {n,hit,first,second,near,overlaps,paid,profit}
}
module.exports=count
