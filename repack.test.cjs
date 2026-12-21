'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const R=require('./lab/repack.cjs'),Q=require('./lab/value-shapes.cjs')
const A=require('./lab/repack-study.cjs'),B=require('./lab/repack-tail.cjs')
const report=require('./lab/repack-results.json'),audit=require('./lab/repack-tail.json')
const q=Q.shapes(50).two,groups=R.sides(q)
test('分拆不重复，20 注同蓝的两侧与跨侧组合均计入',()=>{
 assert.equal(new Set(R.partitions(5).map(x=>x.join())).size,7)
 assert.deepEqual(report.search.counts,[230230,10626,1])
 assert.equal(R.mixedSets(q,groups).length,1)
 assert.deepEqual(R.assign(q,groups,Array.from({length:20},(_,i)=>i)),q)
 const bad=structuredClone(q)
 bad[1].red=bad[0].red
 assert.throws(()=>R.sides(bad))
 assert.throws(()=>R.assign(q,groups,Array(20).fill(1)))
})
test('三红计数按票组共享同一开奖，跨侧与同侧配对均计入',()=>{
 const m=B.matrix()
 m.count(5,1,groups)
 m.count(1,0,groups)
 const [a,b]=groups
 assert.equal(m.singles[a[0]],2)
 assert.equal(m.joint[a[0]][a[2]],1)
 assert.equal(m.joint[b[0]][a[2]],1)
 assert.equal(m.joint[a[1]][b[0]],0)
})
test('保留每期全部红球，按有无亏损约束分别核对资金分布',()=>{
 const {baseline,both,worst,candidates}=audit
 assert.equal(both.counts.found+both.counts.singles,candidates)
 assert.equal(worst.counts.found,candidates)
 assert.ok(both.winner.loss85plus<=baseline.loss85plus)
 assert.ok(worst.winner.loss85plus>baseline.loss85plus)
 for(const v of [both,worst]){
  assert.ok(v.winner.loss90<=baseline.loss90)
  assert.equal(v.stats.blueMeanNet,report.stats.live.blueMeanNet)
  assert.equal(v.values.fixed,report.riskLive.fixed)
  assert.equal(v.exact.paid,report.search.ref.paid)
  assert.ok(v.exact.profit>report.search.ref.profit)
  assert.equal(v.stats.pass,false)
  assert.equal(v.stats.verifiedAfter,null)
 }
})
test('符号翻转包括全部持平情形，浮动奖不混入固定奖，福运另计',()=>{
 assert.equal(A.signs(Array(13).fill(0)).p,1)
 assert.equal(A.signs(Array(13).fill(-1)).extreme,2)
 const t=[{red:[1,2,3,4,5,6],blue:1},{red:[1,2,3,7,8,9],blue:3}]
 const draw={red:t[0].red,blue:2,code:'2026014',price:{p1m:1e7,p2m:150000}}
 const s=A.settle(t,draw)
 assert.deepEqual([s.fixed,s.gross,s.fu,s.blueSum],[5,150000,5,85])
 assert.equal(A.settle(t,{...draw,code:'2026076'}).fixed,0)
})
