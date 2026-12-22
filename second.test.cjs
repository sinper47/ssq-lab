'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const S=require('./lab/second-policy.cjs'),{space}=require('./lab/joint-model.cjs')
test('销量分档只看上一期及更早 180 期，等于上界不计高',()=>{
 const a=Array.from({length:180},(_,i)=>i+1)
 assert.throws(()=>S.sales(a))
 assert.equal(S.sales([...a,45]).market,'salesLow')
 assert.equal(S.sales([...a,135]).market,'salesMid')
 assert.equal(S.sales([...a,136]).market,'salesHigh')
 assert.equal(S.sales([...a,1e9]).hi,135)
})
test('六个描述特征只用当组六红与上期六红',()=>{
 assert.deepEqual(S.describe([1,2,3,12,25,32],[5,8,13,16,19,25]),{
  over31:true,adjacent:true,repeat:true,sameTail:true,zones:true,parity:false})
 assert.ok(S.describe([1,3,5,7,9,11],[]).parity)
})
test('一段样本不判稳定，13 段同向时校正 8 项，不忽略负的未居中结果',()=>{
 const a=Array.from({length:13},(_,segment)=>({segment,effect:.1,raw:.09}))
 assert.equal(S.stability([]),null)
 assert.equal(S.stability(a.slice(-1)).stable,false)
 assert.equal(S.stability(a).p8,16/8192)
 assert.ok(S.stability(a).stable)
 assert.equal(S.stability(a.map(t=>({...t,raw:-1}))).stable,false)
})
test('加奖必须严格转正，满足相等时再加一元，资格为零时不能填补亏损',()=>{
 assert.equal(S.threshold(-12*5000/space).needB,5001)
 assert.equal(S.threshold(-1043640*8/space).needL,9)
 assert.equal(S.threshold(-1,{q:0,L:100}).needB,null)
 assert.equal(S.threshold(-1,{q:0,B:1e7}).needL,null)
 assert.equal(S.threshold(0).needB,1)
 assert.throws(()=>S.threshold(-1,{q:1.1}))
 for(const net of [-1.2,-1.05944,-.4])for(const q of [.5,1])for(const L of [0,5]){
  const {needB}=S.threshold(net,{q,L})
  assert.ok(S.threshold(net,{q,L,B:needB}).net>0)
  if(needB)assert.ok(S.threshold(net,{q,L,B:needB-1}).net<=0)
 }
})
test('合计上限、单注上限、预算、追加一注与无须加奖分开判断',()=>{
 assert.equal(S.funds(69,1e6,4,1).shared,0)
 assert.equal(S.funds(100,1e5,1,6e6).shared,5e6)
 assert.equal(S.funds(100,1e5,1,6e6).maxIncludingUs,0)
 assert.equal(S.funds(100,1e5,19,1e6).shared,1e6)
 assert.equal(S.funds(100,1e5,19,1e6).required,2e7)
 assert.equal(S.funds(100,1e5,19,0).maxIncludingUs,null)
})
test('19 期原始公告与历史活动输入一致，18 期特别奖和最后一期六等翻番分开',()=>{
 const read=k=>require('node:fs').readFileSync(__dirname+'/lab/'+k+'.csv','utf8').trim().split('\n').slice(1)
 const original=read('value-promo'),notices=read('second-notices')
 assert.equal(notices.length,19)
 assert.equal(new Set(notices.map(t=>t.split(',').at(-1))).size,19)
 notices.forEach((t,i)=>{
  const cells=t.split(',')
  assert.match(cells.pop(),/^[a-f0-9]{64}$/)
  assert.equal(cells.join(','),original[i])
  assert.equal(+cells[0],2026128+i)
  assert.equal(+cells[4]>0,i<18)
 })
})
test('第 147 期原档不含二等特别奖，低需求门槛的前一元不够，含费用时单列',()=>{
 const r=require('./lab/second-results.json')
 assert.equal(r.next.promo.bonus,0)
 assert.equal(r.bonus.n,18)
 assert.equal(r.bonus.sharedPass,0)
 for(const c of Object.values(r.next.cases)){
  const v=c.scenarios.all.withSix
  assert.ok(S.threshold(c.net,{B:v.needB,L:5}).net>0)
  assert.ok(S.threshold(c.net,{B:v.needB-1,L:5}).net<=0)
  assert.ok(S.threshold(c.net,{L:v.needL}).net>0)
  assert.ok(S.threshold(c.net,{L:v.needL-1}).net<=0)
  assert.ok(c.scenarios.fee.withSix.needL>=v.needL)
 }
})
