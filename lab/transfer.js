'use strict'
// A label permutation preserves distinctness, with the most recent pair aligned exactly.
function translate(rows,j,t){
 const red=Array.from({length:34},(_,i)=>i),blue=red.slice(0,17)
 function swap(map,x,y){
  if(x===y)return
  const u=map.indexOf(x),v=map.indexOf(y)
  if(u<1||v<1)throw Error('号码映射无效')
  map[u]=y;map[v]=x
 }
 for(let k=3;k>=1;k--){
  const a=rows[j-k].draw,b=rows[t-k].draw
  const x=a.slice(0,6).map(n=>red[n]),y=b.slice(0,6)
  const outside=x.filter(n=>!y.includes(n)).sort((a,b)=>a-b)
  const inside=y.filter(n=>!x.includes(n)).sort((a,b)=>a-b)
  outside.forEach((r,i)=>swap(red,r,inside[i]))
  swap(blue,blue[a[6]],b[6])
 }
 const d=rows[j].draw
 return d.slice(0,6).map(n=>red[n]).sort((a,b)=>a-b).concat(blue[d[6]])
}
function transfer(rows,t,lag=0){
 if(t<10||t>rows.length||![0,1].includes(lag))throw Error('历史不足')
 const ref=rows[t-1-lag].context,bins=Array.from({length:13},()=>[])
 for(let j=t-5;j>=5;j--){
  const old=rows[j-1-lag].context
  let points=0
  for(let i=0;i<12;i++)points+=+(old[i]===ref[i])
  bins[points].push(j)
 }
 const tickets=[],indexes=[]
 for(const j of bins.reverse().flat()){
  const q=translate(rows,j,t)
  if(tickets.some(a=>a[6]===q[6]||a.slice(0,6).filter(x=>q.slice(0,6).includes(x)).length>=2))continue
  tickets.push(q);indexes.push(rows[j].code)
  if(tickets.length===5)return {tickets,indexes}
 }
 throw Error('无法组成五注')
}
module.exports={transfer,translate}
