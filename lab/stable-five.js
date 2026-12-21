'use strict'
// No draws, prizes, system clock or random generator are inputs to these rules.
const StableFive=(()=>{
 function check(ok){if(!ok)throw Error('五注稳定性约束未通过')}
 function validate(q,spread=false){
  check(q.length===5&&new Set(q.map(t=>t.blue)).size===5)
  for(const t of q)check(Number.isInteger(t.blue)&&t.blue>=1&&t.blue<=16&&
   t.red.length===6&&new Set(t.red).size===6&&t.red.every(x=>Number.isInteger(x)&&x>=1&&x<=33))
  if(spread)check(new Set(q.flatMap(t=>t.red)).size===30)
 }
 // Rectangular minimum-cost assignment. Rows and columns scanned in ascending order.
 function assign(cost){
  const n=cost.length,m=cost[0].length
  check(n<=m&&cost.every(row=>row.length===m&&row.every(Number.isSafeInteger)))
  const u=Array(n+1).fill(0),v=Array(m+1).fill(0),owner=Array(m+1).fill(0),via=Array(m+1)
  for(let i=1;i<=n;i++){
   owner[0]=i
   let j=0
   const seen=Array(m+1).fill(false),slack=Array(m+1).fill(Infinity)
   do{
    seen[j]=true
    const row=owner[j]
    let next=0,d=Infinity
    for(let k=1;k<=m;k++)if(!seen[k]){
     const gap=cost[row-1][k-1]-u[row]-v[k]
     if(gap<slack[k]){via[k]=j;slack[k]=gap}
     if(slack[k]<d){d=slack[k];next=k}
    }
    for(let k=0;k<=m;k++){
     if(seen[k]){u[owner[k]]+=d;v[k]-=d}
     else slack[k]-=d
    }
    j=next
   }while(owner[j]!==0)
   do{const prev=via[j];owner[j]=owner[prev];j=prev}while(j!==0)
  }
  const out=Array(n)
  for(let j=1;j<=m;j++)if(owner[j])out[owner[j]-1]=j-1
  return out
 }
 const overlap=(a,b)=>a.red.filter(x=>b.red.includes(x)).length
 function align(previous,current){
  validate(previous);validate(current)
  const order=assign(previous.map(a=>current.map(b=>6*(6-overlap(a,b))+Number(a.blue!==b.blue))))
  const tickets=order.map(i=>current[i])
  const reds=tickets.map((t,i)=>6-overlap(previous[i],t))
  const blue=current.filter(t=>!previous.some(v=>v.blue===t.blue)).length
  return {order,tickets,reds,red:reds.reduce((a,b)=>a+b,0),blue}
 }
 function next(previous,base){
  validate(previous,true)
  const target=align(previous,base).tickets
  // Five slots per ticket can use only its six previous reds. One is free.
  // One additional target match dominates all 30 possible retention bonuses.
  const cost=previous.flatMap((p,i)=>Array.from({length:6},(_,j)=>Array.from({length:33},(_,x)=>{
   const old=p.red.includes(x+1)
   if(j<5&&!old)return 10000
   return (target[i].red.includes(x+1)?0:31)+(old?0:1)
  })))
  const ids=assign(cost)
  check(ids.every((x,i)=>cost[i][x]<10000))
  const q=previous.map((p,i)=>({red:ids.slice(6*i,6*i+6).map(x=>x+1).sort((a,b)=>a-b),blue:p.blue}))
  const missing=target.filter(t=>!q.some(v=>v.blue===t.blue))
  if(missing.length){
   const i=q.findIndex(t=>!target.some(v=>v.blue===t.blue))
   q[i].blue=missing.find(t=>t.blue===target[i].blue)?.blue??missing[0].blue
  }
  validate(q,true)
  check(q.every((t,i)=>overlap(t,previous[i])>=5)&&q.filter((t,i)=>t.blue!==previous[i].blue).length<=1)
  return q
 }
 return {assign,align,next,validate}
})()
if(typeof module!=='undefined')module.exports=StableFive
