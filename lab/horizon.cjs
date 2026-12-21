'use strict'
const assert=require('node:assert/strict')
const F=require('./fusion.js'),frontier=require('./frontier.cjs')
const total=17721088
// DP state is the number of consecutive losses, with the threshold absorbing.
function streak(p,days=180,k=30){
 let a=Array(k).fill(0),crossed=0
 a[0]=1
 for(let i=0;i<days;i++){
  crossed+=a[k-1]*(1-p)
  a=[p*a.reduce((v,x)=>v+x,0),...a.slice(0,-1).map(v=>v*(1-p))]
 }
 return crossed
}
// Each entry is [fixed prizes in units of 5, contains a floating prize, multiplicity].
// The absorbing state is cleared only at the full horizon cost, not today's cost.
function cumulative(masses,cost,upper,days=180){
 const target=days*cost/5
 const dist=new Map()
 for(const [amount,top,count] of masses){
  const k=Math.min(target,top&&upper?target:amount)
  dist.set(k,(dist.get(k)||0)+count/total)
 }
 let a=new Float64Array(target+1),b=new Float64Array(target+1)
 a[0]=1
 for(let i=0;i<days;i++){
  b.fill(0)
  for(const [payout,p] of dist){
   const m=target-payout
   for(let j=0;j<m;j++)b[j+payout]+=a[j]*p
   let over=0
   for(let j=m;j<=target;j++)over+=a[j]
   b[target]+=over*p
  }
  const tmp=a;a=b;b=tmp
 }
 assert.ok(Math.abs(a.reduce((v,x)=>v+x,0)-1)<1e-10)
 return a[target]
}
function histogram(q){
 const masks=q.map(t=>Uint8Array.from({length:34},(_,v)=>+t.red.includes(v)))
 const blues=q.map(t=>t.blue-1)
 const freq=new Int32Array(16),extra=new Int32Array(16)
 for(const k of blues)freq[k]++
 const hist=[new Uint32Array(601*q.length+1),new Uint32Array(601*q.length+1)]
 for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
 for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
  extra.set(freq)
  let cash=0,top=0
  for(let j=0;j<q.length;j++){
   const m=masks[j],r=m[a]+m[b]+m[c]+m[d]+m[e]+m[f]
   if(r<3)continue
   const k=blues[j]
   if(r===3)extra[k]++
   else if(r===4){cash+=2;extra[k]+=37}
   else if(r===5){cash+=40;extra[k]+=559}
   else {top=1;extra[k]--}
  }
  for(let k=0;k<16;k++)hist[top][cash+extra[k]]++
 }
 const masses=[]
 hist.forEach((h,top)=>h.forEach((count,p)=>{if(count)masses.push([p,top,count])}))
 return masses
}
function horizon(n,key){
 const q=F.shape(n,key),masses=histogram(q),cost=n*2
 const count=f=>masses.reduce((s,[v,top,c])=>s+(f(v*5,top)?c:0),0)
 assert.equal(count(()=>true),total)
 assert.equal(count((_,t)=>t),n*16)
 for(const [i,v] of q.entries())for(const u of q.slice(0,i))
  assert.ok(v.red.filter(x=>u.red.includes(x)).length<=(v.blue===u.blue?1:2))
 const hit=count((v,t)=>t||v>0),paid=count((v,t)=>t||v>=cost),profit=count((v,t)=>t||v>cost)
 const floor=Math.min(...masses.filter(x=>!x[1]).map(x=>x[0]*5))
 const ref=frontier.exact(q)
 assert.deepEqual([floor,hit,paid,profit,7873*n,178*n,n,n*15],
  [ref.floor,ref.hit,ref.paid,ref.profit,ref.top4,ref.top3,ref.first,ref.second])
 const lo=cumulative(masses,cost,false),hi=cumulative(masses,cost,true)
 assert.ok(lo<=hi&&hi-lo<=1-(1-16*n/total)**180+1e-11)
 return {key,counts:F.profiles[n][key],eligible:n===5?F.profiles[n][key].length>=3:floor>=10,
  ...ref,run:streak(paid/total),lo,hi,masses}
}
function all(){
 const result={}
 for(const n of [5,50]){
  const profiles=Object.keys(F.profiles[n]).map(key=>horizon(n,key))
  const best=profiles.filter(x=>x.eligible).sort((a,b)=>b.paid-a.paid)[0]
  assert.equal(best.key,F.primary(n))
  result[n]=profiles
 }
 return result
}
module.exports={histogram,streak,cumulative,horizon,all}
