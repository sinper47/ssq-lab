'use strict'
// Shape-preserving alternative. Evaluation-only conditional permutations
// are isolated from the unconditional, pre-draw portfolio generator.
const {generator,forms}=require('./tie-policy.cjs')
const {mean}=require('./margin-policy.cjs')
const assert=require('node:assert/strict')
const seq=n=>Array.from({length:n},(_,i)=>i+1)
const shapes={5:forms[5].base,50:forms[50].test}
const slots=Object.fromEntries([5,50].map(n=>[n,shapes[n].map(t=>{
 const mask=new Set(t.red)
 return t.red.concat(seq(33).filter(x=>!mask.has(x))).map(x=>x-1)
})]))
function shuffle(a,rand){
 for(let i=a.length-1;i>0;i--){
  const j=rand(i+1),x=a[j];a[j]=a[i];a[i]=x
 }
 return a
}
function stream(code,n,batch){
 return generator((+code^1613^Math.imul(n,0x85ebca6b)^Math.imul(batch,0x9e3779b9))>>>0)
}
function compare(a,b){return a.value-b.value||a.tie-b.tie}
const asc=(a,b)=>a-b
function candidate(n,labels,crowd,rand,save=false){
 let total=0
 const reds=[]
 for(const t of shapes[n]){
  const r=t.red.map(i=>labels[i-1]).sort(asc)
  total+=crowd.estimate(r)
  if(save)reds.push(r)
 }
 return {value:Math.round(total/n*1e8),tie:rand(2**32),reds}
}
function choose(code,n,crowd,replica=0){
 assert.ok(replica===0||Number.isInteger(replica)&&replica>=3)
 const rand=stream(code,n,replica)
 const blue=shuffle(seq(16),rand)
 const trials=seq(8).map(()=>candidate(n,shuffle(seq(33),rand),crowd,rand,true))
 let pick=0
 for(let i=1;i<8;i++)if(compare(trials[i],trials[pick])<0)pick=i
 const make=i=>trials[i].reds.map((red,j)=>({red,blue:blue[shapes[n][j].blue-1]}))
 return {pick,control:make(0),selected:make(pick)}
}
function conditionalLabels(n,red,rest,rand){
 const positions=slots[n][rand(n)],labels=new Array(33)
 const pool=shuffle(red.slice(),rand).concat(shuffle(rest.slice(),rand))
 for(let i=0;i<33;i++)labels[positions[i]]=pool[i]
 return labels
}
function beatSeven(h){
 let p=1
 for(let i=0;i<7;i++)p*=(h-i)/(32-i)
 return p
}
function evaluateWeight(code,n,crowd,red,batch){
 assert.ok(batch===1||batch===2)
 const rand=stream(code,n,batch)
 const rest=seq(33).filter(v=>!red.includes(v))
 assert.ok(red.length===6&&rest.length===27)
 const ordinary=seq(32).map(()=>candidate(n,shuffle(seq(33),rand),crowd,rand))
 const counts=seq(32).map(()=>{
  const matched=candidate(n,conditionalLabels(n,red,rest,rand),crowd,rand)
  return ordinary.filter(other=>compare(matched,other)<0).length
 })
 return {weight:8*mean(counts.map(beatSeven)),counts}
}
module.exports={choose,conditionalLabels,evaluateWeight,beatSeven,shapes}
