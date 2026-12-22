'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const P=require('./margin-policy.cjs'),V=require('./value-model.cjs'),D=require('./fusion-data.cjs')
const S=require('./second-policy.cjs'),H=require('./heat-policy.cjs'),{map}=require('./top-policy.cjs')
const {mean}=V
const avg=(a,k)=>a.length?mean(a.map(t=>t[k])):null
const round=x=>typeof x==='number'?+x.toFixed(12):x
const line=a=>a.map(round).join(',')+'\n'
const salesBands=S.markets.slice(0,3)
function performance(a){
 const cold=a.filter(t=>t.cold),hot=a.filter(t=>t.rank>12)
 return {...S.stability(a),cold:cold.length,hot:hot.length,coldUnit:avg(cold,'unit'),
  hotUnit:avg(hot,'unit'),net:avg(a,'net'),uniform:avg(a,'uniform')}
}
function features(a){
 return map(Object.keys(a[0].flags),key=>{
  function compare(part){
   const x=part.filter(t=>t.flags[key]),y=part.filter(t=>!t.flags[key])
   if(!x.length||!y.length)return null
   return {n:x.length,withCold:avg(x,'cold'),withoutCold:avg(y,'cold'),withUnit:avg(x,'unit'),
    withoutUnit:avg(y,'unit'),gap:avg(x,'unit')-avg(y,'unit')}
  }
  const blocks=Array.from({length:13},(_,i)=>compare(a.slice(i*180,i*180+180)).gap)
  return {...compare(a),positive:blocks.filter(x=>x>0).length,blocks,
   sales:map(salesBands,k=>compare(a.filter(t=>t.market===k)).gap)}
 })
}
function windows(past,k){
 assert.ok(past.length>=360)
 const estimates=[past.slice(-360,-180),past.slice(-180)].map(b=>mean(b.map(t=>t[k].first+t[k].second))+P.fixed-2)
 return {estimates,average:mean(estimates),net:Math.min(...estimates)}
}
function thresholdDay(past,code,forecast,known,actual){
 // This section only applies to the 2026 campaign, after the Fu period.
 assert.ok(forecast.kind==='ordinary'&&forecast.promo.left>0&&past.at(-1).code<code)
 const base=windows(past,'low'),plus=H.extra(forecast,known)
 const prior=plus==null?null:base.net+plus
 const need=S.threshold(base.net,{L:5}).needB
 if(!actual){
  const cases=map(['low','uniform'],k=>{
   const x=windows(past,k)
   return {...x,perFive:5*x.average,perFifty:50*x.average,eligibleFifty:50*(x.average+plus),
    scenarios:map(['none','half','all','fee'],key=>{
     const q=key==='none'?0:key==='half'?0.5:1,fee=key==='fee'?.01:0
     return {withoutSix:S.threshold(x.net,{q,fee}),withSix:S.threshold(x.net,{q,fee,L:5})}
    })}
  })
  return {code,prior,cases,promo:forecast.promo}
 }
 const {h,u,k}=actual.promo,{b,c2}=actual
 assert.equal(h>0,forecast.promo.bonus>0)
 const funds=h?S.funds(c2,b,h,need):null
 const shared=funds?.shared??0
 assert.ok(H.share(b,c2)>10000)
 assert.ok(!h||shared<=u)
 const conditional=S.threshold(base.net,{L:5,B:shared})
 const posted=S.threshold(base.net,{L:5,B:u})
 return {code,net:base.net,prior,h,u,k,need,shared,funds,
  needSix:conditional.needL,spent6:k*5,required6:k*conditional.needL,
  posted:posted.net,conditional:conditional.net}
}
function run(){
 const rows=require('./top-source.cjs').rows(),market=V.series()
 const model=V.makeModel(),strategy=P.rolling(),past=[],known=[],checks=[],a=[]
 const original=D.read('heat-history.csv').trim().split('\n').slice(1)
 const history=rows.slice(0,817)
 strategy.initialize(history)
 const sales=history.map(t=>t[2])
 for(const [j,actual] of market.entries()){
  const i=817+j,row=rows[i],code=row[0]
  assert.equal(actual.code,code)
  const f=model.predict(code)
  strategy.predict(code)
  if(f.promo)checks.push(thresholdDay(past,code,f,known,actual))
  const x=strategy.observe(row)
  if(i>=1201&&i<=3540){
   const m=S.sales(sales),rank=x.k+1
   const l=original[a.length].split(',')
   assert.equal(code,l[0]);assert.equal(rank,+l[2])
   assert.ok(Math.abs(x.low.net-Number(l[22]))<1e-9)
   const flags=S.describe(row[1].slice(0,6),rows[i-1][1].slice(0,6))
   const unit=H.after(H.share(row[6],row[4]))
   a.push({code,segment:Math.floor(a.length/180),...m,pool:+l[6]?'poolHigh':'poolRest',
    rule:l[7],rank,cold:Number(rank<=4),flags,unit,net:x.low.net,uniform:x.uniform.net,
    effect:x.low.second-x.uniform.second,raw:(x.low.w-1)*x.g.second})
  }
  if(actual.promo?.h)known.push(H.additional(actual))
  past.push(x);sales.push(row[2]);model.observe({...actual,c1:row[3],c2:row[4]},f)
 }
 assert.equal(a.length,2340);assert.equal(checks.length,19)
 const code='2026147',forecast=model.predict(code)
 assert.deepEqual(forecast,require('./value-forward.json').forecast)
 const next=thresholdDay(past,code,forecast,known)
 assert.ok(Math.abs(next.cases.low.net-require('./heat-results.json').next.gates.low.worst)<1e-9)
 return {a,checks,next}
}
function summarize(checks){
 const a=checks.filter(t=>t.h)
 const range=f=>[Math.min(...a.map(f)),mean(a.map(f)),Math.max(...a.map(f))]
 return {n:a.length,posted:range(t=>t.u),shared:range(t=>t.shared),counts:range(t=>t.h),
  required:range(t=>t.need),needSix:range(t=>t.needSix),funds:range(t=>t.funds.required),
  maxIncludingUs:range(t=>t.funds.maxIncludingUs),maxRatio:Math.max(...a.map(t=>t.shared/t.need)),
  fitsCap:a.filter(t=>t.funds.withinCap).length,postedPass:a.filter(t=>t.posted>0).length,
  sharedPass:a.filter(t=>t.conditional>0).length,best:a.reduce((v,t)=>v.conditional>t.conditional?v:t),
  forwardKnown:a.filter(t=>t.prior!=null).length,forwardPass:a.filter(t=>t.prior>0).length}
}
function build(){
 const {a,checks,next}=run()
 const result={first:a[0].code,last:a.at(-1).code,overall:performance(a),features:features(a),
  markets:map(S.markets,k=>performance(a.filter(t=>[t.market,t.pool,t.rule].includes(k)))),
  next,bonus:summarize(checks),lastSix:checks.at(-1)}
 const keys=Object.keys(result.features)
 let history=line(['期号','段','前期销量','下界','上界','销量档','池档','制度','顺位','二等分摊税后','居中二等增量','原始二等增量','低需求净额','均匀净额',...keys])
 for(const t of a)history+=line([t.code,t.segment+1,t.prior,t.lo,t.hi,t.market,t.pool,t.rule,t.rank,t.unit,
  t.effect,t.raw,t.net,t.uniform,...keys.map(k=>+t.flags[k])])
 let bonus=line(['期号','弱段基础净额','开前加奖后弱段估计','合格二等原注数','公告二等加奖','压力分摊','保留六等5元所需二等额外金额',
  '合计上限余量','所需专项资金','最多合格注数含新增者','公告单价情景净额','压力分摊情景净额','保留压力分摊所需六等额外金额',
  '原合格六等注数','原六等支出','按原合格注数的所需六等资金'])
 for(const t of checks)bonus+=line([t.code,t.net,t.prior,t.h,t.u,t.shared,t.need,t.funds?.room,t.funds?.required,t.funds?.maxIncludingUs,
  t.posted,t.conditional,t.needSix,t.k,t.spent6,t.required6])
 return {'second-history.csv':history,'second-bonus.csv':bonus,'second-results.json':JSON.stringify(result,(_,x)=>round(x),2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [name,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+name,body,{flag:'wx'})
  else assert.equal(D.digest(body),D.digest(D.read(name)),name)
 }
 console.log('V16.17 · 二等分奖跨市场增量、特征和逐期加奖门槛复算通过')
}
module.exports={run,build,performance}
