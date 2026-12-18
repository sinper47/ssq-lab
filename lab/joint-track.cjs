'use strict'
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs')
const M=require('./joint-model.cjs'),lock=require('./joint-lock.json')
const digest=v=>crypto.createHash('sha256').update(v).digest('hex')
const cutoff=date=>Date.parse(date+'T19:55:00+08:00')
function prepare(events,prior,upgrades,expected,now,entries){
 const history=prior?.joint?.slice()||[]
 const bound=upgrades[0]?.hash===lock.parent&&upgrades[0]?.target===lock.target
 if(history.length||prior?.totals?.J3){
  assert.ok(bound&&history.length===upgrades.length,'J3 留档缺失或不匹配')
 }else if(!bound||entries!==1||!(+now<cutoff(expected)))return null
 for(const [file,key] of [['joint-model.cjs','model'],['joint-plan.json','plan'],['joint-addendum.json','addendum'],['../research/v11/events.json','events']]){
  assert.equal(digest(fs.readFileSync(__dirname+'/'+file)),lock[key])
 }
 const model=M.forecast()
 for(const [,r,b] of events)model.observe(r.slice().sort((a,b)=>a-b).concat(b))
 function attach(i,up,source,b1,expected,draw,pending){
  const prev=history[i]
  assert.ok(prev||pending,'禁止开奖后补录 J3')
  model.observe(source.red.concat(source.blue))
  const tickets=M.tickets(up.target,model,M.unpack(b1))
  assert.equal(new Set(tickets.flatMap(t=>t.slice(0,6))).size,30)
  const group=M.pack(tickets)
  if(i===0)assert.equal(group,lock.group)
  const proof={target:up.target,time:prev?.time||now.toISOString(),parent:up.hash,previous:history[i-1]?.hash||null,group}
  const ts=Date.parse(proof.time)
  assert.ok(ts>=Date.parse(up.time)&&ts<cutoff(expected)&&(pending||ts<cutoff(draw.date)))
  const signed={...proof,hash:digest(JSON.stringify(proof))}
  if(prev)assert.deepEqual(prev,signed)
  else history.push(signed)
  return group
 }
 return {history,attach}
}
function quality(a,b){
 const complete=v=>v.every(s=>Number.isSafeInteger(s.gross)&&s.gross>=0&&(s.r5===0||s.r5===1))
 const totals=v=>[v.reduce((n,t)=>n+t.gross,0),v.reduce((n,t)=>n+t.r5,0)]
 if(!complete(a)||!complete(b))return {pass:false,complete:false}
 const x=totals(a),y=totals(b)
 return {pass:x[0]>=y[0]&&x[1]>=y[1],complete:true,gross:x[0]-y[0],five:x[1]-y[1]}
}
module.exports={prepare,quality}
