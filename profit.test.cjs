'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const fs=require('node:fs')
const digest=require('node:crypto').createHash('sha256').update(fs.readFileSync(__dirname+'/lab/profit-lock.json')).digest('hex')
const P=require('./lab/profit-policy.js'),lock=require('./lab/profit-lock.json'),S=require('./records.js')
const history=JSON.parse(fs.readFileSync(__dirname+'/lab/profit-results.js','utf8').split('=')[1])
const seed=Array.from({length:180},()=>({cover:5,even:0}))
const prize=gross=>({gross,top:gross?6:0,five:false})

test('净收益规则在开奖前选组，异常单期不触发压力测试',()=>{
  assert.equal(P.choose(seed,10).stress,null)
  const lucky=seed.slice()
  lucky[0]={cover:3000,even:0}
  assert.equal(P.choose(lucky,10).positive,'cover')
  assert.equal(P.choose(lucky,10).stress,null)
  assert.equal(P.choose(Array(180).fill({cover:20,even:40}),10).stress,'even')
  assert.throws(()=>P.choose(seed.slice(1),10))
  const one=P.run(seed,[{cover:prize(0),even:prize(3000)}],5)
  const two=P.run(seed,[{cover:prize(3000),even:prize(0)}],5)
  assert.deepEqual(one.trace[0].picks,two.trace[0].picks)
  assert.equal(one.next.positive,'even')
  assert.equal(two.next.positive,'cover')
  assert.equal(one.stats.stress.active,0)
  assert.equal(one.stats.stress.paid,0)
  assert.equal(one.stats.leader.drawdown,10)
})

test('冻结文件摘要、两档预算、首期决策及停止条件',()=>{
  assert.equal(digest,'e1a2e58a926f06e6c519d527f1b8bdb0e3a6b612c108199803631c82ea596f6b')
  assert.equal(history.hash,digest)
  assert.equal(lock.series.length,180)
  assert.equal(lock.start,'2026146')
  for(const n of [5,50]){
    assert.equal(history.results[n].cover.cost,2160*2*n)
    assert.equal(history.results[n].stress.active,0)
    assert.equal(P.choose(lock.seed[n],2*n).stress,null)
  }
  const draw={red:[1,2,3,4,5,6],blue:1,code:lock.start}
  const db={draws:[draw],frozen:{prices:{[lock.start]:{p1m:5e6,p2m:1e5}}}}
  const one=P.follow(lock,db,S)
  assert.equal(one.results[50].stats.leader.cost,100)
  assert.equal(one.results[5].stats.cover.cost,10)
  assert.deepEqual(one.results[5].trace[0].picks,P.choose(lock.seed[5],10))
  assert.throws(()=>P.follow(lock,{...db,draws:[{...draw,code:'2026147'}]},S))
  const first=S.parse(lock.series[0][5].cover.slice(0,14))[0]
  assert.throws(()=>P.follow(lock,{draws:[{...first,code:lock.start}],frozen:{prices:{}}},S))
})
