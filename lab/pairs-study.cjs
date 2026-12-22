'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const X=require('./pairs-policy.cjs'),{names,sizes,ceiling,unit}=X
const P=require('./margin-policy.cjs'),{mean,sum}=P
const A=require('./margin-study.cjs'),J=require('./joint-model.cjs')
const T=require('./top-policy.cjs'),{map}=T
const {tail}=require('./top-study.cjs')
const D=require('./fusion-data.cjs')
const locked=require('./top-forward.json')
const round=x=>typeof x==='number'?+x.toFixed(12):x
const line=cells=>cells.map(round).join(',')+'\n'
const avg=(a,f)=>mean(a.map(f))
const modes=['first','second','pre','optimistic','missing']
function power(){
 const tests=require('./top-results.json').tests.all,n=locked.limit
 return map(['red','blue1','blue3'],k=>{
  const p={red:1/4,blue1:1/64,blue3:3/64}[k],rate=tests[k].count/2340
  let need=1
  while(12*tail(n,need,p)>=.05)need++
  return {p,n,need,prob:tail(n,need,p),rate,power:tail(n,need,rate)}
 })
}
function run(){
 const rows=require('./top-source.cjs').rows(),crowd=J.crowd(),a=[],daily=[]
 const history=rows.slice(0,817).map(T.encode),values=rows.slice(637,817).map(P.prices)
 for(const row of rows.slice(0,817))crowd.observe(row)
 for(let i=817;i<rows.length;i++){
  const row=rows[i],code=row[0],play=i>=1201&&i<=3540
  const model=X.train(history,crowd,code)
  const gate=play?X.gate(daily,code):null
  const center=map(modes,k=>avg(values.slice(-180),v=>v[k]))
  const samples=play?model.sample():null
  const g=P.prices(row),{w,rank}=model.evaluate(row)
  const t={code,g,rank,gate,...map(names,k=>P.score(code,g,center,w[k]))}
  assert.ok(Math.abs(t.higher.net+t.lower.net-2*t.low.net)<1e-10)
  if(play){
   t.segment=Math.floor(a.length/180)
   t.c1=row[3];t.c2=row[4];t.b=row[6];t.density=2*J.reds*(row[3]+row[4])/row[2]
   for(const n of sizes)t[n]=map(names,k=>A.settle(samples[n][k],row))
   a.push(t)
  }
  daily.push(t);values.push(g);crowd.observe(row);history.push(T.encode(row))
 }
 assert.equal(rows.at(-1)[0],locked.source)
 const next=X.gate(daily,locked.start)
 return {a,next}
}
function paired(a){
 const diff=t=>t.higher.net-t.low.net
 const blocks=Array.from({length:13},(_,j)=>avg(a.slice(j*180,j*180+180),diff))
 let extreme=0
 for(let m=0;m<8192;m++){
  const stat=sum(blocks.map((d,i)=>(m>>i)&1?d:-d))
  if(Math.abs(stat)+1e-12>=Math.abs(sum(blocks)))extreme++
 }
 const raw=avg(a,t=>t.higher.raw-t.low.raw),gain=avg(a,diff)
 const recent=avg(a.slice(-360),diff),omitMin=(sum(blocks)-Math.max(...blocks))/12
 const positive=blocks.filter(v=>v>0).length,p=extreme/8192
 const best=a.reduce((b,t)=>diff(t)>diff(b)?t:b)
 return {gain,raw,first:avg(a,t=>t.higher.first-t.low.first),second:avg(a,t=>t.higher.second-t.low.second),
  blocks,positive,p,extreme,recent,omitMin,best:best.code,withoutBest:(sum(a.map(diff))-diff(best))/(a.length-1),
  retain:Math.min(gain,raw,recent,omitMin)>0&&positive>=7&&p<.05}
}
function scenario(a){
 const base=P.fixed+avg(a,t=>P.extra(t.code))-2
 const g=a.map(t=>t.g.first+t.g.second)
 return {n:a.length,base,uniform:mean(g)+base,...map([4,8,16],c=>ceiling(g,c)+base),
  optimistic:ceiling(a.map(t=>t.g.optimistic),8)+base}
}
function decisions(a,next,k){
 const best=a.reduce((b,t)=>t.gate[k].worst>b.gate[k].worst?t:b)
 const gate=next[k],net=mean(gate.net)
 return {positive:a.filter(t=>t.gate[k].positive).map(t=>t.code),
  closest:{code:best.code,...best.gate[k]},next:{...gate,netMean:net,five:5*net,fifty:50*net,
   eligible:50*(net+5*unit),eligibleWorst:50*(gate.worst+5*unit)}}
}
function measures(a,k){
 const inc=a.filter(t=>t[k].w)
 return {matches:inc.length,firstCount:avg(inc,t=>t.c1),secondCount:avg(inc,t=>t.c2),
  unit:avg(inc,t=>t.b),density:avg(inc,t=>t.density),rank:avg(inc,t=>t.rank),
  ...map(['first','second','net','pre','raw','optimistic','missing'],f=>avg(a,t=>t[k][f])),
  latest:avg(a.slice(-360),t=>t[k].net),gain:avg(a,t=>t[k].net-t.uniform.net)}
}
function build(){
 const {a,next}=run(),prior=require('./repack-results.json').stats
 const result={n:a.length,start:a[0].code,end:a.at(-1).code,forecast:locked.start,
  main:paired(a),prices:map(names,k=>measures(a,k)),decisions:map([...names,'ideal'],k=>decisions(a,next,k)),
  full:scenario(a),recent:scenario(a.slice(-360)),power:power(),
  trials:map(sizes,n=>({D:n===5?prior.five:prior.live,...map(names,k=>A.periodStats(a,n,k))}))}
 let history=line(['期号','段','需求顺位','一等注数','二等注数','二等单价','分摊税后一等期望','分摊税后二等期望',
  ...names.flatMap(k=>['权重','一等估值','二等估值','单注净额','此前段净额','近段净额'].map(t=>k+t)),
  '事后最优此前段净额','事后最优近段净额'])
 let tickets=line(['期号','注数',...names.flatMap(k=>['奖级','常规奖金','福运','同注至少五红','固定奖含福运','四等以上交集'].map(t=>k+t))])
 for(const t of a){
  history+=line([t.code,t.segment+1,t.rank,t.c1,t.c2,t.b,t.g.first,t.g.second,
   ...names.flatMap(k=>[t[k].w,t[k].first,t[k].second,t[k].net,...t.gate[k].net]),...t.gate.ideal.net])
  for(const n of sizes)tickets+=line([t.code,n,...names.flatMap(k=>{
   const q=t[n][k]
   return ['L'+q.levels,q.gross,q.fu,q.five,q.fixed,q.pair]
  })])
 }
 return {'pairs-history.csv':history,'pairs-tickets.csv':tickets,'pairs-results.json':JSON.stringify(result,(_,v)=>round(v),2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [name,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+name,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(name)),D.digest(body),name)
 }
 console.log('V16.15 · 需求配对、增量、逐票对照、动态门槛和经验分布上限已复算')
}
module.exports={build,power,paired,scenario}
