'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const R=require('./value-trial.cjs'),D=require('./fusion-data.cjs'),Q=require('./value-shapes.cjs')
const V=require('./value-model.cjs'),{sum,mean,net,windows}=V,{mapping,sizes}=R
const round=x=>typeof x==='number'?+x.toFixed(8):x
function csv(header,lines){
 for(const a of lines)assert.equal(a.length,header.length)
 return [header,...lines].map(a=>a.map(round).join(',')+'\n').join('')
}
function inputs(days){
 const basic=['期号','预定最迟截止','官方停售','前期公告时间','费用核实','前期','前期奖池','状态','规则索引','同类期数','一等情景',
  ...windows.map(n=>'均值'+n),'条件二等','区间低','区间高','保本二等','二等缺口','常规净期望','含福运净期望','压力一等','压力二等',
  '六等预算推算','二等特别奖预算','假设合格加奖估计','五注模拟税后每注','五注压力每注','50注模拟税后每注','50注压力每注',
  '50注全合格税前每注','50注全合格模拟税后每注','五注判断','50注判断','事后二等','预测减实际','覆盖']
 return csv(basic,days.map(({f,e,actual})=>[f.code,e.deadline,'未核','缺失','未核',f.prior,f.pool,f.kind,
  f.promo?'P':f.code>='2026014'?'F':'H',f.count,f.a,...f.sensitivity,f.b,f.low,f.high,f.required,f.required-f.b,
  f.regular,f.withExtra,f.firstStress,f.secondStress,f.promo?.left,f.promo?.bonus,f.promo?.share,
  e[5].after,e[5].stressed,e[50].after,e[50].stressed,e[50].eligiblePre,e[50].eligibleAfter,
  e[5].reason,e[50].reason,actual.b,f.b-actual.b,Number(f.low<=actual.b&&actual.b<=f.high)]))
}
function ledger(rows,days){
 const header=['期号','段','注数','决定','票面','原型奖金','实验奖金']
 const keys=['reference','base','test']
 for(const k of keys)header.push(...['奖级','至少五红','常规奖金','福运','合计','模拟税'].map(name=>k+name))
 return csv(header,rows.flatMap((r,i)=>sizes.map(n=>{
  const a=r[n]
  return [r.code,r.segment+1,n,days[i].e[n].reason,a.play?2*n:0,a.play?a.base.cash:0,a.play?a.test.cash:0,
   ...keys.flatMap(k=>['L'+a[k].levels,a[k].five,a[k].gross,a[k].fu,a[k].cash,a[k].levy])]
 })))
}
function calibration(days){
 const err=key=>days.map(({f,actual})=>f[key]-actual.b)
 const metrics=v=>({bias:mean(v),mae:mean(v.map(Math.abs))})
 const max=(a,fn)=>a.reduce((u,t)=>fn(t)>fn(u)?t:u)
 const extreme=max(days,t=>t.actual.b)
 const best=max(days,t=>t.f.withExtra)
 const eligible=days.filter(t=>t.e[50].eligiblePre!==null)
 const optimistic=max(eligible,t=>t.e[50].eligiblePre)
 return {n:days.length,baseline:metrics(err('base')),conditional:metrics(err('b')),
  covered:days.filter(({f,actual:d})=>f.low<=d.b&&d.b<=f.high).length,
  extreme:[extreme.f.code,extreme.actual.b,extreme.f.b,extreme.f.high],
  trimmed:metrics(err('b').filter((v,i)=>days[i]!==extreme)),
  best:[best.f.code,best.f.withExtra],eligibleCount:eligible.length,optimistic:[optimistic.f.code,optimistic.e[50].eligiblePre],
  positive:days.filter(t=>t.f.withExtra>0).length,
  stressPositive:days.filter(t=>t.e[5].stressed>0||t.e[50].stressed>0).length,
  sensitivity:mapping(windows,n=>{
   const ys=days.map(({f})=>net(f.a,f.sensitivity[windows.indexOf(n)],f.extra))
   return {mean:mean(ys),peak:Math.max(...ys),positive:ys.filter(y=>y>0).length}
  })}
}
function build(){
 const {days}=R.calendar(V.series())
 const sample=days.slice(0,2340)
 const search=mapping(sizes,Q.search)
 const rows=R.replay(D.panels().slice(384),sample,R.candidates(search))
 const trials=mapping(sizes,n=>R.trial(rows,n))
 const stats={search,trials,forecast:calibration(sample),special:calibration(sample.filter(t=>t.f.kind==='fu'))}
 assert.deepEqual(sizes.flatMap(n=>[trials[n].reference.regular,trials[n].base.always.regular]),[8440,8890,55750,62585])
 return {'value-conditions.csv':inputs(sample),'value-log.csv':ledger(rows,sample),
  'value-results.json':JSON.stringify(stats,null,2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.join()==='--write')
 for(const [name,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+name,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(name)),D.digest(body),name)
 }
 console.log('V16.9 · 12 种结构穷举、2340 期条件与联合回放通过')
}
module.exports={build}
