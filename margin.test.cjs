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
test('预测只使用历史信息，拒绝错期或重复观察',()=>{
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
test('64 次追加回放独立汇总，逐注核算排除浮动奖，16 蓝均值与遍历吻合',()=>{
 const R=require('./lab/margin-robust.cjs')
 const q=[{red:[1,2,3,4,5,6],blue:7},{red:[1,7,8,9,10,11],blue:3},
  {red:[1,2,3,4,7,8],blue:3},{red:[1,2,3,7,8,9],blue:5}]
 const win=Uint8Array.from({length:34},(_,i)=>+(i>0&&i<7))
 for(const code of ['2026014','2026076']){
  const cases=Array.from({length:16},(_,j)=>[code,[1,2,3,4,5,6,j+1],0,10,100,10000000,200000])
  const net=cases.map(t=>A.settle(q,t).fixed-2*q.length)
  for(const [j,v] of net.entries())assert.deepEqual(R.account(q,win,j+1,P.active(code)?5:0),{net:v,average:P.mean(net)})
 }
 const lines=require('node:fs').readFileSync(__dirname+'/lab/margin-robust.csv','utf8').trim().split('\n').slice(1).map(t=>t.split(',').map(Number))
 const summary=require('./lab/margin-robust.json'),prior=require('./lab/repack-results.json').stats
 assert.equal(lines.length,130)
 for(const n of [5,50]){
  const stats=summary[n],source=n===5?prior.five:prior.live
  const [first,...rest]=lines.filter(a=>a[0]===n)
  assert.equal(first[3]-first[2],stats.vsControl.diff)
  assert.equal(first[3]-source.fixedNet,stats.vsD.diff)
  assert.deepEqual(rest.map(a=>a[1]),Array.from({length:64},(_,i)=>3+i))
  const measures={paired:t=>t[3]-t[2],vsLive:t=>t[3]-source.fixedNet,bluePaired:t=>t[5]-t[4],
   blueLive:t=>t[5]-source.blueMeanNet,fixedNet:t=>t[3]}
  for(const [k,f] of Object.entries(measures))assert.deepEqual(R.describe(rest.map(f)),stats[k])
 }
})
test('新观察只跟踪分奖，缺资料时不跳过，满 180 期才评估相对改善',()=>{
 const F=require('./lab/margin-forward.cjs'),seal=require('./lab/margin-forward.json')
 assert.deepEqual(F.snapshot(seal.time),seal)
 assert.throws(()=>F.snapshot('2026-12-22T11:55:00+00:00'))
 const history=A.rows()
 const d={draws:[],release13:{locks:[],next:'2026147'},frozen:{prices:{}}}
 const before=F.inspect(d,history)
 assert.equal(before.n,0);assert.equal(before.relative,null)
 const code=i=>String(2026147+i)
 for(let i=0;i<181;i++){
  const id=code(i)
  d.draws.push({code:id,red:[1,7,10,16,25,31],blue:9})
  d.release13.locks.push({target:id,source:code(i-1),market:[300000000,500000000,6,130]})
  d.frozen.prices[id]={p1m:1e7,p2m:2e5}
 }
 const complete=F.inspect(d,history)
 assert.equal(complete.n,180);assert.equal(complete.thirds.length,3)
 assert.equal(typeof complete.relative,'boolean')
 assert.equal(complete.stake,0)
 assert.ok(complete.observations.every(t=>!('tickets' in t)))
 delete d.frozen.prices[code(60)]
 const incomplete=F.inspect(d,history)
 assert.equal(incomplete.blocked,code(60))
 assert.equal(incomplete.relative,null)
 assert.deepEqual(incomplete.observations,complete.observations.slice(0,60))
})
