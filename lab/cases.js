'use strict'
// Index of a draw in the trial is t. The latest market observation allowed is t - 1.
function cases14(){
 function word(a,b){
  if(![a,b].every(row=>row.length===4&&row.every(n=>Number.isSafeInteger(n)&&n>=0)))throw Error('市场记录不完整')
  return a.map((x,i)=>x>b[i]?'+':x<b[i]?'-':'=').join('')
 }
 function card(rows,t,lag=0){
  if(t<10||t>rows.length||![0,1].includes(lag))throw Error('历史不足')
  const ref=rows[t-1-lag].context
  if(!/^[+=-]{12}$/.test(ref))throw Error('状态长度错误')
  const bins=Array.from({length:13},()=>[])
  for(let j=t-5;j>=5;j--){
   const old=rows[j-1-lag].context
   let points=0
   for(let i=0;i<12;i++)points+=+(old[i]===ref[i])
   bins[points].push(j)
  }
  const selected=[],seen=new Set(),pool=new Set(),indexes=[]
  for(let s=12;s>=0;s--){
   for(const j of bins[s]){
    const q=rows[j].draw
    if(pool.size<20)pool.add(q.slice(0,6).join('-'))
    if(selected.length<5&&!seen.has(q[6])&&selected.every(a=>a.slice(0,6).filter(x=>q.slice(0,6).includes(x)).length<=1)){
     selected.push(q);indexes.push(rows[j].code);seen.add(q[6])
    }
    if(selected.length===5&&pool.size===20)return {tickets:selected,indexes,ref,pool}
   }
  }
  throw Error('无法组成五注')
 }
 function prepare(events,source){
  if(source.words.length!==events.length*4||events.at(-1)[0]!==source.through)throw Error('期号与状态不匹配')
  return events.map(([code,r,b],i)=>({code,draw:r.slice().sort((x,y)=>x-y).concat(b),context:source.words.slice(Math.max(0,4*(i-2)),4*(i+1))}))
 }
 return {word,card,prepare}
}
if(typeof module!=='undefined')module.exports=cases14
