'use strict'
const assert=require('node:assert/strict')
const F=require('./fusion.js'),Q=require('./value-shapes.cjs')
const sizes=[5,50],arms=['base','test','dynamic']
const objects=(keys,fn)=>Object.fromEntries(keys.map(k=>[k,fn(k)]))
const forms=objects(sizes,n=>{
 const q=Q.shapes(n)
 return {base:q.base,test:n===5?q.within:q.two}
})
const comb=(n,k)=>{
 if(k<0||k>n)return 0
 let v=1
 for(let j=1;j<=k;j++)v=v*(n-j+1)/j
 return v
}
function matches(size,wins,take){
 assert.ok(take<=size&&wins>=0&&wins<=size)
 return Array.from({length:take+1},(_,i)=>comb(wins,i)*comb(size-wins,take-i)/comb(size,take))
}
function convolve(a,b){
 const z=Array(a.length+b.length-1).fill(0)
 for(const [i,x] of a.entries())for(const [j,y] of b.entries())z[i+j]+=x*y
 return z
}
function groupsOf(order,counts){
 const out=[]
 for(let j=0;j<order.length;j++){
  if(!j||counts[order[j]]!==counts[order[j-1]])out.push([])
  out.at(-1).push(j+1)
 }
 return out
}
// Inputs are the five pre-draw groups. Ranking and the policy never read today's result.
function prepare(code,groups){
 const order=F.rank(code,groups,F.initial())
 const r=Array(34).fill(0),b=Array(17).fill(0)
 for(const q of groups)for(const t of q){
  b[t.blue]++
  for(const v of t.red)r[v]++
 }
 return {order,red:groupsOf(order.red,r),blue:groupsOf(order.blue,b)}
}
function observed(setup,d){
 const red=[0,...setup.order.red.map(x=>Number(d.red.includes(x)))]
 const blue=setup.order.blue.indexOf(d.blue)+1
 assert.ok(red.reduce((a,x)=>a+x,0)===6&&blue>0)
 const bins=setup.red.map(pos=>({pos,wins:pos.reduce((s,i)=>s+red[i],0)}))
 const blueBin=setup.blue.find(a=>a.includes(blue))
 const lookup=[]
 bins.forEach((bin,i)=>{for(const v of bin.pos)lookup[v]=i})
 return {red,blue,bins,blueBin,lookup,special:d.code>='2026014'&&d.code<='2026075'}
}
function distribution(obs,slots){
 const counts=Array(obs.bins.length).fill(0)
 for(const v of slots)counts[obs.lookup[v]]++
 let dist=[1]
 counts.forEach((k,j)=>{
  if(k)dist=convolve(dist,matches(obs.bins[j].pos.length,obs.bins[j].wins,k))
 })
 return dist
}
const modes=['original','red','blue','both']
function blank(){return {first:0,second:0,third:0,fourth:0,fifth:0,sixth:0,fu:0}}
function increment(a,p,b,special){
 a.first+=p[6]*b
 a.second+=p[6]*(1-b)
 a.third+=p[5]*b
 a.fourth+=p[5]*(1-b)+p[4]*b
 a.fifth+=p[4]*(1-b)+p[3]*b
 a.sixth+=(p[0]+p[1]+p[2])*b
 if(special)a.fu+=p[3]*(1-b)
}
function expectation(obs,q,price){
 const out=objects(modes,blank)
 for(const t of q){
  const r=t.red.reduce((s,j)=>s+obs.red[j],0)
  const actual=Array(7).fill(0)
  actual[r]=1
  const p=distribution(obs,t.red)
  const b=Number(obs.blue===t.blue),pb=Number(obs.blueBin.includes(t.blue))/obs.blueBin.length
  increment(out.original,actual,b,obs.special)
  increment(out.red,p,b,obs.special)
  increment(out.blue,actual,pb,obs.special)
  increment(out.both,p,pb,obs.special)
 }
 for(const a of Object.values(out)){
  a.fixed=a.third*3000+a.fourth*200+a.fifth*10+a.sixth*5+a.fu*5
  a.floating=a.first*(price.p1m??0)+a.second*price.p2m
  a.unknown=price.p1m==null?a.first:0
 }
 return out
}
function select(history){
 assert.ok(history.length>=180)
 const deltas=Array.from({length:3},(_,i)=>{
  const start=history.length-180+i*60
  return history.slice(start,start+60).reduce((s,v)=>s+v,0)
 })
 return {deltas,arm:deltas.every(v=>v>.01)?'test':'base'}
}
function history(){
 const seen=objects(sizes,()=>[])
 let previous=''
 function choose(){
  return objects(sizes,n=>select(seen[n]))
 }
 function settle(setup,d){
  assert.ok(previous<d.code)
  const obs=observed(setup,d)
  const bySize=objects(sizes,n=>{
   const a=objects(['base','test'],k=>expectation(obs,forms[n][k],d.price))
   seen[n].push(a.test.both.fixed-a.base.both.fixed)
   return a
  })
  previous=d.code
  return {obs,bySize}
 }
 return {choose,settle}
}
// Mulberry32. A single seeded stream is consumed in draw, path, red, blue order.
function generator(seed=1610){
 return function random(n){
  seed=(seed+0x6D2B79F5)>>>0
  let t=Math.imul(seed^(seed>>>15),1|seed)
  t^=t+Math.imul(t^(t>>>7),61|t)
  return Math.floor(((t^(t>>>14))>>>0)*n/4294967296)
 }
}
function sample(obs,random,red){
 // Only the positions occupied by winning labels matter. Their entire subset
 // is drawn once per bucket, keeping all ticket outcomes dependent.
 for(const {pos,wins} of obs.bins){
  let left=wins,remain=pos.length
  for(const j of pos){
   red[j]=Number(left>0&&(left===remain||random(remain)<left))
   left-=red[j];remain--
  }
 }
 return obs.blueBin[random(obs.blueBin.length)]
}
module.exports={sizes,arms,modes,objects,forms,matches,convolve,prepare,observed,distribution,expectation,select,history,generator,sample}
