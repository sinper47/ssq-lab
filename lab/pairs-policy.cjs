'use strict'
const assert=require('node:assert/strict')
const P=require('./margin-policy.cjs'),T=require('./top-policy.cjs')
const J=require('./joint-model.cjs'),{generator}=require('./tie-policy.cjs')
const names=['uniform','low','value','higher','lower']
const sizes=[5,50]
const {map}=T
const weight={uniform:1,low:4,value:4,higher:8,lower:8}
function train(history,crowd,code){
 const value=T.train(history,code).models.value
 function bucket(b){
  const ordered=P.order(b,crowd).map(t=>({...t,v:T.redScore(T.terms(t.red),value)}))
  const byValue=(x,y)=>y.v-x.v||x.id-y.id
  const pairs=[ordered.slice(0,2),ordered.slice(2,4)].map(pair=>pair.sort(byValue))
  return {uniform:ordered,low:ordered.slice(0,4),value:ordered.slice().sort(byValue).slice(0,4),
   higher:pairs.map(pair=>pair[0]),lower:pairs.map(pair=>pair[1])}
 }
 function sample(){
  const rng=generator(Number(code)^1615),used=new Set(),blue=Array.from({length:16},(_,i)=>i+1)
  while(used.size<50)used.add(rng(P.bins))
  const picks=[...used].map(b=>{
   const a=bucket(b),j=rng(16)
   return map(names,k=>a[k][weight[k]===8?(j%4)>>1:j%a[k].length].red)
  })
  for(let i=15;i>0;i--){
   const j=rng(i+1)
   ;[blue[j],blue[i]]=[blue[i],blue[j]]
  }
  return map(sizes,n=>map(names,k=>picks.slice(0,n).map((t,i)=>({
   red:t[k],blue:blue[n===5?i>>1:Math.max(0,(i-18)>>1)]
  }))))
 }
 function evaluate(row){
  assert.equal(row[0],code)
  const id=J.rank(row[1].slice(0,6)),g=bucket(id%P.bins)
  const w=map(names,k=>g[k].some(x=>x.id===id)?weight[k]:0)
  const rank=g.uniform.findIndex(t=>t.id===id)+1
  assert.ok(rank>0&&w.higher+w.lower===2*w.low)
  return {w,rank}
 }
 return {bucket,sample,evaluate}
}
// Exact solution of the finite-sample linear program, with fractional last weight.
function ceiling(a,cap){
 assert.ok(a.length&&a.every(Number.isFinite)&&Number.isFinite(cap)&&cap>=1)
 const sorted=a.slice().sort((x,y)=>y-x)
 let remaining=a.length,total=0
 for(const x of sorted){
  const w=Math.min(remaining,cap)
  total+=w*x
  remaining-=w
  if(remaining===0)break
 }
 return total/a.length
}
const unit=1043640/J.space
function gate(past,code){
 assert.ok(past.length>=360&&past.at(-1).code<code)
 const blocks=[past.slice(-360,-180),past.slice(-180)]
 const base=P.fixed+P.extra(code)-2
 const test=a=>{
  const net=a.map(x=>x+base),worst=Math.min(...net)
  return {net,worst,positive:worst>0,bonusNeeded:Math.max(0,Math.ceil(-worst/unit))}
 }
 return {...map(names,k=>test(blocks.map(b=>P.mean(b.map(t=>t[k].first+t[k].second))))),
  ideal:test(blocks.map(b=>ceiling(b.map(t=>t.g.first+t.g.second),8)))}
}
module.exports={names,sizes,weight,train,ceiling,gate,unit}
