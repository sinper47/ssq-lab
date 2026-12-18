'use strict'
// A local search, using only tickets produced before the draw.
// Move one of the six main reds towards (or away from) a group in the other forecasters.
// A maximum of one shared number keeps each ticket's four-red neighbourhood disjoint.
const P=require('../v13/engine.js')()
const overlap=(a,b)=>a.reduce((n,v)=>n+Number(b.includes(v)),0)
function reds(q,other,dir=1){
 const sets=q.map(t=>t.slice(0,6))
 const votes=other.flat().map(t=>t.slice(0,6))
 const support=r=>votes.reduce((s,t)=>{const n=overlap(r,t);return s+n*(n-1)/2},0)
 let best=0,out=q
 for(const [i,r] of sets.entries()){
  const prev=support(r)
  for(let x=0;x<6;x++)for(let y=1;y<=33;y++){
   if(r.includes(y))continue
   const next=r.slice();next[x]=y
   if(sets.some((s,j)=>i!==j&&overlap(s,next)>1))continue
   const gain=dir*(support(next)-prev)
   if(gain>best){
    out=q.slice()
    out[i]=next.sort((a,b)=>a-b).concat(q[i][6])
    best=gain
   }
  }
 }
 return out
}
const colors=q=>q.map(t=>t[6])
const covers=(q,b)=>+colors(q).includes(b)
function tracker(){
 const diff=[]
 return {
  observe(groups,blue){
   // Only draws on which the two forecasts differed in their blue-ball result carry evidence.
   const d=covers(groups[0],blue)-covers(groups[1],blue)
   if(d){diff.push(d);if(diff.length>32)diff.shift()}
  },
  options(groups){
   const [a,b,,c,d,base]=groups
   const red=[base]
   for(const other of [[c],[d],[c,d]])for(const dir of [1,-1])red.push(reds(base,other,dir))
   const blue=[base,a,b]
   for(const size of [4,8,16,32]){
    const vote=diff.slice(-size).reduce((x,y)=>x+y,0)
    for(const threshold of [1,3]){
     blue.push(diff.length>=size&&Math.abs(vote)>=threshold?(vote>0?a:b):base)
    }
   }
   return {red,blue}
  }
 }
}
function merge(q,b){
 const ordered=colors(b)
 return q.map((t,i)=>t.slice(0,6).concat(ordered[i]))
}
function predict(groups){return reds(groups[5],[groups[3],groups[4]])}
module.exports={tracker,merge,predict}
