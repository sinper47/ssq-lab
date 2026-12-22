'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const X=require('./lab/pairs-policy.cjs'),T=require('./lab/top-policy.cjs')
const J=require('./lab/joint-model.cjs'),{bounds,incident}=require('./lab/pairs-gap.cjs')
const {power}=require('./lab/pairs-study.cjs'),{tail}=require('./lab/top-study.cjs')
const rows=require('./lab/top-source.cjs').rows(),i=1201
const crowd=J.crowd(),past=rows.slice(0,i).map(T.encode)
for(const row of rows.slice(0,i))crowd.observe(row)
const model=X.train(past,crowd,rows[i][0])
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9)
test('只用过去资料，低需求四种按相邻顺位平分并守恒',()=>{
 assert.throws(()=>X.train(past,crowd,rows[i-1][0]))
 assert.throws(()=>model.evaluate(rows[i+1]))
 for(const b of [0,123,69222]){
  const a=model.bucket(b)
  for(const j of [0,1]){
   const x=a.higher[j],y=a.lower[j]
   assert.ok(x.v>y.v||x.v===y.v&&x.id<y.id)
   assert.deepEqual(new Set([x,y]),new Set(a.low.slice(2*j,2*j+2)))
  }
  for(const k of X.names)assert.equal(a[k].length*X.weight[k],16)
  const sums=a.uniform.map(t=>model.evaluate([rows[i][0],t.red]).w)
  for(const k of X.names)assert.equal(sums.reduce((s,t)=>s+t[k],0),16)
 }
})
test('两档不重复六红，配蓝相同，主侧与另一侧共用同一个需求对',()=>{
 const q=model.sample()
 assert.deepEqual(q,model.sample())
 for(const n of X.sizes){
  for(const k of X.names){
   const v=q[n][k],count=Array(16).fill(0)
   assert.equal(new Set(v.map(t=>J.rank(t.red))).size,n)
   for(const [j,t] of v.entries()){
    count[t.blue-1]++
    assert.equal(t.blue,q[n].low[j].blue)
   }
   assert.deepEqual(count.sort((a,b)=>b-a),n===5?[2,2,1,...Array(13).fill(0)]:[20,...Array(15).fill(2)])
  }
  q[n].low.forEach((t,j)=>assert.ok([q[n].higher[j],q[n].lower[j]].some(y=>J.rank(y.red)===J.rank(t.red))))
 }
})
test('极端权重可以分数分配，不能把最优样本重复取整',()=>{
 near(X.ceiling([2,4,9],2),22/3)
 near(X.ceiling([1,2,3],1),2)
 near(X.ceiling([1,2,3],8),3)
 assert.throws(()=>X.ceiling([],8))
 assert.throws(()=>X.ceiling([1],.9))
})
test('动态规则缺观察不补期，须两段均严格为正，额外加奖按单注整数',()=>{
 const past=Array.from({length:360},(_,j)=>{
  const g={first:j<180?2:1,second:0}
  return {code:String(2003001+j),g,...T.map(X.names,()=>g)}
 })
 assert.throws(()=>X.gate(past.slice(1),'2026147'))
 assert.throws(()=>X.gate(past,past.at(-1).code))
 const t=X.gate(past,'2026147').higher
 assert.ok(!t.positive&&t.net[0]>0&&t.net[1]<0)
 assert.ok(t.worst+t.bonusNeeded*X.unit>=0&&t.worst+(t.bonusNeeded-1)*X.unit<0)
})
test('缺口区间穷举短序列，单期的一、二等奖互斥，无价不计现款',()=>{
 const a=[[.1,100],[.2,8],[.7,0]],b=[[.1,100],[.3,7],[.6,0]]
 const v=bounds([a,b],10)
 near(v.lower,.19);near(v.upper,.25)
 let actual=0
 for(const [p,x] of a)for(const [q,y] of b)if(x+y>=10)actual+=p*q
 near(actual,v.upper)
 near(bounds([a,b],20).lower,.19)
 assert.throws(()=>bounds([[[.6,20],[.6,10]]],10))
})
test('只取 2013035 及以前的输入，复原二等奖并核对税前和模拟税后',()=>{
 const t=incident(rows)
 assert.deepEqual(t.ticket,{red:[4,5,9,27,29,31],blue:6})
 assert.equal(t.net,16433)
 near(t.after,-21192.60)
 assert.equal(t.splitAfter,-22015)
})
test('三项最小通过次数与已锁定的原 180 期检验一致',()=>{
 for(const v of Object.values(power())){
  assert.equal(v.n,180)
  assert.ok(12*v.prob<.05&&12*tail(v.n,v.need-1,v.p)>=.05)
 }
})
test('汇总两份原观察时不修改封存、不补缺口，辨别力按历史假设独立计算',()=>{
 const {progress,sensitivity}=require('./lab/pairs-progress.cjs')
 const input={draws:[],release13:{locks:[],next:'2026147'},frozen:{prices:{}}}
 const a=progress(input)
 assert.equal(a.stake,0)
 assert.equal(a.margin.pending,a.rank.pending)
 input.draws.push({code:'2026147',red:[1,4,13,22,24,30],blue:11})
 const before=structuredClone(input),b=progress(input)
 assert.deepEqual(input,before)
 for(const v of [b.margin,b.rank]){
  assert.equal(v.blocked,'2026147')
  assert.equal(v.result,null)
 }
 for(const x of Object.values(sensitivity()))near(tail(180,x.required,x.rateFor80),.8)
})
