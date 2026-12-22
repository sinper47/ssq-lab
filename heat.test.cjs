'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const H=require('./lab/heat-policy.cjs'),{moments}=require('./lab/heat-random.cjs')
const J=require('./lab/joint-model.cjs'),V=require('./lab/value-model.cjs')
const r=require('./lab/heat-results.json'),s=require('./lab/heat-random.json')
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8)
test('高池分位数排除上期本身，不能使用当期余额，阈值相等不入选',()=>{
 const a=Array.from({length:181},(_,i)=>({code:String(2010001+i),pool:i+1}))
 const f={code:'2011001',prior:a.at(-1).code,pool:181,kind:'ordinary'}
 assert.equal(H.plan(a,f,5).threshold,135)
 assert.ok(H.plan(a,f,5).high)
 assert.throws(()=>H.plan(a.slice(1),f,5))
 assert.throws(()=>H.plan(a,{...f,code:f.prior},5))
 a.at(-1).pool=f.pool=135
 assert.ok(!H.plan(a,f,5).high)
 f.promo={left:5,bonus:2e7}
 assert.ok(!H.plan(a,f,5).policy&&H.plan(a,f,50).policy)
 assert.equal(H.extra(f,[]),null)
 f.promo.bonus=0
 near(H.extra(f,[]),V.six/J.space)
})
test('二等增量受合计与单注上限约束，并在合并计税后取差',()=>{
 near(H.additional({b:1e6,c2:69,promo:{h:2}}),0)
 near(H.additional({b:1e5,c2:4,promo:{h:1}}),4e6*15/J.space)
 near(H.additional({b:1e5,c2:4,promo:{h:0}}),0)
 assert.equal(H.share(0,0),0)
})
test('缺热侧、政策或奖池不同的层不能互补，头奖缺价与零值分开',()=>{
 const sample=(tier,unit,regime='other',poolGroup='normal')=>({segment:1,tier,unit,regime,poolGroup})
 const records=[sample('cold',8),sample('hot',2),sample('middle',1),sample('hot',0,'fu'),
  sample('hot',3,'other','large'),sample('cold',null)]
 const diff=H.contrast(H.match(records,'unit'))
 assert.equal(diff.estimate,6)
 assert.equal(diff.cold,1);assert.equal(diff.hot,1)
 assert.equal(diff.used,1);assert.equal(diff.stable,false)
 assert.equal(H.contrast(H.match(records.slice(2),'unit')),null)
})
test('无放回有限总体方差与小样本穷举相同',()=>{
 const q=moments([1,3,8],2)
 near(q.expected,8)
 near(q.variance,((4-8)**2+(9-8)**2+(11-8)**2)/3)
 near(moments([1,2,4],3).variance,0)
})
test('同日历两种选号逐票对照，按段的解析均值与随机重排相容',()=>{
 for(const n of [5,50]){
  const {low,uniform}=r.timing[n]
  for(const [k,v] of Object.entries(low)){
   if(!v){assert.equal(uniform[k],null);continue}
   assert.deepEqual(v.counts,uniform[k].counts)
   assert.equal(v.replay.stake,v.n*n*2)
   assert.equal(v.replay.net,v.replay.regular+v.replay.fu-v.replay.stake)
  }
  for(const [k,t] of Object.entries(s.summaries[n].all)){
   assert.ok(Math.abs(t.average-t.exact)<5*t.sd/Math.sqrt(s.runs))
   if(k==='replay')near(t.selected,low.union.replay.net)
   else near(t.exact,low.union.changes[k].random)
  }
 }
})
test('第 147 期只保留六等奖情景，原始决策与资格敏感性分列',()=>{
 assert.equal(r.next.code,'2026147')
 assert.equal(r.next.promo.bonus,0)
 assert.equal(r.next.dates[5].promo,false)
 assert.equal(r.next.dates[50].promo,true)
 for(const t of Object.values(r.gates))assert.deepEqual(t.unknown,['2026128'])
})
test('读取同步档案只用原两份封存，拒绝起点冲突且不写入票组',async()=>{
 const {check}=require('./lab/heat-forward.cjs')
 const db=structuredClone(require('./cloud.json')),prior=structuredClone(db)
 const report=await check(db)
 assert.deepEqual(db,prior)
 assert.equal(report.stake,0)
 assert.equal(report.start,'2026147')
 for(const t of [report.margin,report.rank])if(t.observed<report.limit)assert.equal(t.result,null)
 db.release13.locks.find(t=>t.target===report.start).hash='invalid'
 await assert.rejects(check(db),/起点不符/)
})
