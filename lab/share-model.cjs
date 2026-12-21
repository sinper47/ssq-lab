'use strict'
const assert=require('node:assert/strict')
const F=require('./fusion.js'),J=require('./joint-model.cjs'),C=require('./conditional.cjs')
const V=require('./value-model.cjs'),Q=require('./value-shapes.cjs'),P=require('./tie-policy.cjs')
const {sum,mean,quantile}=V
const templates={5:P.forms[5].base,50:P.forms[50].test}
const ids=['D','U','S']
const key=q=>q.map(t=>t.red.slice().sort((a,b)=>a-b).join('.')).sort().join('/')
const unique=groups=>Array.from(new Map(groups.map(q=>[key(q),q])).values())
function vote(groups){
 assert.ok(groups.length)
 const counts=new Array(34).fill(0)
 for(const q of groups)for(const t of q)for(const v of t.red)counts[v]++
 const cutoff=counts.slice(1).sort((a,b)=>b-a)[5]
 const tied=counts.slice(1).filter(x=>x===cutoff).length
 const share=(6-counts.slice(1).filter(x=>x>cutoff).length)/tied
 const top=counts.map((x,i)=>i===0||x<cutoff?0:x===cutoff?share:1)
 const weights=counts.map(x=>1+.25*(x/groups.length-30/33))
 const poly=[1,0,0,0,0,0,0]
 for(const w of weights.slice(1))for(let i=6;i>0;i--)poly[i]+=w*poly[i-1]
 return {counts,top,weights,norm:Math.log(poly[6]/J.reds)}
}
function consensus(groups){
 const distinct=unique(groups),D=vote(groups),U=vote(distinct)
 const stability=distinct.length===1?0:mean(distinct.map((_,i)=>{
  const {top}=vote(distinct.filter((_,j)=>j!==i))
  return sum(top.map((a,j)=>Math.min(a,U.top[j])))/6
 }))
 return {D,U,unique:distinct.length,stability:Math.round(stability*1e10)/1e10}
}
function evaluate(v,red){
 return {hit:sum(red.map(x=>v.top[x])),log:sum(red.map(x=>Math.log(v.weights[x])))-v.norm}
}
function diluted(unit,count){
 return unit&&count?Math.floor(unit*count/(count+1)):0
}
function nearest(rows,z){
 // Sorted log-demand, with the lower score winning an exact distance tie.
 let lo=0,hi=rows.length
 while(lo<hi){
  const mid=(lo+hi)>>1
  if(rows[mid].z<z)lo=mid+1
  else hi=mid
 }
 let l=lo-1,r=lo
 const selected=[]
 while(selected.length<Math.min(60,rows.length)){
  if(r===rows.length||l>=0&&z-rows[l].z<=rows[r].z-z)selected.push(rows[l--])
  else selected.push(rows[r++])
 }
 return selected
}
function estimator(history,f){
 const rows=history.slice(-360)
 assert.equal(rows.length,360)
 const ordinary=C.fit(rows,false),model=f.kind==='fu'?C.fit(rows,true):ordinary
 const sorted=rows.slice().sort((a,b)=>a.z-b.z)
 const regular=sorted.filter(t=>!t.special).map(t=>({...t,err:t.b-ordinary.amount(t.x)}))
 const tier=sorted.filter(t=>t.low===(f.pool<1e8))
 const ap=tier.length?mean(tier.map(t=>t.da)):0
 const low=quantile(rows.map(t=>t.z),.25),high=quantile(rows.map(t=>t.z),.75)
 return z=>{
  const x=Math.exp(-z),old=model.amount(x),base=ordinary.amount(x)
  const near=nearest(regular,z),peers=nearest(tier,z)
  const correction=sum(near.map(t=>t.err))/(near.length+30)
  const forecast=Math.min(5e6,Math.max(6000,old*(1+correction/base)))
  const a=Math.min(f.a,(sum(peers.map(t=>t.da))+30*ap)/(peers.length+30))
  const b=forecast*sum(near.map(t=>t.db))/sum(near.map(t=>t.b))
  return {z,bin:z<=low?'low':z>=high?'high':'mid',average:ordinary.base,old,forecast,a,b,ap}
 }
}
// Reproduce the private tie permutation of frozen fusion.js without changing its hash.
 function labels(code,n,salt){
  assert.ok(/^\d{7}$/.test(code))
  const a=Array.from({length:n},(_,i)=>i+1)
  let seed=(Number(code)^salt)>>>0
  for(let i=n-1;i>0;i--){
   seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
   const j=Math.floor((seed>>>0)/4294967296*(i+1))
   ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
 }
function order(code,counts,variant){
 return labels(code,33,0x312eee63^Math.imul(variant,0x9e3779b9)).sort((i,j)=>counts[j]-counts[i])
}
function value(q,estimate,f){
 const count=Array(17).fill(0)
 for(const t of q)count[t.blue]++
 let tax=0,aa=0,bb=0,raw=0
 for(const t of q){
  const {a,b,forecast}=estimate(t.red)
  aa+=a;bb+=b;raw+=forecast
  // If this ticket wins with six reds, all other tickets have at most two.
  for(let j=1;j<=16;j++){
   const first=j===t.blue
   tax+=V.tax((first?a:b)+5*(count[j]-Number(first)))
  }
 }
 const n=q.length,a=aa/n,b=bb/n
 const pre=V.net(a,b,f.extra)
 return {a,b,raw:raw/n,pre,net:pre-tax/(n*J.space),optimistic:V.net(1e7,raw/n,f.extra)}
}
function pick(code,groups,c,estimate,f,n){
 const blue=F.rank(code,groups,F.initial()).blue
 const build=(votes,i)=>{
  const q=Q.layout({red:order(code,votes.counts,i),blue},templates[n])
  return {q,i,...value(q,estimate,f)}
 }
 const D=build(c.D,0),U=build(c.U,0)
 let S=U
 for(let i=1;i<8;i++){
  const t=build(c.U,i)
  if(t.net>S.net+1e-12)S=t
 }
 return {D,U,S}
}
function history(){
 const crowd=J.crowd(),past=[],stable=[],returns={5:[],50:[]},market=V.makeModel()
 let previous='',pending=null
 function initialize(rows){
  assert.ok(!previous&&rows.length===817)
  for(const row of rows){crowd.observe(row);previous=row[0]}
 }
 function predict(code,groups){
  assert.ok(code>previous&&!pending)
  const f=market.predict(code),c=consensus(groups)
  const fit=past.length>=360?estimator(past,f):null
  const estimate=r=>fit(crowd.estimate(r))
  const choices=past.length>=384?P.objects(P.sizes,n=>pick(code,groups,c,estimate,f,n)):null
  const steady=stable.length>=180&&c.stability>quantile(stable.slice(-180),.75)
  const richer=P.objects(P.sizes,n=>returns[n].length>=180?choices[n].S.net>quantile(returns[n].slice(-180),.75):null)
  pending={code,c,f,fit,choices,steady,richer}
  return pending
 }
 function observe(row,d){
  assert.ok(pending&&row[0]===pending.code&&d.code===pending.code)
  const {c,f,fit,choices}=pending
  const z=crowd.estimate(row[1].slice(0,6)),x=Math.exp(-z)
  const prediction=fit?.(z)
  const da=diluted(d.a,d.c1),db=diluted(d.b,d.c2)
  const low=past.length>0&&past.at(-1).pool<1e8
  past.push({x,z,low,pool:d.pool,da,db,b:d.b,g:1,special:f.kind==='fu'})
  market.observe(d,f);crowd.observe(row)
  stable.push(c.stability)
  if(choices)for(const n of P.sizes)returns[n].push(choices[n].S.net)
  previous=d.code;pending=null
  return {prediction,da,db}
 }
 return {initialize,predict,observe}
}
module.exports={ids,templates,key,unique,vote,consensus,evaluate,diluted,nearest,estimator,order,value,pick,history}
