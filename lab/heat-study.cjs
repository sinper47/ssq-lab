'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const H=require('./heat-policy.cjs'),V=require('./value-model.cjs'),P=require('./margin-policy.cjs')
const J=require('./joint-model.cjs'),D=require('./fusion-data.cjs'),{map}=require('./top-policy.cjs')
const {mean,sum}=V,{dayTypes}=H
const sizes=[5,50],arms=['uniform','low']
const csv=file=>D.read(file+'.csv').trim().split('\n').slice(1).map(t=>t.split(','))
const round=x=>typeof x==='number'?+x.toFixed(12):x
const line=x=>x.map(round).join(',')+'\n'
function gate(net,plus){
 const worst=Math.min(...net)
 return {net,mean:mean(net),worst,pass:worst>0,plus,eligible:plus===null?null:worst+plus>0}
}
function run(){
 const rows=require('./top-source.cjs').rows(),market=V.series()
 const history=csv('pairs-history'),tickets=csv('pairs-tickets')
 const model=V.makeModel(),past=[],known=[],days=[]
 assert.equal(history.length,2340);assert.equal(tickets.length,4680)
 for(const [i,day] of market.entries()){
  const j=i-384,row=rows[817+i],f=model.predict(day.code)
  assert.equal(row[0],day.code)
  const [code,,sales,c1,c2,a,b]=row
  // Use the corrected counts for settlement while retaining the previous published pool.
  const actual={...day,c1,c2}
  if(j>=0&&j<history.length){
   const h=history[j],rank=+h[2]
   assert.deepEqual([h[0],+h[3],+h[4],+h[5]],[code,c1,c2,b])
   const dates=map(sizes,n=>H.plan(past,f,n))
   const plus=H.extra(f,known)
   const gates=map(arms,k=>{
    const off=k==='uniform'?12:18
    return gate([+h[off],+h[off+1]],plus)
   })
   const base=V.fu/J.space*Number(dates[5].fu)
   assert.equal(base,P.extra(code))
   const special=dates[50].promo
   const z=H.additional(actual),center=f.promo?.bonus&&known.length?mean(known):0
   const t={code,segment:Math.floor(j/180),rank,tier:H.tier(rank),
    pool:f.pool,poolGroup:H.poolClass(f.pool),high:dates[5].high,
    regime:special?'promo':f.kind==='fu'?'fu':'other',dates,gates,
    c1,c2,density:(c1+c2)*2*J.reds/sales,postedA:c1?a:null,postedB:b,
    adjA:H.after(H.share(a,c1)),adjB:H.after(H.share(b,c2)),fu:base,z,center}
   t.fillA=c1?t.adjA:8e6
   for(const k of arms){
    const idx=k==='uniform'?8:14,w=+h[idx]
    assert.equal(w,k==='uniform'?1:t.tier==='cold'?4:0)
    const first=+h[idx+1],second=+h[idx+2],net=+h[idx+3]
    assert.ok(Math.abs(net-first-second-base-P.fixed+2)<1e-9)
    const sixth=special?V.six/J.space:0,bonus=center+w*(z-center)
    t[k]={first,second,net,sixth,bonus,eligible:net+sixth+bonus,
     raw:P.fixed+base-2+w*(t.adjA+15*t.adjB)/J.space,rawBonus:sixth+w*z}
   }
   t.tickets=map(sizes,n=>{
    const l=tickets[2*j+Number(n===50)]
    assert.deepEqual([l[0],+l[1]],[code,n])
    return map(arms,k=>{
     const m=k==='uniform'?2:8,levels=l[m].slice(1)
     assert.equal(levels.length,n)
     return {levels,regular:+l[m+1],fu:+l[m+2],five:+l[m+3]}
    })
   })
   days.push(t)
  }
  if(actual.promo?.h)known.push(H.additional(actual))
  model.observe(actual,f);past.push(actual)
 }
 const f=model.predict('2026147'),p=require('./pairs-results.json').decisions
 assert.deepEqual(f,require('./value-forward.json').forecast)
 const next={code:f.code,source:f.prior,pool:f.pool,kind:f.kind,promo:f.promo,
  dates:map(sizes,n=>H.plan(past,f,n)),gates:map(arms,k=>gate(p[k].next.net,H.extra(f,known)))}
 return {days,next}
}
function heat(a){
 const extra=['postedA','postedB','fillA','c1','c2','density']
 const basic=map(['cold','middle','hot'],k=>{
  const v=a.filter(t=>t.tier===k)
  return {n:v.length,missing:v.filter(t=>!t.c1).length,
   ...map([...extra,'adjA','adjB'],x=>mean(v.filter(t=>t[x]!=null).map(t=>t[x])))}
 })
 const main=map(['adjA','adjB'],k=>H.contrast(H.match(a,k)))
 const sensitivity=map(extra,k=>H.summarize(H.match(a,k)))
 const relativePool=map(['adjA','adjB'],k=>H.summarize(H.match(a,k,'high')))
 return {basic,main,sensitivity,relativePool}
}
function replay(a,n,k){
 const u=a.map(t=>t.tickets[n][k]),count=f=>u.filter(f).length
 const regular=sum(u.map(v=>v.regular)),fu=sum(u.map(v=>v.fu)),stake=a.length*n*2
 const net=regular+fu-stake
 return {stake,hit:count(v=>v.regular>0),paid:count(v=>v.regular>=2*n),profit:count(v=>v.regular>2*n),
  five:count(v=>v.five),first:count(v=>v.levels.includes('1')),second:count(v=>v.levels.includes('2')),
  regular,fu,net,after:net-sum(u.map(v=>V.tax(v.regular+v.fu)))}
}
function timing(a,n,k,key){
 const take=t=>t.dates[n][key],picked=a.filter(take)
 if(!picked.length)return null
 const blocks=Array.from({length:13},(_,i)=>a.slice(i*180,(i+1)*180))
 const parts=blocks.map(b=>({all:b,chosen:b.filter(take)}))
 const budget=t=>t[k].net+(n===50?t[k].sixth+t[k].bonus:0)
 const metrics={first:t=>t[k].first,second:t=>t[k].second,fu:t=>t.fu,
  sixth:t=>n===50?t[k].sixth:0,bonus:t=>n===50?t[k].bonus:0,net:t=>t[k].net,eligible:budget,
  raw:t=>t[k].raw,rawEligible:t=>t[k].raw+(n===50?t[k].rawBonus:0)}
 const changes={}
 for(const [name,measure] of Object.entries(metrics)){
  const selected=mean(picked.map(measure))
  const paired=parts.map(({all,chosen})=>({mass:chosen.length,
   total:sum(chosen.map(measure))-chosen.length*mean(all.map(measure))}))
  const diff=H.summarize(paired)
  changes[name]={selected,random:selected-diff.estimate,gain:diff.estimate}
  if(key==='union'&&['net','eligible'].includes(name))changes[name].segments=diff
 }
 const counts=parts.map(p=>p.chosen.length)
 return {n:picked.length,counts,changes,replay:replay(picked,n,k)}
}
function gates(a,k){
 const ready=a.filter(t=>t.gates[k].pass),eligible=a.filter(t=>t.gates[k].eligible===true)
 const choose=f=>a.filter(t=>f(t)!=null).reduce((x,y)=>!x||f(y)>x.net?{code:y.code,net:f(y)}:x,null)
 return {positive:ready.map(t=>t.code),eligible:eligible.map(t=>t.code),
  unknown:a.filter(t=>t.gates[k].eligible===null).map(t=>t.code),
  best:choose(t=>t.gates[k].worst),eligibleBest:choose(t=>t.gates[k].plus==null?null:t.gates[k].worst+t.gates[k].plus)}
}
function build(){
 const {days:a,next}=run()
 const result={n:a.length,start:a[0].code,end:a.at(-1).code,heat:heat(a),next,gates:map(arms,k=>gates(a,k)),
  timing:map(sizes,n=>map(arms,k=>map(dayTypes,d=>timing(a,n,k,d))))}
 let history=line(['期号','段','需求顺位','热度','前期奖池','阈值','高池','制度','5注联合','50注联合',
  '一等注数','二等注数','公告一等','公告二等','模拟分摊税后一等','模拟分摊税后二等','福运期望','活动二等增量',
  ...arms.flatMap(k=>['模拟净额','50注全合格','两段较低净额','全合格开前加奖估计'].map(f=>k+f))])
 for(const t of a)history+=line([t.code,t.segment+1,t.rank,t.tier,t.pool,t.dates[5].threshold,+t.high,
  t.regime,+t.dates[5].union,+t.dates[50].union,t.c1,t.c2,t.postedA,t.postedB,t.adjA,t.adjB,t.fu,t.z,
  ...arms.flatMap(k=>[t[k].net,t[k].eligible,t.gates[k].worst,t.gates[k].plus])])
 return {'heat-history.csv':history,'heat-results.json':JSON.stringify(result,(_,v)=>round(v),2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(body),D.digest(D.read(file)),file)
 }
 console.log('V16.16 · 购买热度分层、一二等分摊、派奖日历和回本门槛复算通过')
}
module.exports={run,build,timing,heat}
