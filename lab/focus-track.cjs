'use strict'
const assert=require('node:assert/strict')
const crypto=require('node:crypto'),fs=require('node:fs')
const F=require('./focus.js'),init=require('./focus-lock.json'),data=require('../research/v11/events.json')
const P=require('../v13/engine.js')()
const names=['B1','S1']
function prepare(){
 for(const [name,expected] of [['focus.js',init.model],['focus-plan.json',init.plan],['portfolio.json',init.archive]])
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(__dirname+'/'+name)).digest('hex'),expected)
 const cases=require('./portfolio.json'),T=F.tracker()
 // The blue decision uses the last 180 disagreements, while the red swap needs 540 preceding draws.
 for(let k=540;k>0;k--){
  const [code,r,b]=data.at(-k)
  let diff=null
  if(k<=180){
   const [key,base,blues]=cases.at(-k);assert.equal(code,key)
   const a=P.unpack(base),alt=a.map((t,j)=>t.slice(0,6).concat(+blues.slice(j*2,j*2+2)))
   diff=P.score(alt,r.concat(b)).hit-P.score(a,r.concat(b)).hit
  }
  T.observe(r,diff)
 }
 return T
}
function attach(T,extras,index,main,expected,pending,draw,now){
 const prev=extras[index],target=main.target
 const arms=T.predict(...main.groups.slice(0,2).map(P.unpack)).arms
 const groups=[arms[2],arms[4]].map(q=>{assert.ok(P.isSpread(q));return P.pack(q)})
 if(index===0){
  assert.equal(target,init.target);assert.equal(main.originalHash,init.origin)
  assert.deepEqual(groups,[init.blueOnly,init.group])
 }
 // Do not make the new timestamp part of a previously sealed main record.
 if(!prev)assert.ok(pending,'不允许开奖后补录候选')
 const body={target,time:prev?.time||now.toISOString(),parent:main.hash,previous:extras[index-1]?.hash||null,groups}
 const ts=Date.parse(body.time)
 assert.ok(ts>=Date.parse(main.time)&&ts<Date.parse(expected+'T19:55:00+08:00'))
 const signed={...body,hash:crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex')}
 if(prev)assert.deepEqual(prev,signed)
 else extras.push(signed)
 if(!pending){
  assert.ok(ts<Date.parse(draw.date+'T19:55:00+08:00'))
  const v=draw.red.concat(draw.blue)
  T.observe(draw.red,P.score(arms[1],v).hit-P.score(arms[0],v).hit)
 }
 return groups.slice() // R1 and J3 append to the working copy only, never to signed.groups.
}
module.exports={names,prepare,attach}
