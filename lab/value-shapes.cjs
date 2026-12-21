'use strict'
const assert=require('node:assert/strict')
const F=require('./fusion.js'),H=require('./horizon.cjs'),Z=require('./frontier.cjs')
const total=17721088
const shared=(a,b)=>a.red.filter(x=>b.red.includes(x)).length
const frequency=(q,k)=>q.reduce((n,t)=>n+t.red.includes(k),0)
function signature(q){
 const pairs=[]
 for(const [i,t] of q.entries())for(const u of q.slice(0,i))pairs.push(10*Number(t.blue===u.blue)+shared(t,u))
 const blues=Array.from({length:16},(_,i)=>q.filter(t=>t.blue===i+1).length)
 const reds=Array.from({length:33},(_,i)=>frequency(q,i+1))
 return JSON.stringify([blues.sort(),reds.sort(),pairs.sort()])
}
function shapes(n){
 const base=F.shape(n)
 const edit=f=>{
  const q=structuredClone(base)
  f(q)
  for(const t of q)t.red.sort((a,b)=>a-b)
  return q
 }
 if(n===5)return {
  base,within:edit(q=>q[1].red[0]=1),cross:edit(q=>q[4].red.splice(0,2,1,2)),
  grid:edit(q=>{q[2].red.splice(0,4,1,2,7,8);q[3].red.splice(0,4,3,4,9,10)}),
  triple:F.shape(5,'triple'),pair:F.shape(5,'pair')
 }
 assert.equal(n,50)
 const split=(size,k)=>edit(q=>{
  const qs=q.slice(0,size)
  const rank=Array.from({length:31},(_,i)=>i+1).sort((a,b)=>frequency(qs,b)-frequency(qs,a))
  rank.slice(0,k).forEach((v,j)=>{
   const a=qs.filter(t=>t.red.includes(v))
   for(const t of a.slice(0,Math.floor(a.length/2)))t.red[t.red.indexOf(v)]=32+j
  })
 })
 const move=k=>edit(q=>{
  for(let i=0;i<k;i++){
   const t=q[19-i]
   const b=q.slice(20).map(x=>x.blue).find(v=>{
    const group=q.filter(x=>x.blue===v)
    return group.length===2&&group.every(u=>shared(u,t)<=1)
   })
   assert.ok(b)
   t.blue=b
  }
 })
 return {base,one:split(20,1),two:split(20,2),all:split(50,2),move1:move(1),move2:move(2)}
}
function exact(q){
 const n=q.length
 for(const [i,t] of q.entries()){
  assert.ok(t.red.length===6&&new Set(t.red).size===6&&t.red.every(x=>x>=1&&x<=33))
  for(const u of q.slice(0,i))assert.ok(shared(t,u)<=(t.blue===u.blue?1:2))
 }
 const m=H.histogram(q),r=Z.exact(q)
 const count=f=>m.reduce((s,[v,t,c])=>s+(f(v*5,t)?c:0),0)
 assert.deepEqual([count(()=>true),count((v,t)=>t),r.first,r.second,r.top4],[total,n*16,n,n*15,n*7873])
 assert.deepEqual([count((v,t)=>t||v>0),count((v,t)=>t||v>=2*n),count((v,t)=>t||v>2*n)],[r.hit,r.paid,r.profit])
 assert.ok(n===5?new Set(q.map(t=>t.blue)).size>=3:r.floor>=10)
 const losses=Object.fromEntries(m.filter(([v,t])=>!t&&5*v<2*n).map(([v,,c])=>[2*n-v*5,c]))
 return {...r,losses,run:H.streak(r.paid/total),lo:H.cumulative(m,2*n,false),hi:H.cumulative(m,2*n,true),masses:m}
}
function search(n){
 const q=shapes(n),ids=Object.keys(q)
 assert.equal(new Set(Object.values(q).map(signature)).size,6)
 const stats=Object.fromEntries(ids.map(id=>[id,exact(q[id])]))
 let best='base'
 for(const id of ids)if(stats[id].paid>=stats.base.paid&&stats[id].profit>stats[best].profit)best=id
 return {stats,best,compare:best==='base'?ids[1]:best}
}
function layout(order,q){
 return q.map(t=>({red:t.red.map(v=>order.red[v-1]).sort((a,b)=>a-b),blue:order.blue[t.blue-1]}))
}
module.exports={shapes,signature,search,layout,total}
