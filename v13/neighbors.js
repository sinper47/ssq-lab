'use strict'
function neighbor13(pool,code){
 const bits=Array.from({length:34},(_,j)=>j?2**(j-1):0)
 const key=r=>r.reduce((s,i)=>s+bits[i],0)
 const originals=new Map(),freq=Array(34).fill(0)
 for(const q of pool)for(const t of q){
  const r=t.slice(0,6),k=key(r)
  if(!originals.has(k)){originals.set(k,r);for(const i of r)freq[i]++}
 }
 const candidates=new Map()
 function tie(k){
  let h=(k^Number(code)^Math.imul(Math.floor(k/4294967296),0x9e3779b1))>>>0
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b)
  return (h^(h>>>16))>>>0
 }
 for(const [k,r] of originals){
  const weight=r.reduce((s,i)=>s+freq[i],0)
  for(const x of r)for(let y=1;y<=33;y++){
   if(r.includes(y))continue
   const v=k-bits[x]+bits[y]
   if(originals.has(v))continue
   const c=candidates.get(v)
   if(c)c.support++
   else candidates.set(v,{k:v,support:1,score:weight-freq[x]+freq[y],tie:tie(v)})
  }
 }
 const ranked=Array.from(candidates.values()).sort((a,b)=>b.support-a.support||b.score-a.score||a.tie-b.tie||a.k-b.k)
 const tickets=[],support=[],blocked=new Uint8Array(34*34)
 for(const w of ranked){
  const r=[];let ok=true
  for(let j=1;j<=33&&ok;j++)if(Math.floor(w.k/bits[j])%2){
   for(const i of r)if(blocked[i*34+j]){ok=false;break}
   r.push(j)
  }
  if(!ok)continue
  for(const i of r)for(const j of r)blocked[i*34+j]=1
  support.push(w.support)
  tickets.push(r.concat(pool[1][tickets.length][6]))
  if(tickets.length===5)break
 }
 const fallback=tickets.length<5
 return {tickets:fallback?pool[1]:tickets,support:fallback?[]:support,fallback,count:candidates.size,old:originals.size,contains:r=>candidates.has(key(r))}
}
if(typeof module!=='undefined')module.exports=neighbor13
