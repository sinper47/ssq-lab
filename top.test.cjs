'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const M=require('./lab/top-policy.cjs'),A=require('./lab/top-study.cjs'),P=require('./lab/top-prob.cjs')
const J=require('./lab/joint-model.cjs'),data=require('./lab/top-source.cjs').rows()
test('市场更正只用于新研究，历史票组冻结，重合率只按完整六红统计',()=>{
 const i=data.findIndex(t=>t[0]==='2019026')
 assert.deepEqual(data[i].slice(2,7),[349411720,10,105,6689534,201135])
 assert.deepEqual(require('./lab/joint-market.json')[i].slice(1),[345714892,5,74])
 const r=A.repeats(data)
 assert.equal(r.red.length,6);assert.equal(r.exact.length,0)
})
test('只取前 720 期，逐票重建 2019026，不能传入当期数据',()=>{
 const i=data.findIndex(t=>t[0]==='2019026'),prefix=data.slice(i-720,i).map(M.encode)
 const policy=M.train(prefix,'2019026')
 const q=policy.portfolios()
 assert.deepEqual(q[50].all[29],{red:[3,13,15,19,20,27],blue:14})
 assert.deepEqual(q,policy.portfolios())
 assert.throws(()=>M.train(prefix.slice(1),'2019026'))
 assert.throws(()=>M.train(prefix.concat(M.encode(data[i])),'2019026'))
 for(const n of [5,50])for(const v of Object.values(q[n])){
  assert.equal(v.length,n)
  assert.equal(new Set(v.map(t=>J.rank(t.red))).size,n)
 }
})
test('对子及三元组频次、顺位与两档高奖覆盖量守恒',()=>{
 const v=M.terms([1,2,3,4,5,6])
 assert.equal(new Set(v.pairs).size,15);assert.equal(new Set(v.triples).size,20)
 assert.equal(M.redScore(v,M.frequencies([{...v,blue:1}])),15*16+20*93)
 for(const n of [5,50]){
  let a=0,b=0
  for(let i=1;i<=16;i++)for(let j=1;j<=16;j++){
   const w=M.weights(n,i,j)
   assert.ok(Math.abs(w.first+15*w.second-16*w.red)<1e-9)
   a+=w.first;b+=w.second
  }
  assert.ok(Math.abs(a-256)<1e-9&&Math.abs(b-256)<1e-9)
 }
})
test('独立重抽和二项尾概率核对，回本筛选不能只靠单段',()=>{
 const r=P.poissonBinomial([.2,.4])
 assert.ok(Math.abs(r.one-.44)<1e-12&&Math.abs(r.more-.08)<1e-12)
 assert.ok(Math.abs(A.tail(3,2,.5)-.5)<1e-12)
 assert.equal(M.gate([...Array(180).fill(0),...Array(180).fill(9)],'2026147').positive,false)
 const b=P.summary()
 for(const n of [5,50])for(const k of M.arms)assert.ok(Math.abs(b[n][k].either.mean-16*n*2340/J.space*require('./lab/top-results.json').trial[n][k].ratioCombined)<1e-10)
})
test('公告核对覆盖全部 65 组高奖记录，原始、修正后的销量和注数分别检查',()=>{
 const docs=require('./lab/top-notices.json')
 const csv=require('./lab/top-events.cjs').audit()
 assert.equal(csv,require('./lab/fusion-data.cjs').read('top-events.csv'))
 const events=csv.trim().split('\n').slice(1).map(s=>s.split(','))
 assert.deepEqual([...new Set(events.map(t=>t[0]).concat('2019025'))].sort(),docs.map(s=>s.code))
 for(const s of docs){
  const i=data.findIndex(t=>t[0]===s.code)
  assert.deepEqual(data[i].slice(1,7),[s.balls,s.sales,...s.counts.slice(0,2),...s.units.slice(0,2)])
  if(s.code!=='2019026')assert.deepEqual(require('./lab/tier-counts.json')[i].slice(1),s.counts.slice(2))
  for(const t of events.filter(t=>t[0]===s.code)){
   assert.equal(+t[6],s.balls[6])
   assert.equal(+t[7],s.counts[t[4]-1])
   assert.equal(+t[8],s.units[t[4]-1])
  }
 }
 assert.deepEqual(require('./lab/top-risk.json').probability,P.summary())
})
test('追加 64 批的净额中位数、最高期敏感性与高奖期数',()=>{
 const fs=require('node:fs'),stats=require('./lab/top-risk.json').stats
 const csv=fs.readFileSync(__dirname+'/lab/top-runs.csv','utf8').trim().split('\n').slice(1).map(t=>t.split(',').map(Number))
 for(const n of [5,50]){
  const [original,...extra]=csv.filter(t=>t[0]===n)
  assert.equal(original[2],require('./lab/top-results.json').trial[n].all.stats.net)
  assert.deepEqual(extra.map(t=>t[1]),Array.from({length:64},(_,i)=>i+1))
  const amounts=extra.map(t=>t[2]).sort((a,b)=>a-b)
  assert.equal((amounts[31]+amounts[32])/2,stats[n].median)
  for(const [k,i] of Object.entries({positive:2,fixedPositive:3,first:9,second:10,unknown:11,withoutMax:12}))
   assert.equal(extra.filter(t=>t[i]>0).length,stats[n][k])
 }
})
test('独立观察不生成票，缺市场资料就暂停，满 180 期才计算 12 项检验',()=>{
 const F=require('./lab/top-forward.cjs'),locked=require('./lab/top-forward.json')
 assert.deepEqual(F.seal(locked.time),locked)
 assert.throws(()=>F.seal('2026-12-22T11:55:00Z'))
 const mock={draws:[],release13:{next:'2026147',locks:[]},frozen:{prices:{}}}
 assert.equal(F.inspect(mock).observed,0)
 const code=i=>String(2026147+i)
 for(let i=0;i<181;i++){
  const id=code(i)
  mock.draws.push({code:id,red:[1,7,10,16,25,31],blue:9})
  mock.release13.locks.push({target:id,source:code(i-1),market:[300000000,500000000,6,130]})
  mock.frozen.prices[id]={p1m:1e7,p2m:2e5}
 }
 const report=F.inspect(mock)
 assert.equal(report.observed,180)
 assert.equal(Object.keys(report.tests).length,4)
 assert.equal(Object.keys(report.tests.all).length,3)
 assert.equal(report.stake,0)
 delete mock.frozen.prices[code(17)]
 const gap=F.inspect(mock)
 assert.equal(gap.blocked,code(17));assert.equal(gap.tests,null)
 assert.deepEqual(gap.log,report.log.slice(0,17))
})
