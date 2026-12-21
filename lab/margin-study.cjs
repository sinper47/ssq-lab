'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const P=require('./margin-policy.cjs'),J=require('./joint-model.cjs')
const D=require('./fusion-data.cjs'),T=require('./time-study.cjs'),trial=require('./value-trial.cjs')
const {names,mean,sum}=P,{mapping,stats}=trial
const db=require('../cloud.json'),sizes=[5,50],all=()=>true
const round=x=>typeof x==='number'?+x.toFixed(12):x
const line=a=>a.map(round).join(',')+'\n'
function rows(){
 const data=require('./joint-data.cjs').data.slice()
 const lock=db.release13.locks.find(t=>t.source==='2026146')
 const d=db.draws.find(t=>t.code===lock.source),p=db.frozen.prices[d.code]
 const [sales,,c1,c2]=lock.market
 data.push([d.code,d.red.concat(d.blue),sales,c1,c2,p.p1m,p.p2m])
 assert.deepEqual([data.length,data[1201][0],data[3540][0],data[3542][0]],[3543,'2011070','2026144','2026146'])
 return data
}
function comb(n,k){
 if(k<0||k>n)return 0
 let result=1
 for(let j=1;j<=k;j++)result=result*(n-j+1)/j
 return result
}
// Intersection of two top-four events. Sum over the number of common reds drawn.
function overlap(shared,sameBlue){
 let mass=0
 for(let both=0;both<=shared;both++)for(let a=0;a<=6-shared;a++)for(let b=0;b<=6-shared;b++){
  const x=both+a,y=both+b
  if(x<4||y<4)continue
  const blue=x>=5&&y>=5?16:(x===4&&y===4&&!sameBlue?0:1)
  mass+=blue*comb(shared,both)*comb(6-shared,a)*comb(6-shared,b)*comb(21+shared,6-both-a-b)
 }
 return mass
}
const pairTable=[false,true].map(s=>Array.from({length:6},(_,k)=>overlap(k,s)))
function pairMass(q){
 let count=0
 const mask=q.map(t=>t.red.reduce((m,x)=>m+2**(x-1),0))
 for(let i=0;i<q.length;i++)for(let j=0;j<i;j++){
  let v=mask[i]&mask[j],k=+(mask[i]>=2**32&&mask[j]>=2**32)
  while(v){v&=v-1;k++}
  assert.ok(k<6)
  count+=pairTable[+(q[i].blue===q[j].blue)][k]
 }
 return count
}
function settle(q,row){
 const [code,balls,,,,p1m,p2m]=row
 const t=T.settle(q,{code,red:balls.slice(0,6),blue:balls[6],price:{p1m,p2m}})
 const fu=t.bonus*5,cash=t.gross+fu
 const fixed=sum(t.counts.slice(2).map((v,k)=>v*[3000,200,10,5][k]))+fu
 return {levels:t.levels,five:t.five,gross:t.gross,fu,cash,levy:P.levy(cash),fixed,pair:pairMass(q)}
}
function periodStats(a,n,k){
 const s=stats(a,all,n,k)
 const samples=a.map(t=>t[n][k])
 const pair=sum(samples.map(t=>t.pair))
 return {...s,fixedNet:sum(samples.map(t=>t.fixed))-s.cost,
  top4Full:samples.filter(t=>!t.pair).length,top4Lower:(7873*n-pair/a.length)/J.space,
  top4Upper:7873*n/J.space}
}
function comparison(a,k){
 const avg=field=>mean(a.map(t=>t[k][field]))
 const effect=t=>t[k].net-t.uniform.net
 const diff=mean(a.map(effect))
 const per=Array.from({length:13},(_,i)=>mean(a.slice(i*180,(i+1)*180).map(effect)))
 const omitted=per.map(v=>(sum(per)-v)/12)
 let extreme=0
 for(let mask=0;mask<8192;mask++){
  let value=0
  per.forEach((v,i)=>value+=mask&(1<<i)?-v:v)
  extreme+=+(Math.abs(value)+1e-12>=Math.abs(sum(per)))
 }
 const recent=mean(a.slice(-360).map(effect))
 const positive=per.filter(x=>x>0).length
 const matches=a.filter(t=>t[k].w)
 const conditional=field=>mean(matches.map(t=>t[field]))
 return {matches:matches.length,weight:avg('w'),missingPrice:matches.filter(t=>!t.c1).length,
  secondUnit:conditional('unit'),firstUnits:conditional('c1'),secondUnits:conditional('c2'),
  net:avg('net'),raw:avg('raw'),pre:avg('pre'),optimistic:avg('optimistic'),missing:avg('missing'),
  firstGain:avg('first')-mean(a.map(t=>t.uniform.first)),secondGain:avg('second')-mean(a.map(t=>t.uniform.second)),
  diff,recent,per,positive,extreme,p:extreme/8192,
  omitMin:Math.min(...omitted),omitMax:Math.max(...omitted),
  relative:diff>0&&recent>0&&positive>=7&&Math.min(...omitted)>0}
}
function run(){
 const history=P.rolling(),data=rows(),a=[]
 history.initialize(data.slice(0,817))
 for(let i=817;i<data.length;i++){
  const row=data[i],code=row[0],play=i>=1201&&i<=3540
  const {groups}=history.predict(code,play)
  const t=history.observe(row)
  if(!play)continue
  t.segment=Math.floor(a.length/180)
  t.c1=row[3];t.c2=row[4];t.unit=row[6]
  for(const n of sizes)t[n]=mapping(names,k=>settle(groups[n][k],row))
  a.push(t)
 }
 const lock=require('./value-forward.json')
 const next=history.predict(lock.target).decision
 assert.equal(lock.forecast.promo.share,0)
 assert.ok(lock.forecast.promo.left>0)
 const after=mean(next.estimates),bonus=5*1043640/J.space
 const current={target:lock.target,source:lock.source,...next,after,bonus,
  five:5*after,fifty:50*after,fiftyIfEligible:50*(after+bonus),
  addedUnitNeeded:Math.ceil(-after*J.space/1043640)}
 return {a,current}
}
function build(){
 const {a,current}=run()
 const reference=require('./repack-results.json').stats
 const measures=mapping(names,k=>comparison(a,k))
 const bySize=mapping(sizes,n=>mapping(names,k=>periodStats(a,n,k)))
 const summary={n:a.length,first:a[0].code,last:a.at(-1).code,measures,bySize,
  D:{5:reference.five,50:reference.live},lowActive:a.filter(t=>t.decision.action==='low').length,
  positive:a.filter(t=>t.decision.positive).map(t=>t.code),current}
 let log=line(['期号','段','需求顺位','一等注数','二等注数','公告二等','此前两段增量1','此前两段增量2','动态方案','估值1','估值2','两段均正',
  ...names.flatMap(k=>['权重','一等','二等','模拟税后','不居中','税前','乐观','补缺'].map(x=>k+x))])
 let tickets=line(['期号','注数',...names.flatMap(k=>['奖级','常规奖金','福运','至少五红','固定奖','四等以上两两重叠数'].map(x=>k+x))])
 for(const t of a){
  const d=t.decision
  log+=line([t.code,t.segment+1,t.k+1,t.c1,t.c2,t.unit,...d.gains,d.action,...d.estimates,+d.positive,
   ...names.flatMap(k=>{
    const v=t[k]
    return [v.w,v.first,v.second,v.net,v.raw,v.pre,v.optimistic,v.missing]
   })])
  for(const n of sizes)tickets+=line([t.code,n,...names.flatMap(k=>{
   const v=t[n][k]
   return ['L'+v.levels,v.gross,v.fu,v.five,v.fixed,v.pair]
  })])
 }
 return {'margin-history.csv':log,'margin-tickets.csv':tickets,'margin-results.json':JSON.stringify(summary,(_,v)=>round(v),2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.13 · 分奖抽样、五组估值、两段决策及 2340 期两档逐注核奖通过')
}
module.exports={rows,overlap,pairMass,settle,build,comparison,periodStats}
