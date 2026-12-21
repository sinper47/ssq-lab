'use strict'
const assert=require('node:assert/strict')
const V=require('./value-model.cjs'),{sum,quantile}=V
const F=require('./fusion.js'),T=require('./time-study.cjs'),W=require('./width.cjs'),Q=require('./value-shapes.cjs')
const sizes=[5,50]
const mapping=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const bases=mapping(sizes,n=>F.shape(n))
function calendar(series){
 const model=V.makeModel(),days=[]
 for(const [i,d] of series.entries()){
  const f=model.predict(d.code)
  if(i>=384){
   const e=V.conditions(f,d.date,bases)
   days.push({f,e,actual:d,segment:Math.floor((i-384)/180)})
  }
  model.observe(d,f)
 }
 return {model,days}
}
function candidates(search){
 return mapping(sizes,n=>Q.shapes(n)[search[n].compare])
}
function groupsFor(code,groups,variants){
 const order=F.rank(code,groups,F.initial())
 return mapping(sizes,n=>({
  reference:n===5?groups[0]:W.expand(code,groups[0]),base:Q.layout(order,bases[n]),test:Q.layout(order,variants[n])
 }))
}
function score(q,d,f){
 const s=T.settle(q,d)
 assert.equal(f.kind==='fu',d.code>='2026014'&&d.code<='2026075')
 const cash=s.gross+5*s.bonus
 return {levels:s.levels,five:s.five,gross:s.gross,fu:5*s.bonus,cash,levy:V.tax(cash)}
}
function replay(panels,days,variants){
 assert.equal(panels.length,2340)
 return panels.map(({groups,d},i)=>{
  const {f,e,segment}=days[i]
  assert.equal(f.code,d.code)
  const q=groupsFor(d.code,groups,variants)
  return {segment,code:d.code,fu:f.kind==='fu',...mapping(sizes,n=>({
   play:e[n].reason==='模拟参与',complete:['模拟参与','估值非正'].includes(e[n].reason),...mapping(Object.keys(q[n]),id=>score(q[n][id],d,f))
  }))}
 })
}
function randomControl(rows,take,valid,n,id){
 const blocks=Array.from({length:13},(_,i)=>{
  const section=rows.filter(r=>r.segment===i)
  const pool=section.filter(valid),chosen=section.filter(take)
  assert.ok(chosen.every(valid))
  return {count:chosen.length,net:pool.map(r=>r[n][id].cash-2*n)}
 })
 if(blocks.every(b=>!b.count||b.count===b.net.length))return null
 let seed=169
 function random(){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
  return (seed>>>0)/4294967296
 }
 const draws=Array.from({length:1000},()=>{
  let total=0
  for(const {count,net} of blocks){
   if(!count)continue
   const v=net.slice()
   for(let j=0;j<count;j++){
    const k=j+Math.floor(random()*(v.length-j))
    total+=v[k];v[k]=v[j]
   }
  }
  return total
 })
 return {n:draws.length,lo:quantile(draws,.05),median:quantile(draws,.5),hi:quantile(draws,.95),
  mean:V.mean(draws),positive:draws.filter(x=>x>0).length}
}
function stats(rows,take,n,id,random=null,fees=null){
 let net=0,peak=0,dd=0,high=0,lose=0,streak=0
 const blocks=Array(13).fill(0),a=rows.filter(take)
 const prizes=Array(6).fill(0),tickets=Array(6).fill(0)
 for(const r of a){
  const t=r[n][id]
  prizes.forEach((_,i)=>{
   const k=t.levels.split(String(i+1)).length-1
   prizes[i]+=Number(k>0);tickets[i]+=k
  })
  net+=t.cash-2*n
  blocks[r.segment]+=t.cash-2*n
  high=Math.max(high,t.cash)
  peak=Math.max(peak,net)
  dd=Math.max(dd,peak-net)
  lose=t.cash<2*n?lose+1:0
  streak=Math.max(streak,lose)
 }
 const count=f=>a.filter(r=>f(r[n][id])).length
 const total=k=>sum(a.map(r=>r[n][id][k]))
 const cost=2*n*a.length,won=blocks.filter(x=>x>0).length,last=sum(blocks.slice(-3))
 const after=net-total('levy'),verifiedAfter=fees===null?null:after-fees
 const pass=!!(cost>0&&net>0&&net>high&&won>=7&&last>0&&verifiedAfter>0&&random&&net>random.median)
 return {periods:a.length,cost,hit:count(t=>t.gross>0),paid:count(t=>t.gross>=2*n),profit:count(t=>t.gross>2*n),
  five:count(t=>t.five),prizes,tickets,regular:total('gross'),fu:total('fu'),gross:total('cash'),
  allPaid:count(t=>t.cash>=2*n),allProfit:count(t=>t.cash>2*n),net,ratio:cost?net/cost:null,
  dd,streak,blocks,won,withoutMax:net-high,last,after,verifiedAfter,random,pass}
}
function trial(rows,n){
 const all=()=>true,off=()=>false,play=r=>r[n].play,active=r=>r.fu
 const valid=r=>r[n].complete===true
 const include=id=>({
  always:stats(rows,all,n,id),
  gated:stats(rows,play,n,id,randomControl(rows,play,valid,n,id)),
  special:stats(rows,active,n,id,randomControl(rows,active,all,n,id))
 })
 return {zero:stats(rows,off,n,'base'),reference:stats(rows,all,n,'reference'),base:include('base'),test:include('test')}
}
module.exports={sizes,mapping,bases,calendar,candidates,groupsFor,replay,randomControl,stats,trial}
