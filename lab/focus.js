'use strict'
// Each swap preserves every ball's exposure. Both the time blocks and the order of choices are fixed.
const Focus=(()=>{
 const matrix=()=>new Int32Array(34*34)
 function add(m,draw,k){
  for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
   const a=draw[i],b=draw[j]
   m[a*34+b]+=k;m[b*34+a]+=k
  }
 }
 function tracker(){
  const history=[],delta=[],mats=[matrix(),matrix(),matrix()]
  function observe(red,diff=null){
   for(let b=0;b<3;b++){
    const j=history.length-180*b
    if(j>=0)add(mats[b],b?history[j]:red,1)
    if(j>=180)add(mats[b],history[j-180],-1)
   }
   history.push(red.slice(0,6))
   if(history.length>540)history.shift()
   if(diff!==null){delta.push(diff);if(delta.length>180)delta.shift()}
  }
  function predict(base,alt){
   const cols=[0,1,2].map(b=>delta.slice(60*b,60*(b+1)).reduce((a,v)=>a+v,0))
   const guard=delta.length===180&&cols.filter(d=>d<0).length>=2
   const onlyBlue=guard?base:alt
   const onlyRed=alt.map(t=>t.slice())
   let best=null
   if(history.length===540)for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){
    const A=alt[i].slice(0,6),B=alt[j].slice(0,6)
    for(const x of A)for(const y of B){
     if(A.includes(y)||B.includes(x))continue
     const gains=mats.map(m=>{
      let v=0
      for(const z of A)if(z!==x)v+=m[y*34+z]-m[x*34+z]
      for(const z of B)if(z!==y)v+=m[x*34+z]-m[y*34+z]
      return v
     })
     const min=Math.min(...gains),total=gains[0]+gains[1]+gains[2]
     if(min<1||best&&(min<best.min||min===best.min&&total<=best.total))continue
     const lhs=A.map(n=>n===x?y:n),rhs=B.map(n=>n===y?x:n)
     const ok=alt.every((q,k)=>k===i||k===j||[lhs,rhs].every(t=>q.slice(0,6).filter(a=>t.includes(a)).length<=1))
     if(ok)best={min,total,gains,i,j,lhs,rhs}
    }
   }
   if(best){
    const {i,j,lhs,rhs}=best
    onlyRed[i]=lhs.sort((a,b)=>a-b).concat(alt[i][6])
    onlyRed[j]=rhs.sort((a,b)=>a-b).concat(alt[j][6])
   }
   const combined=onlyRed.map((t,i)=>t.slice(0,6).concat(onlyBlue[i][6]))
   return {arms:[base,alt,onlyBlue,onlyRed,combined],guard,swap:!!best,cols}
  }
  return {observe,predict}
 }
 return {tracker}
})()
if(typeof module!=='undefined')module.exports=Focus
