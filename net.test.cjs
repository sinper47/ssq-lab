'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const N=require('./lab/net-rule.cjs'),V=require('./lab/net-review.cjs'),D=require('./lab/fusion-data.cjs')
const F=require('./lab/fusion.js'),S=require('./records.js'),db=require('./cloud.json'),lock=require('./lab/net-forward.json')
test('zero exposure is never profitable; wins relying on one draw fail the stress test',()=>{
 const blank={gross:0,cost:0,levels:'',five:0,average:0}
 const a=V.stats([blank])
 assert.equal(a.paid+a.profit+a.hit,0)
 assert.equal(V.classify(a,[a,a,a]).pass,false)
 for(const n of [5,50]){
  const history=Array.from({length:180},()=>({[n]:Object.fromEntries(N.arms.map(k=>[k,{gross:0}]))}))
  assert.throws(()=>N.select(history.slice(1),n))
  history[0][n].D.gross=20000
  assert.equal(N.select(history,n).active,false)
  history[1][n].D.gross=20000
  assert.equal(N.select(history,n).active,true)
 }
})
test('blue activation uses three closed intervals and does not change the red layout',()=>{
 const groups=F.current(db,2,S),x=N.create()
 assert.ok(!N.gate(Array(179).fill(1)))
 for(const j of [0,60,120]){
  const a=Array(180).fill(1);a[j]=-59
  assert.ok(!N.gate(a))
 }
 const a=N.pick(x,lock.start,groups)
 assert.deepEqual(a.orders.B,a.orders.C)
 x.blue=Array(180).fill(1)
 const b=N.pick(x,lock.start,groups)
 assert.ok(b.up)
 assert.deepEqual(b.orders.C,b.orders.U)
 assert.deepEqual(b.orders.C.red,b.orders.B.red)
 for(const n of [5,50]){
  const q=N.baskets(a,n)
  assert.deepEqual(q.B,q.C)
  assert.ok(q.B.every(S.valid))
 }
})
test('immutable forecast uses prior date, matching parent, and no replacements of the official set',()=>{
 const prior=db.release13.extras.find(t=>t.target===lock.start)
 assert.equal(lock.parent,prior.hash)
 assert.ok(Date.parse(prior.time)<=Date.parse(lock.time)&&Date.parse(lock.time)<Date.parse(lock.expected+'T19:55:00+08:00'))
 assert.equal(D.digest(D.read('net-forward.json')),'8afcdb5e307b195688236a1ca00c118f2d2ecc81ae6bc46259eec31b4b2f56a4')
 for(const n of [5,50]){
  assert.equal(lock[n].B,lock[n].C)
  assert.equal(lock[n].B,D.pack(F.layout(lock.orders.B,n)))
  assert.equal(lock[n].policy.active,false)
 }
 assert.equal(db.release13.locks[2].groups[0],db.frozen.locks.find(x=>x.target===lock.start).groups[0])
})
