'use strict'
// Call only after SSQ.verify. Launch-period and pre-launch amounts are never combined
// into the official totals. R30 is a precommitted transform, not an extra official set.
function review94(db,state,S,rule,lock) {
 const requireValid=ok=>{if(!ok)throw Error('V9.4 复盘核验失败')}
 const draws=new Map(db.draws.map(d=>[d.code,d]))
 const scores=new Map(db.tracking.series.map(t=>[t.code,t.scores[0]]))
 const settled=[],pairs=[]
 let prior=null
 const first=db.frozen.locks.find(x=>x.target===lock.start)
 requireValid(first?.hash===lock.parent&&first.expected===lock.expected&&
   Date.parse(lock.time)>=Date.parse(first.time)&&Date.parse(lock.time)<Date.parse(lock.expected+'T19:55:00+08:00'))
 const initial=rule.spread(S.unpack(first.groups[0]))
 requireValid(S.plain(initial)===S.plain(S.unpack(lock.tickets)))
 for(const base of db.frozen.locks){
  const {target:code}=base,rec=state.checked.get(code),d=draws.get(code)
  if(!d)continue
  requireValid(rec&&scores.has(code))
  const tickets=S.unpack(base.groups[0]),price=db.frozen.prices[code]
  const wins=S.award({tickets},d,price)
  const blue=+tickets.some(t=>t.blue===d.blue)
  requireValid(JSON.stringify(scores.get(code))===JSON.stringify([+wins.won,blue,wins.known,wins.pending,wins.levels.join('')]))
  const peak=Math.max(...tickets.map(t=>S.score(t,d).red))
  settled.push({code,legacy:!!rec.legacy,peak,blue,wins})
  if(code<lock.start||pairs.length>=lock.limit)continue
  requireValid(prior===null?code===lock.start:base.source===prior)
  if(!prior)requireValid(Date.parse(lock.time)<Date.parse(d.date+'T19:55:00+08:00'))
  const spread=rule.spread(tickets)
  const alt=S.award({tickets:spread},d,price)
  pairs.push({code,base:{...wins,five:peak>=5},alt:{...alt,five:spread.some(t=>S.score(t,d).red>=5)}})
  prior=code
 }
 requireValid(settled.length===draws.size&&scores.size===settled.length&&db.tracking.series.length===scores.size)
 return {settled,pairs}
}
if(typeof module!=='undefined')module.exports=review94
