'use strict'
const assert=require('node:assert/strict')
const P=require('./margin-policy.cjs'),J=require('./joint-model.cjs')
const {generator}=require('./tie-policy.cjs')
const arms=['all','density','value','mix'],names=['uniform','copy',...arms]
const seq=n=>Array.from({length:n},(_,i)=>i)
const map=(ids,f)=>Object.fromEntries(ids.map(k=>[k,f(k)]))
const redRank=r=>J.rank(r)
function terms(red){
 const pairs=[],triples=[]
 for(let i=0;i<6;i++)for(let j=0;j<i;j++){
  const k=34*red[i]+red[j]
  pairs.push(k)
  for(let h=0;h<j;h++)triples.push(34*k+red[h])
 }
 return {pairs,triples}
}
function encode(row){
 const [code,balls,sales,c1,c2,a,b]=row
 const red=balls.slice(0,6)
 assert.ok(sales>0&&red.every((x,i)=>x>0&&x<=33&&(!i||red[i-1]<x)))
 const cash=(x,n)=>{
  const v=Math.floor((x||0)*n/(n+1))
  return v>1e4?v*4:v*5
 }
 return {code,red,blue:balls[6],density:(c1+c2)/sales,value:cash(a,c1)+15*cash(b,c2),
  id:redRank(red),...terms(red)}
}
function frequencies(pool){
 const pairs=new Int16Array(34**2),triples=new Int16Array(34**3),blues=new Int16Array(17)
 for(const r of pool){
  for(const k of r.pairs)pairs[k]++
  for(const k of r.triples)triples[k]++
  blues[r.blue]++
 }
 return {pairs,triples,blues}
}
function redScore(features,model){
 let p=0,t=0
 for(const k of features.pairs)p+=model.pairs[k]
 for(const k of features.triples)t+=model.triples[k]
 // (400 / C(33,3)) / (225 / C(33,2)) = 16 / 93.
 return 16*p+93*t
}
function train(past,code){
 const window=past.slice(-720)
 assert.ok(window.length===720&&window[719].code<code)
 const top=k=>window.slice().sort((a,b)=>b[k]-a[k]||Number(b.code)-Number(a.code)).slice(0,180)
 const density=top('density'),value=top('value')
 const models={all:frequencies(window),density:frequencies(density),value:frequencies(value)}
 const copy=[],used=new Set()
 for(const t of density)if(!used.has(t.id)){
  copy.push({red:t.red,blue:t.blue});used.add(t.id)
  if(copy.length===50)break
 }
 assert.equal(copy.length,50)
 const random=generator(Number(code)^1614),blue=seq(16).map(i=>i+1)
 for(let i=15;i>0;i--){
  const j=random(i+1)
  ;[blue[i],blue[j]]=[blue[j],blue[i]]
 }
 function count(k,b){
  return k==='mix'?models.density.blues[b]+models.value.blues[b]:models[k].blues[b]
 }
 const ranks=map(arms,k=>blue.slice().sort((a,b)=>count(k,b)-count(k,a)))
 function bucket(i){
  const rows=seq(16).map(j=>{
   const id=i+P.bins*j,red=P.unrank(id),v=terms(red)
   const all=redScore(v,models.all),density=redScore(v,models.density),value=redScore(v,models.value)
   return {id,red,all,density,value,mix:density+value}
  })
  return {uniform:rows,...map(arms,k=>rows.slice().sort((a,b)=>b[k]-a[k]||a.id-b.id))}
 }
 // One stream for both budgets, with the same first five bucket draws.
 function portfolios(){
  const rng=generator(Number(code)^0xa5f32419^1614),ids=new Set()
  while(ids.size<50)ids.add(rng(P.bins))
  const samples=Array.from(ids,i=>{
   const pool=bucket(i),j=rng(16)
   return {uniform:pool.uniform[j].red,...map(arms,k=>pool[k][j%4].red)}
  })
  return map([5,50],n=>map(names,k=>k==='copy'?copy.slice(0,n):samples.slice(0,n).map((s,i)=>({
   red:s[k],blue:(k==='uniform'?blue:ranks[k])[n===5?Math.floor(i/2):Math.max(0,Math.floor((i-18)/2))]
  }))))
 }
 function evaluate(row){
  assert.equal(row[0],code)
  const id=redRank(row[1]),pool=bucket(id%P.bins)
  return map(arms,k=>({
   red:pool[k].findIndex(x=>x.id===id)+1,blue:ranks[k].indexOf(row[1][6])+1
  }))
 }
 return {portfolios,evaluate,models,ranks,copy,bucket}
}
function weights(n,red,blue){
 const w=red<=4?4:0
 const c=n===5?(blue<=2?2:blue===3?1:0):(blue===1?20:2)
 return {red:w,first:16*w*c/n,second:16*w*(n-c)/(15*n)}
}
function gate(history,code){
 assert.ok(history.length>=360)
 const parts=[history.slice(-360,-180),history.slice(-180)]
 const estimates=parts.map(b=>P.mean(b)+P.fixed+P.extra(code)-2)
 return {estimates,positive:estimates.every(x=>x>0)}
}
module.exports={arms,names,map,terms,encode,train,weights,gate,redScore,frequencies}
