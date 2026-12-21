'use strict'
// SSQ.verify validates each release, original and extra before this function runs.
function fusionTrack(db,state,S,F,lock){
 const check=ok=>{if(!ok)throw Error('双预算留档核验未通过')}
 const {locks,extras}=db.release13,first=locks.findIndex(t=>t.target===lock.start)
 const cutoff=d=>Date.parse(d+'T19:55:00+08:00')
 check(first>=0&&lock.start==='2026147'&&lock.limit===180&&lock.prior===locks[first].source&&
  extras[first].hash===lock.parent&&Date.parse(lock.time)>=Date.parse(extras[first].time)&&
  lock.expected===state.checked.get(lock.start)?.expected&&Date.parse(lock.time)<cutoff(lock.expected))
 const draws=new Map(db.draws.map(d=>[d.code,d])),pairs=[]
 let banks=lock.banks,prior=lock.prior,pending=null
 for(let i=first;i<Math.min(first+lock.limit,locks.length);i++){
  const {target:code,source}=locks[i],rec=state.checked.get(code)
  check(rec&&code>prior&&source===prior&&draws.has(source)&&Date.parse(extras[i].time)<cutoff(rec.expected))
  const groups=F.current(db,i,S),order=F.rank(code,groups,banks),w=F.mix(banks)
  const tickets={}
  for(const n of [5,50]){
   const dynamic=F.layout(order,n)
   if(i===first)check(dynamic.map(v=>v.red.concat(v.blue).map(S.pad).join('')).join('')===lock.tickets[n])
   tickets[n]={dynamic,base:n===5?groups[0]:fusionWidth(code,groups[0],S),
    equal:F.layout(F.rank(code,groups,F.initial()),n)}
  }
  const draw=draws.get(code)
  if(!draw){
   check(code===state.r.next&&i===locks.length-1)
   pending={code,w,tickets}
   break
  }
  check(Date.parse(extras[i].time)<cutoff(draw.date)&&(i!==first||Date.parse(lock.time)<cutoff(draw.date)))
  const row={code}
  for(const n of [5,50]){
   row[n]={}
   for(const [name,q] of Object.entries(tickets[n])){
    const prize=S.award({tickets:q},draw,db.frozen.prices[code])
    row[n][name]={...prize,five:q.some(v=>S.score(v,draw).red>=5)}
   }
  }
  const {next,log,equal}=F.update(banks,groups,draw)
  pairs.push({...row,log,equal})
  prior=code;banks=next
 }
 const actual=db.draws.filter(t=>t.code>=lock.start).slice(0,lock.limit)
 check(pairs.length===actual.length&&pairs.every((r,i)=>r.code===actual[i].code))
 check(pairs.length===lock.limit||!state.r.next||pending?.code===state.r.next)
 return {pending,pairs}
}
// Shared D50 source below is checked verbatim against width.cjs by the study.
function fusionWidth(code,base,S){
 const ok=b=>{if(!b)throw Error('D50 输入异常')}
 const assert={ok,match:(v,r)=>ok(r.test(v)),equal:(a,b)=>ok(a===b)}
function random(code, salt) {
  let seed=(Number(code)^salt)>>>0
  return n=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return Math.floor((seed>>>0)/4294967296*n)
  }
}
function shuffle(a,next){
  for(let i=a.length-1;i>0;i--){
    const j=next(i+1),tmp=a[j];a[j]=a[i];a[i]=tmp
  }
  return a
}
const balls=n=>Array.from({length:n},(_,i)=>i+1)
const overlap=(a,b)=>a.filter(v=>b.includes(v)).length

// Neither the actual draw nor current sales enter this function.
function expand(code,base){
  assert.match(code,/^\d{7}$/)
  assert.equal(base.length,5)
  const blues=base.map(t=>t.blue)
  assert.equal(new Set(blues).size,5)
  assert.ok(base.every((t,i)=>S.valid(t)&&base.slice(0,i).every(u=>overlap(t.red,u.red)<=1)))
  const redRng=random(code,0x738fc913),blueRng=random(code,0x98d732e7)
  const order=blues.concat(shuffle(balls(16).filter(b=>!blues.includes(b)),blueRng))
  while(order.length<50) order.push(...shuffle(balls(16),blueRng))
  const q=base.slice()
  const use=new Uint8Array(34)
  for(const t of base)for(const v of t.red)use[v]++
  // Choose the least used six after shuffling ties. Keep five-red neighborhoods disjoint.
  for(let i=5;i<50;i++){
    for(let k=0;;k++){
      if(k>=500)throw Error('无法生成互异的六红')
      const a=shuffle(balls(33),redRng)
      if(k<6)a.sort((u,v)=>use[u]-use[v])
      const red=a.slice(0,6).sort((u,v)=>u-v)
      if(q.some(t=>overlap(red,t.red)>3))continue
      q.push({red,blue:order[i]})
      red.forEach(v=>use[v]++)
      break
    }
  }
  return q
}
 return expand(code,base)
}
if(typeof module!=='undefined')module.exports={fusionTrack,fusionWidth}
