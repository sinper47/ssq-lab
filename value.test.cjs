'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const V=require('./lab/value-model.cjs'),R=require('./lab/value-trial.cjs'),Q=require('./lab/value-shapes.cjs')
const L=require('./lab/value-forward.cjs'),A=require('./lab/value-results.json')
test('V16.9 奖池启停、活动边界与单票资格',()=>{
 assert.equal(V.regime('2026013',15e8,false),'ordinary')
 assert.equal(V.regime('2026014',15e8,false),'fu')
 assert.equal(V.regime('2026075',3e8,true),'fu')
 assert.equal(V.regime('2026076',3e8-1,true),'ordinary')
 const {days,model}=R.calendar(V.series()),f=model.predict('2026147')
 assert.equal(days.filter(t=>t.f.kind==='fu').length,62)
 assert.equal(days.find(t=>t.f.code==='2026128').e[50].eligiblePre,null)
 assert.deepEqual(f.promo,{left:99401914,bonus:0,share:0})
 const e=V.conditions(f,'2026-12-22',R.bases)
 assert.equal(e[5].eligiblePre,f.regular)
 assert.ok(Math.abs(e[50].eligiblePre-f.regular-V.six/Q.total)<1e-12)
 assert.ok(e[50].eligibleAfter<0)
})
test('V16.9 改写当期市场观察不能影响当期估值',()=>{
 const rows=V.series().slice(0,386)
 const a=R.calendar(rows).days
 rows[384].b+=500000
 rows[384].pool=1
 const b=R.calendar(rows).days
 assert.deepEqual(a[0].f,b[0].f)
 assert.deepEqual(a[0].e,b[0].e)
 assert.notEqual(a[1].f.b,b[1].f.b)
 assert.throws(()=>R.calendar([...rows,rows.at(-1)]))
})
test('V16.9 合并计税边界与盈亏平衡',()=>{
 assert.equal(V.tax(10000),0)
 assert.equal(V.tax(10005),2001)
 for(const extra of [0,V.fu,V.six])assert.equal(V.net(1e7,V.need(1e7,extra),extra),0)
 const charge=V.net(10000,0)-V.afterTax(R.bases[5],10000,0,0)
 assert.ok(Math.abs(charge-4*2001/5/Q.total)<1e-12)
})
test('V16.9 缺失、迟到、未知及压力估值非正不得参与',()=>{
 const t='2026-12-22T',proof={announced:t+'10:00Z',deadline:t+'11:55Z',salesEnd:t+'11:30Z',fee:.05,eligible:true,credible:true}
 const e={stressed:.06}
 assert.equal(V.decide(e,proof),'模拟参与')
 assert.equal(V.decide({...e,stressed:.05},proof),'估值非正')
 assert.equal(V.decide(e,{...proof,credible:false}),'条件不明')
 for(const change of [{fee:null},{announced:proof.salesEnd},{salesEnd:null},{announced:proof.deadline,salesEnd:t+'12:00Z'}])
  assert.equal(V.decide(e,{...proof,...change}),'资料缺失')
})
test('V16.9 随机日期按段同次数抽取，无差异或无参与均不作正收益',()=>{
 const rows=[10,20,100,200].map((cash,i)=>({segment:i>>1,chosen:i%2===0,5:{base:{cash}}}))
 const run=fn=>R.randomControl(rows,fn,()=>true,5,'base')
 assert.equal(run(()=>true),null)
 assert.equal(run(()=>false),null)
 const a=run(r=>r.chosen)
 assert.deepEqual(a,run(r=>r.chosen))
 assert.deepEqual([a.n,a.lo,a.hi],[1000,90,200])
 for(const n of R.sizes){
  const t=A.trials[n]
  assert.equal(t.test.gated.periods,0)
  assert.equal(t.test.gated.ratio,null)
  assert.ok(!t.test.always.pass&&!t.test.gated.pass&&!t.zero.pass)
  assert.equal(new Set(Object.values(Q.shapes(n)).map(Q.signature)).size,6)
 }
 assert.equal(A.search[5].best,'base')
 assert.equal(A.search[50].best,'two')
 assert.equal(A.trials[50].test.always.won,2)
})
test('V16.9 首期影子票独立留档，截止后拒绝生成',()=>{
 const lock=L.read()
 assert.equal(lock.target,'2026147')
 assert.equal(lock.stake,0)
 assert.equal(lock.tickets[50].test.length,700)
 assert.throws(()=>L.archive(lock.conditions.deadline))
 assert.throws(()=>L.archive('2026-12-01T00:00:00Z'))
})
