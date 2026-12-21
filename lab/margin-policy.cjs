'use strict'
const assert=require('node:assert/strict')
const J=require('./joint-model.cjs')
const {generator}=require('./tie-policy.cjs')
const bins=J.reds/16
const names=['uniform','low','high','one','adaptive']
const seq=n=>Array.from({length:n},(_,i)=>i)
const sum=a=>a.reduce((s,x)=>s+x,0)
const mean=a=>sum(a)/a.length
const choose=seq(34).map(()=>Array(7).fill(0))
for(let i=0;i<=33;i++)for(let j=0;j<=Math.min(i,6);j++)
 choose[i][j]=j?choose[i-1][j-1]+choose[i-1][j]:1
function unrank(id){
 assert.ok(Number.isInteger(id)&&id>=0&&id<J.reds)
 const red=[]
 let x=32
 for(let k=6;k>0;k--){
  while(choose[x][k]>id)x--
  red.unshift(x+1)
  id-=choose[x--][k]
 }
 return red
}
function order(bucket,crowd){
 assert.ok(Number.isInteger(bucket)&&bucket>=0&&bucket<bins)
 return seq(16).map(j=>{
  const id=bucket+j*bins,red=unrank(id)
  return {id,red,z:Math.round(crowd.estimate(red)*1e8)}
 }).sort((a,b)=>a.z-b.z||a.id-b.id)
}
function position(red,crowd){
 const id=J.rank(red)
 const k=order(id%bins,crowd).findIndex(o=>o.id===id)
 assert.ok(k>=0)
 return k
}
function weights(k,action){
 assert.ok(Number.isInteger(k)&&k>=0&&k<16)
 assert.ok(['uniform','low'].includes(action))
 const w={uniform:1,low:k<4?4:0,high:k>=12?4:0,one:k===0?16:0}
 return {...w,adaptive:w[action]}
}
// Construct all arms with the same buckets and colour permutation, before observing the draw.
function portfolios(code,crowd,action){
 assert.match(code,/^\d{7}$/)
 const rand=generator(Number(code)^1613),used=new Set(),blue=seq(16).map(i=>i+1)
 while(used.size<50)used.add(rand(bins))
 const samples=[...used].map(bucket=>{
  const a=order(bucket,crowd),k=rand(16)
  return {uniform:a[k].red,low:a[k%4].red,high:a[12+k%4].red,one:a[0].red}
 })
 for(let i=15;i>0;i--){
  const j=rand(i+1)
  ;[blue[j],blue[i]]=[blue[i],blue[j]]
 }
 const out={5:{},50:{}}
 for(const n of [5,50])for(const name of names){
  const key=name==='adaptive'?action:name
  out[n][name]=samples.slice(0,n).map((v,i)=>({
   red:v[key],blue:blue[n===5?Math.floor(i/2):Math.max(0,Math.floor((i-18)/2))]
  }))
 }
 return out
}
const levy=x=>x>10000?x*.2:0
const divide=(unit,n)=>n&&unit?Math.floor(unit*n/(n+1)):0
const active=code=>code>='2026014'&&code<='2026075'
const fixed=(162*3000+7695*200+137475*10+1043640*5)/J.space
const extra=code=>active(code)?58500*15*5/J.space:0
const modes=['first','second','pre','optimistic','missing']
function prices(row){
 const [,,,c1,c2,a,b]=row
 const x=divide(a,c1),y=divide(b,c2)
 assert.ok(y>=0&&b>0&&(!c1||a>0))
 const first=(x-levy(x))/J.space,second=15*(y-levy(y))/J.space
 return {first,second,pre:(x+15*y)/J.space,optimistic:(1e7+15*b)/J.space,
  missing:(c1?first:8e6/J.space)+second}
}
function decide(past,code){
 assert.ok(past.length>=360)
 const blocks=[past.slice(-360,-180),past.slice(-180)]
 const gains=blocks.map(b=>mean(b.map(t=>t.low.net-t.uniform.net)))
 const action=gains.every(x=>x>0)?'low':'uniform'
 const estimates=blocks.map(b=>mean(b.map(t=>t[action].net-extra(t.code)))+extra(code))
 return {gains,action,estimates,positive:estimates.every(x=>x>0)}
}
function score(code,g,center,w){
 const a={}
 for(const k of modes)a[k]=g[k]+(w-1)*(g[k]-center[k])
 const base=fixed+extra(code)-2
 return {w,first:a.first,second:a.second,net:base+a.first+a.second,
  raw:base+w*(g.first+g.second),pre:base+a.pre,optimistic:base+a.optimistic,missing:base+a.missing}
}
function rolling(){
 const crowd=J.crowd(),history=[],daily=[]
 let prev='',pending=null
 function initialize(rows){
  assert.equal(rows.length,817)
  assert.equal(history.length,0)
  for(const row of rows){
   assert.ok(prev<row[0])
   crowd.observe(row);prev=row[0]
  }
  // The payment control needs only 180 draws. Two early draws have no second-prize unit.
  history.push(...rows.slice(-180).map(prices))
 }
 function predict(code,play=false){
  assert.ok(!pending&&prev&&code>prev)
  const decision=daily.length>=360?decide(daily,code):null
  if(play)assert.ok(decision)
  const window=history.slice(-180)
  const center=Object.fromEntries(modes.map(k=>[k,mean(window.map(v=>v[k]))]))
  pending={code,decision,center}
  return {decision,groups:play?portfolios(code,crowd,decision.action):null}
 }
 function observe(row){
  assert.equal(row[0],pending?.code)
  const {code,decision,center}=pending
  const g=prices(row),k=position(row[1].slice(0,6),crowd),w=weights(k,decision?.action??'uniform')
  const result={code,k,decision,center,g}
  for(const name of names)result[name]=score(code,g,center,w[name])
  daily.push(result);history.push(g);crowd.observe(row)
  pending=null;prev=code
  return result
 }
 return {initialize,predict,observe}
}
module.exports={unrank,order,position,weights,rolling,portfolios,prices,score,decide,
 active,fixed,extra,levy,bins,names,sum,mean}
