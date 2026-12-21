'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const P=require('./lab/margin-policy.cjs'),A=require('./lab/margin-study.cjs')
const J=require('./lab/joint-model.cjs'),B=require('./lab/margin-shape.cjs')
const {generator}=require('./lab/tie-policy.cjs')
const constant={estimate:()=>0}
test('16 个顺位平均权重为 1，六红排名可还原，固定同分顺序',()=>{
 const order=P.order(37,constant)
 for(const [i,t] of order.entries()){
  assert.equal(t.id,i*P.bins+37)
  assert.equal(J.rank(t.red),t.id)
  assert.equal(P.position(t.red,constant),i)
 }
 for(const a of ['uniform','low'])for(const k of P.names)
  assert.equal(P.sum(order.map((_,i)=>P.weights(i,a)[k])),16)
 assert.deepEqual(P.unrank(J.reds-1),[28,29,30,31,32,33])
 assert.throws(()=>P.unrank(J.reds))
})
test('相对改善不触发绝对转正，过往福运不外推，边界严格大于零',()=>{
 const h=Array.from({length:360},()=>({code:'2026014',low:{net:P.extra('2026014')},uniform:{net:-.1}}))
 assert.deepEqual(P.decide(h,'2026147').estimates,[0,0])
 assert.equal(P.decide(h,'2026147').positive,false)
 assert.equal(P.decide(h,'2026147').action,'low')
 h[0].low.net=-100
 assert.equal(P.decide(h,'2026147').action,'uniform')
 assert.throws(()=>P.decide(h.slice(1),'2026147'))
})
test('预测只吃历史信息，拒绝错期或重复观察',()=>{
 const input=A.rows(),t=P.rolling()
 t.initialize(input.slice(0,817))
 assert.throws(()=>t.predict(input[816][0]))
 t.predict(input[817][0])
 assert.throws(()=>t.observe(input[818]))
 assert.throws(()=>t.predict(input[819][0]))
 t.observe(input[817])
 assert.throws(()=>t.observe(input[817]))
})
test('四等以上重叠验证包括 33 号红球',()=>{
 assert.equal(A.overlap(2,false),0)
 assert.equal(A.overlap(1,true),0)
 assert.equal(A.overlap(2,true),36)
 assert.equal(A.pairMass([{red:[1,2,3,4,5,33],blue:1},{red:[1,6,7,8,9,33],blue:1}]),36)
})
test('条件抽样胜率及事前出票相互隔离，原票型四等以上覆盖保留',()=>{
 const seq=n=>Array.from({length:n},(_,i)=>i+1)
 assert.equal(B.beatSeven(6),0)
 assert.equal(B.beatSeven(32),1)
 const code='2026144'
 for(const n of [5,50]){
  const original=B.choose(code,n,constant)
  assert.equal(A.pairMass(original.selected),0)
  assert.equal(A.pairMass(original.control),0)
  const labels=B.conditionalLabels(n,seq(6),seq(33).slice(6),generator(n))
  assert.equal(new Set(labels).size,33)
  assert.equal(B.shapes[n].filter(t=>t.red.every(i=>labels[i-1]<=6)).length,1)
  const {weight}=B.evaluateWeight(code,n,constant,seq(6),1)
  assert.ok(weight>=0&&weight<=8)
  assert.deepEqual(B.choose(code,n,constant),original)
 }
})
