'use strict'
// The rule uses only the ordered V9.4 tickets. No draw, phase or market input.
const V94Red=(()=>{
 function spread(q){
  if(q.length!==5||new Set(q.map(t=>t.blue)).size!==5)throw Error('需要五组不同蓝球')
  const seen=new Set(),slots=[]
  const out=q.map(({blue,red},i)=>{
   if(red.length!==6||new Set(red).size!==6||!Number.isInteger(blue)||blue<1||blue>16)
    throw Error('五注格式异常')
   red.forEach((x,j)=>{
    if(!(Number.isInteger(x)&&x>=1&&x<=33))throw Error('红球越界')
    if(seen.has(x))slots.push({i,j,x})
    seen.add(x)
   })
   return {blue,red:red.slice()}
  })
  // Keep first copies. On the number line uncrossing cannot increase L1 cost.
  // DP chooses a sorted subset of unused numbers; skip higher values on ties.
  slots.sort((a,b)=>a.x-b.x||a.i-b.i)
  const best=[{cost:0,values:[]}]
  for(let y=1;y<=33;y++)if(!seen.has(y)){
   for(let k=Math.min(slots.length,best.length);k>0;k--){
    const cost=best[k-1].cost+Math.abs(y-slots[k-1].x)
    if(!best[k]||cost<best[k].cost)best[k]={cost,values:best[k-1].values.concat(y)}
   }
  }
  slots.forEach(({i,j},k)=>out[i].red[j]=best[slots.length].values[k])
  for(const t of out)t.red.sort((a,b)=>a-b)
  return out
 }
 return {spread}
})()
if(typeof module!=='undefined')module.exports=V94Red
