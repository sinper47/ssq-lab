'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const M=require('./lab/share-model.cjs'),F=require('./lab/fusion.js'),D=require('./lab/fusion-data.cjs')
const V=require('./lab/value-model.cjs'),Q=require('./lab/value-shapes.cjs'),J=require('./lab/joint-model.cjs')
const {random}=require('./lab/share-study.cjs')
const panels=D.panels(),market=V.series(),data=require('./lab/joint-data.cjs').data
test('共识按整组红号去重，换蓝和次序不增加独立信息',()=>{
 const q=panels[0].groups[0],other=structuredClone(q).reverse()
 for(const t of other){t.red.reverse();t.blue=17-t.blue}
 const c=M.consensus([q,other])
 assert.equal(c.unique,1)
 assert.equal(c.stability,0)
 assert.deepEqual(c.D.top,c.U.top)
 assert.equal(M.unique(panels[0].groups).length,2)
})
test('原排序复算与 2724 期档案一致，六阶概率归一化和同分边界正确',()=>{
 for(const {groups,d} of panels){
  const v=M.vote(groups)
  assert.deepEqual(M.order(d.code,v.counts,0),F.rank(d.code,groups,F.initial()).red)
  assert.ok(Math.abs(V.sum(v.top)-6)<1e-10)
 }
 const v=M.vote(panels[0].groups)
 let total=0
 for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
 for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
  const w=v.weights
  total+=w[a]*w[b]*w[c]*w[d]*w[e]*w[f]
 }
 assert.ok(Math.abs(total/J.reds-Math.exp(v.norm))<1e-9)
})
test('同票数排列不改蓝球、红球交集及各位置的票数',()=>{
 const {d,groups}=panels[620],c=M.consensus(groups)
 for(const n of [5,50]){
  const a=M.pick(d.code,groups,c,r=>({a:5000000,b:r[0]*10000,forecast:200000}),{extra:0},n)
  assert.ok(a.S.net>=a.U.net)
  assert.equal(Q.signature(a.S.q),Q.signature(a.D.q))
  assert.deepEqual(a.U.q.map(t=>t.blue),a.S.q.map(t=>t.blue))
  for(let i=0;i<8;i++)assert.deepEqual(M.order(d.code,c.U.counts,i).map(x=>c.U.counts[x]),c.U.counts.slice(1).sort((a,b)=>b-a))
 }
})
test('分摊压力、估值合并计税及第一奖缺价均不多计',()=>{
 assert.equal(M.diluted(null,0),0)
 assert.equal(M.diluted(281418,103),278712)
 for(const n of [5,50]){
  const q=M.templates[n]
  for(const a of [0,10000,1e7]){
   const v=M.value(q,()=>({a,b:93000,forecast:93500}),{extra:V.fu})
   assert.ok(Math.abs(v.net-V.afterTax(q,a,93000,V.fu))<1e-11)
  }
 }
})
test('当期实际金额仅影响后续，不能反过来改当期选择',()=>{
 function replay(change){
  const h=M.history(),prefix=data.slice(0,817)
  h.initialize(prefix)
  for(let i=0;i<384;i++){
   h.predict(panels[i].d.code,panels[i].groups)
   h.observe(data[817+i],market[i])
  }
  const before=h.predict(panels[384].d.code,panels[384].groups)
  assert.throws(()=>h.predict(panels[385].d.code,panels[385].groups))
  h.observe(data[1201],{...market[384],b:market[384].b+change})
  const after=h.predict(panels[385].d.code,panels[385].groups)
  return [before.choices,after.choices]
 }
 const a=replay(0),b=replay(500000)
 assert.deepEqual(a[0],b[0])
 assert.notDeepEqual(a[1],b[1])
})
test('段内同次数无放回对照可重复，无日期差异不计为胜出',()=>{
 const rows=[10,25,200,220].map((cash,i)=>({segment:i>>1,gate:i%2===0,5:{S:{cash}}}))
 const a=random(rows,5,t=>t.gate)
 assert.deepEqual(a,random(rows,5,t=>t.gate))
 assert.deepEqual([a.lo,a.hi,a.count],[190,225,1000])
 assert.equal(random(rows,5,()=>true),null)
})
