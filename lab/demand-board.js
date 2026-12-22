'use strict'
// Independently verify the pre-draw chain against the official locks. Full model replay runs in Node.
const DemandBoard=(()=>{
 const origin='60acbef29c75f777d1f67315d836f3bb3d98b2862855b8641e0021ca4c7ba217'
 const cutoff=day=>Date.parse(day+'T19:55:00+08:00')
 const check=ok=>{if(!ok)throw Error('低需求组留档未通过核验')}
 async function digest(value){
  const a=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))
  return Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('')
 }
 function unpack(s,n,S){
  check(typeof s==='string'&&s.length===n*14&&/^\d+$/.test(s))
  const list=s.match(/.{70}/g).flatMap(v=>S.unpack(v))
  check(new Set(list.map(t=>t.red.join(','))).size===n)
  check(list.every(t=>t.red.every((v,i)=>!i||v>t.red[i-1])))
  const counts=Array(16).fill(0)
  list.forEach(t=>counts[t.blue-1]++)
  check(counts.sort((a,b)=>b-a).join()===(n===5?[2,2,1,...Array(13).fill(0)]:[20,...Array(15).fill(2)]).join())
  return list
 }
 async function verify(db,state,S,data){
  const extra=db.demand??[],r=db.release13
  check(r===state.r&&data.first.hash===origin&&data.limit===180&&Array.isArray(extra)&&extra.length<180)
  const settled=[],unpriced=[],all=[],byCode=new Map(db.draws.map(t=>[t.code,t]))
  let pending=null,last=null
  for(const record of [data.first,...extra]){
   const {hash,...body}=record
   const {target,source,time,expected,parent,previous,windows,needSix}=body
   const lock=r.locks.find(t=>t.target===target),official=state.checked.get(target)
   check(lock&&official&&parent===lock.hash&&source===lock.source&&expected===official.expected&&
    body.stake===0&&body.version==='J2-low-1618'&&await digest(body)===hash)
   check(previous===(last?.hash??null)&&(!last||last.target<target)&&Date.parse(time)>=Date.parse(lock.time)&&Date.parse(time)<cutoff(expected))
   check(windows.length===2&&windows.every(Number.isFinite)&&Number.isSafeInteger(needSix)&&needSix>=0)
   const draw=byCode.get(target)
   if(draw)check(Date.parse(time)<cutoff(draw.date))
   else check(!pending&&state.current?.target===target)
   const item={record,target,source,expected,time,draw,tickets:{},results:{}}
   for(const n of [5,50]){
    const tickets=item.tickets[n]=unpack(body.tickets[n],n,S)
    if(draw)item.results[n]=S.award({tickets},draw,db.frozen.prices[target])
   }
   check(item.tickets[5].every((t,i)=>t.red.join()===item.tickets[50][i].red.join()))
   if(!draw)pending=item
   else if(item.results[5].pending||item.results[50].pending)unpriced.push(target)
   else settled.push(item)
   all.push(item);last=record
  }
  const seen=new Set(all.map(t=>t.target))
  const missing=db.draws.filter(t=>t.code>=data.first.target&&!seen.has(t.code)&&(all.length<180||t.code<=last.target)).map(t=>t.code)
  return {settled,unpriced,missing,pending,all}
 }
 return {verify}
})()
if(typeof module!=='undefined')module.exports=DemandBoard
