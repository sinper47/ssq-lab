'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const S=require('../records.js')
const T=require('./time-study.cjs')
const W=require('./width.cjs')
const F=require('./frontier.cjs')
const P=require('./profit-policy.js')
const plan=require('./time-plan.json')
const prior=require('./width-lock.json')
const path=name=>__dirname+'/'+name
const digest=data=>crypto.createHash('sha256').update(data).digest('hex')
const archive=path('profit-lock.json')
const history=path('profit-results.js')
function baskets(n,index) {
  return Object.fromEntries(F.options(n).map(id=>[id,F.relabel(F.design(n,id),index)]))
}
function generate(timestamp) {
  const data=T.panels(T.national()).slice(plan.warmup)
  const record={start:data[180].d.code,end:data.at(-1).d.code,n:data.length-180,results:{}}
  const seed={}
  for(const n of [5,50]) {
    const days=data.map(({d})=>Object.fromEntries(Object.entries(baskets(n,d.code)).map(([k,q])=>{
      const {gross,top,five}=T.settle(q,d)
      return [k,{gross,top,five}]
    })))
    const run=P.run(days.slice(0,180).map(P.amounts),days.slice(180),n)
    seed[n]=days.slice(-180).map(P.amounts)
    assert.deepEqual(run.next,P.choose(seed[n],n*2))
    record.results[n]=run.stats
  }
  // The sequence number, not a forecast of a future issue code, chooses the labels.
  const series=Array.from({length:180},(_,i)=>Object.fromEntries([5,50].map(n=>
    [n,Object.fromEntries(Object.entries(baskets(n,Number(prior.target)+i)).map(([key,q])=>[key,q.map(W.pack).join('')]))])))
  const lock={time:timestamp,source:prior.source,start:prior.target,expected:prior.expected,
    policy:digest(fs.readFileSync(path('profit-policy.js'))),trainEnd:record.end,
    metric:'常规税前净额；零投入为 0；五注和 50 注分列；不追投；180 期后统一复核',seed,series}
  return {record,lock}
}
const write=process.argv.includes('--freeze')
if (write) {
  assert.ok(!fs.existsSync(archive))
  const db=require('../cloud.json')
  assert.equal(db.tracking.summary.through,prior.source)
  assert.ok(Date.now()<Date.parse(prior.expected+'T19:55:00+08:00'))
}
const {record,lock}=generate(write?new Date().toISOString():require(archive).time)
const raw=JSON.stringify(lock)+'\n'
const js='const ProfitHistory='+JSON.stringify({...record,hash:digest(raw)})+'\n'
if(write){
  fs.writeFileSync(archive,raw,{flag:'wx'})
  fs.writeFileSync(history,js,{flag:'wx'})
}
assert.ok(Date.parse(lock.time)<Date.parse(lock.expected+'T19:55:00+08:00'))
assert.ok(fs.readFileSync(archive,'utf8')===raw)
assert.ok(fs.readFileSync(history,'utf8')===js)
console.log('净收益逐期回放与独立 180 期模拟留档已核对',digest(raw))
