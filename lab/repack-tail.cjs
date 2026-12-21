'use strict'
const assert=require('node:assert/strict')
const R=require('./repack.cjs'),Q=require('./value-shapes.cjs')
const live=Q.shapes(50).two
const keys=['both','worst']
const seq=n=>Array.from({length:n},(_,i)=>i)
function matrix(){
 const singles=Array(50).fill(0),joint=seq(50).map(()=>new Int32Array(50))
 const list=new Int8Array(50)
 function count(u,v,groups){
  let n=0
  for(;u;u&=u-1)list[n++]=groups[0][31-Math.clz32(u&-u)]
  for(;v;v&=v-1)list[n++]=groups[1][31-Math.clz32(v&-v)]
  for(let a=0;a<n;a++){
   const i=list[a]
   singles[i]++
   for(let b=0;b<a;b++){
    const j=list[b]
    joint[i][j]++;joint[j][i]++
   }
  }
 }
 return {singles,joint,count}
}
function optimize(){
 const {singles,joint,count}=matrix()
 const {paid,profit}=require('./value-results.json').search[50].stats.two
 const options=[]
 const {clean,ref}=R.search(live,{onClean:count,onGroup:(ties,indices)=>{
  if(ties<paid-profit)options.push({ties,keep:indices().sort((a,b)=>a-b)})
 }})
 assert.equal(ref.profit,profit)
 const groups=R.sides(live),compatible=live.map((t,i)=>live.map((v,j)=>
  i!==j&&t.red.filter(x=>v.red.includes(x)).length<=1))
 function initial(keep){
  const q=R.assign(live,groups,keep),pair=Array(50).fill(-1)
  const light=seq(50).filter(i=>q[i].blue!==1)
  let T=0,W=0,min=0,max=0
  for(const i of light){
   const costs=light.filter(j=>compatible[i][j]).map(j=>joint[i][j])
   min+=Math.min(...costs);max+=Math.max(...costs)
   T+=singles[i]
   const j=light.find(j=>j!==i&&q[j].blue===q[i].blue)
   assert.ok(compatible[i][j])
   pair[i]=j
   if(i<j)W+=joint[i][j]
  }
  return {T,W,q,pair,light,min:Math.ceil(min/2),max:Math.floor(max/2)}
 }
 const tail=(T,W)=>({T,W,loss90:15*clean-T+W,loss85plus:15*clean-W})
 const old=initial(seq(20)),baseline=tail(old.T,old.W)
 function solve({keep,ties},mode){
  const {T,W,q,pair,light,min,max}=initial(keep)
  const lower=mode==='both'?old.W:0,upper=T-old.T+old.W
  if(lower>upper)return {reason:'singles'}
  if(min>upper||max<lower)return {reason:'bounds'}
  const distance=x=>Math.max(0,lower-x,x-upper)
  let w=W
  const swaps=[]
  while(distance(w)){
   let delta=distance(w),choice
   for(const i of light)for(const j of light){
    if(i>=j||pair[i]===j||!compatible[i][pair[j]]||!compatible[j][pair[i]])continue
    const next=w-joint[i][pair[i]]-joint[j][pair[j]]+joint[i][pair[j]]+joint[j][pair[i]]
    if(distance(next)<delta){delta=distance(next);choice=[i,j,next]}
   }
   if(!choice)return {reason:'local'}
   const [i,j,next]=choice,a=pair[i],b=pair[j],blue=q[i].blue
   q[i].blue=q[j].blue;q[j].blue=blue
   pair[a]=j;pair[b]=i;pair[i]=b;pair[j]=a
   swaps.push([i+1,j+1]);w=next
  }
  return {reason:'found',keep,ties,swaps,template:q,...tail(T,w)}
 }
 const result={baseline,candidates:options.length}
 for(const mode of keys){
  const counts={singles:0,bounds:0,local:0,found:0}
  const found=[]
  for(const o of options){
   const x=solve(o,mode)
   counts[x.reason]++
   if(x.reason==='found')found.push(x)
  }
  const lex=(a,b)=>{for(let i=0;i<20;i++)if(a.keep[i]!==b.keep[i])return a.keep[i]-b.keep[i];return 0}
  found.sort((a,b)=>a.ties-b.ties||a.loss90-b.loss90||a.loss85plus-b.loss85plus||lex(a,b))
  result[mode]={counts,winner:found[0]??null}
 }
 return result
}
module.exports={optimize,matrix}
