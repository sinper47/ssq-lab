'use strict'
// The official ledger must have passed SSQ.verify before this second, independent check.
const PerformanceBoard=(()=>{
 const requireOk=ok=>{if(!ok)throw Error('绩优策略留档未通过核验')}
 const cutoff=date=>Date.parse(date+'T19:55:00+08:00')
 const origin='2089f686a9e2721216527c2f561114596ce391de08ccd6a4d7f11642d8f666c6'
 async function hash(row){
  const bytes=new TextEncoder().encode(JSON.stringify(row))
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
 }
 function layout(F,order,n){
  const q=F.shape(n)
  if(n===50){
   // V16.9 "two" replaces ranks 19 and 20 in three rows each.
   for(const i of [0,1,6,7,10,11]){
    const v=19+i%2,r=q[i].red
    requireOk(r.includes(v))
    r[r.indexOf(v)]=v+13
   }
  }
  return q.map(t=>({red:t.red.map(x=>order.red[x-1]).sort((a,b)=>a-b),blue:order.blue[t.blue-1]}))
 }
 async function verify(db,state,S,F,data){
  const {initial}=data
  requireOk(state.r===db.release13&&await hash(initial)===origin)
  const extra=db.performance??[]
  requireOk(Array.isArray(extra)&&extra.length<initial.limit)
  const records=[initial,...extra],byCode=new Map(db.draws.map(d=>[d.code,d]))
  const settled=[],unpriced=[],all=[]
  let pending=null,last
  for(const record of records){
   const {target,source,expected,time}=record
   const i=state.r.locks.findIndex(t=>t.target===target)
   const official=state.checked.get(target),parent=state.r.extras[i]
   requireOk(official&&parent&&parent.hash===record.parent&&record.stake===0&&source===official.source&&
    expected===official.expected&&Date.parse(time)>=Date.parse(parent.time)&&Date.parse(time)<cutoff(expected))
   if(last)requireOk(last.target<target&&record.previous===await hash(last))
   const draw=byCode.get(target)
   if(draw)requireOk(Date.parse(time)<cutoff(draw.date))
   else requireOk(target===state.current?.target)
   const order=F.rank(target,F.current(db,i,S),F.initial())
   const item={target,time,source,expected,record,draw,tickets:{},results:{}}
   for(const n of [5,50]){
    const q=layout(F,order,n),variant=n===5?'base':'test'
    requireOk(q.map(t=>t.red.concat(t.blue).map(S.pad).join('')).join('')===record.tickets[n][variant])
    item.tickets[n]=q
    if(draw)item.results[n]=S.award({tickets:q},draw,db.frozen.prices[target])
   }
   if(!draw)pending=item
   else if(item.results[5].pending||item.results[50].pending)unpriced.push(target)
   else settled.push(item)
   all.push(item);last=record
  }
  const present=new Set(all.map(t=>t.target))
  const missing=db.draws.filter(d=>d.code>=initial.target&&!present.has(d.code)&&
   (all.length<initial.limit||d.code<=last.target)).map(d=>d.code)
  return {pending,all,settled,unpriced,missing}
 }
 return {verify,layout}
})()
if(typeof module!=='undefined')module.exports=PerformanceBoard
