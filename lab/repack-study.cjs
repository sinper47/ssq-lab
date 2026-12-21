'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const R=require('./repack.cjs'),Q=require('./value-shapes.cjs'),H=require('./horizon.cjs')
const D=require('./fusion-data.cjs'),F=require('./fusion.js'),T=require('./time-study.cjs')
const V=require('./value-model.cjs'),trial=require('./value-trial.cjs')
const {sum}=V,prior=require('./value-results.json')
const ids=['five','base','live','repack'],nOf=k=>k==='five'?5:50
const byId=fn=>Object.fromEntries(ids.map(k=>[k,fn(k)]))
const round=v=>typeof v==='number'?+v.toPrecision(13):v
const line=fields=>fields.map(round).join(',')+'\n'
const all=()=>true
function settle(q,d){
 const s=T.settle(q,d),fu=5*s.bonus,cash=s.gross+fu
 const [, ,third,fourth,fifth,sixth]=s.counts
 const awards=[third*3000,fourth*200,fifth*10,sixth*5,fu]
 // With the actual reds fixed, sum fixed payouts over the 16 possible blues.
 let blueSum=0
 for(const t of q){
  const r=t.red.filter(x=>d.red.includes(x)).length
  blueSum+=[5,5,5,10+(d.code>='2026014'&&d.code<='2026075'?75:0),350,6000,0][r]
 }
 return {gross:s.gross,fu,five:s.five,cash,levy:V.tax(cash),levels:s.levels,awards,fixed:sum(awards),blueSum}
}
function signs(blocks){
 assert.equal(blocks.length,13)
 const diff=sum(blocks)
 let extreme=0
 for(let mask=0;mask<8192;mask++){
  let value=0
  blocks.forEach((v,i)=>value+=mask&(1<<i)?-v:v)
  if(Math.abs(value)>=Math.abs(diff))extreme++
 }
 return {blocks,diff,won:blocks.filter(x=>x>0).length,lost:blocks.filter(x=>x<0).length,extreme,p:extreme/8192}
}
function compare(rows,k,j){
 const deltas=rows.map(r=>r[50][k].fixed-r[50][j].fixed)
 const blocks=Array.from({length:13},(_,i)=>sum(deltas.slice(i*180,(i+1)*180)))
 const grades=[0,1,2,3,4].map(g=>sum(rows.map(r=>r[50][k].awards[g]-r[50][j].awards[g])))
 assert.equal(sum(deltas),sum(grades))
 return {...signs(blocks),grades,more:deltas.filter(x=>x>0).length,less:deltas.filter(x=>x<0).length}
}
function replay(template){
 const rows=D.panels().slice(384).map(({d,groups},i)=>{
  const order=F.rank(d.code,groups,F.initial())
  const r={code:d.code,segment:Math.floor(i/180),5:{},50:{}}
  for(const k of ids)r[nOf(k)][k]=settle(Q.layout(order,template[k]),d)
  assert.equal(r[50].live.blueSum,r[50].repack.blueSum)
  return r
 })
 const stats=byId(k=>{
  const n=nOf(k),a=trial.stats(rows,all,n,k)
  const total=field=>sum(rows.map(r=>r[n][k][field]))
  return {...a,fixedNet:total('fixed')-a.cost,blueMeanNet:total('blueSum')/16-a.cost}
 })
 for(const [k,n,id] of [['five',5,'base'],['base',50,'base'],['live',50,'test']]){
  const p=prior.trials[n][id].always
  for(const field in p)assert.deepEqual(stats[k][field],p[field],k+' '+field)
 }
 let csv=line(['期号','分段',...ids.flatMap(k=>['奖级','常规元','福运元','至少五红','固定奖元','16蓝固定奖合计元'].map(x=>k+x))])
 for(const r of rows)csv+=line([r.code,r.segment+1,...ids.flatMap(k=>{
  const t=r[nOf(k)][k]
  return ['L'+t.levels,t.gross,t.fu,t.five,t.fixed,t.blueSum]
 })])
 const comparisons={liveVsBase:compare(rows,'live','base'),repackVsLive:compare(rows,'repack','live')}
 return {csv,stats,comparisons}
}
// Uniform marginal rates with frozen floating prices. On a six-red draw
// every other ticket has <=2 reds, so only same-blue sixth prizes add tax.
function promotion(){
 const lock=require('./value-forward.cjs').read(),f=lock.forecast
 assert.equal(f.extra,0)
 assert.equal(f.promo.share,0)
 assert.ok(f.promo.left>0)
 const cases={}
 for(const [key,a,b] of [['central',f.a,f.b],['stress',f.firstStress,f.secondStress]]){
  const gift=x=>{
   assert.ok(x>=0&&x<=100)
   const pre=V.net(a,b,x*V.six/5)
   let tax=0
   for(const k of [20,...Array(15).fill(2)])
    tax+=k*V.tax(a+(5+x)*(k-1))+(50-k)*V.tax(b+(5+x)*k)
   return {pre,after:pre-tax/Q.total/50}
  }
  const none=gift(0),full=gift(5)
  function need(field){
   let x=0
   while(gift(x)[field]<0)x++
   return x
  }
  cases[key]={a,b,none,full,neededPre:need('pre'),neededAfter:need('after')}
 }
 for(const [key,value] of [['after',cases.central.none.after],['eligibleAfter',cases.central.full.after],
  ['eligiblePre',cases.central.full.pre],['stressed',cases.stress.none.after]])
  assert.ok(Math.abs(lock.conditions[50][key]-value)<1e-12)
 return {code:f.code,prior:f.prior,left:f.promo.left,fiveAfter:lock.conditions[5].after,cases}
}
function risk(q,exact){
 const masses=H.histogram(q)
 const count=predicate=>sum(masses.map(([v,t,c])=>predicate(v*5,t)?c:0))
 assert.equal(count(()=>true),Q.total)
 assert.equal(count((v,t)=>v>100||t),exact.profit)
 assert.equal(count((v,t)=>v>=100||t),exact.paid)
 const fixed=sum(masses.map(([v,,c])=>5*v*c))
 assert.equal(fixed,50*(162*3000+7695*200+137475*10+1043640*5))
 const losses=Object.fromEntries(masses.filter(([v,t])=>!t&&v<20).map(([v,,c])=>[100-v*5,c]))
 return {masses,fixed,losses,run:H.streak(exact.paid/Q.total),
  lo:H.cumulative(masses,100,false),hi:H.cumulative(masses,100,true)}
}
function build(){
 const five=R.five(),{template,...search}=R.search()
 const {base,two:live}=Q.shapes(50)
 const tickets={five:Q.shapes(5).base,base,live,repack:template}
 const riskLive=risk(live,search.ref),riskNew=risk(template,search.result)
 assert.deepEqual(riskLive.masses,prior.search[50].stats.two.masses)
 assert.deepEqual(five[0].widths,[2,2,1])
 const changes=template.flatMap((t,i)=>t.blue===live[i].blue?[]:[[i+1,live[i].blue,t.blue]])
 const {csv,...history}=replay(tickets)
 const report={five,search,changes,riskLive,riskNew,...history,promotion:promotion()}
 return {'repack-history.csv':csv,'repack-results.json':JSON.stringify(report,(_,v)=>round(v),2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.12 · 五注分拆、50 注分蓝、回本分布、2340 期历史逐注核奖与派奖缺口核对通过')
}
module.exports={build,signs,promotion,settle}
module.exports.replay=replay
module.exports.risk=risk
