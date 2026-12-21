'use strict'
// Use only after SSQ.verify. A stored V9.4 lock, never the subsequent draw,
// supplies the target for each deterministic transition.
function stableTrack(db,state,S,A,R,lock){
 const requireValid=ok=>{if(!ok)throw Error('稳定五注留档不连续或核验失败')}
 const locks=db.frozen.locks,i=locks.findIndex(t=>t.target===lock.start)
 requireValid(lock.start==='2026147'&&lock.limit===180&&i>0&&locks[i-1].hash===lock.prior&&
  locks[i].hash===lock.parent&&locks[i].expected===lock.expected)
 const cutoff=date=>Date.parse(date+'T19:55:00+08:00')
 const time=Date.parse(lock.time)
 requireValid(time>=Date.parse(locks[i].time)&&time<cutoff(lock.expected))
 let previous=R.spread(S.unpack(S.finalize94(locks[i-1])))
 const same=(q,raw)=>S.plain(q)===S.plain(S.unpack(raw))
 requireValid(same(previous,lock.seed))
 const draws=new Map(db.draws.map(t=>[t.code,t]))
 const pairs=[]
 let pending=null
 for(let j=i;j<Math.min(locks.length,i+lock.limit);j++){
  const t=locks[j],code=t.target
  requireValid(state.checked.has(code)&&t.source===locks[j-1].target&&code>t.source&&
   Date.parse(t.time)<cutoff(t.expected)&&draws.has(t.source))
  const base=S.unpack(S.finalize94(t)),stable=A.next(previous,base)
  if(j===i)requireValid(same(stable,lock.tickets))
  const movement=A.align(previous,stable)
  const d=draws.get(code)
  if(!d){
   requireValid(j===locks.length-1&&code===state.r.next)
   pending={code,stable,base,movement}
   break
  }
  requireValid(Date.parse(t.time)<cutoff(d.date)&&(j!==i||time<cutoff(d.date)))
  const settle=tickets=>({...S.award({tickets},d,db.frozen.prices[code]),
   five:tickets.some(x=>S.score(x,d).red>=5)})
  pairs.push({code,base:settle(base),stable:settle(stable),red:movement.red,blue:movement.blue})
  previous=stable
 }
 const actual=db.draws.filter(d=>d.code>=lock.start).slice(0,lock.limit)
 requireValid(pairs.length===actual.length&&pairs.every((t,j)=>t.code===actual[j].code))
 requireValid(pairs.length===lock.limit||!state.r.next||pending?.code===state.r.next)
 return {pairs,pending}
}
if(typeof module!=='undefined')module.exports=stableTrack
