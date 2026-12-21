'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const M=require('./share-model.cjs'),P=require('./tie-policy.cjs'),J=require('./joint-model.cjs')
const D=require('./fusion-data.cjs'),V=require('./value-model.cjs'),L=require('./value-trial.cjs')
const T=require('./time-study.cjs'),W=require('./width.cjs'),F=require('./fusion.js'),S=require('../records.js')
const db=require('../cloud.json'),{mean,sum,quantile}=V,{objects,sizes}=P
const ids=['reference',...M.ids]
const line=a=>a.map(x=>typeof x==='number'?+x.toFixed(10):x).join(',')+'\n'
const all=()=>true
function result(q,d){
 const t=T.settle(q,d),cash=t.gross+t.bonus*5
 const fixed=t.levels.split('').reduce((s,v)=>s+(+v>2?S.unit(+v,d.price):0),t.bonus*5)
 return {levels:t.levels,gross:t.gross,fu:t.bonus*5,cash,five:t.five,fixed,levy:V.tax(cash)}
}
function compact(a){
 const {q,...values}=a
 return values
}
function run(){
 const rows=[],data=require('./joint-data.cjs').data.slice(),market=V.series()
 const h=M.history(),panels=D.panels()
 h.initialize(data.splice(0,817))
 const latest=db.release13.locks.find(l=>l.source==='2026146'),last=market.at(-1)
 const draw=db.draws.find(t=>t.code===last.code)
 data.push([last.code,draw.red.concat(draw.blue),latest.market[0],last.c1,last.c2,last.a,last.b])
 assert.equal(data.length,market.length)
 for(const [i,m] of market.entries()){
  const code=m.code
  const {groups,d}=panels[i]??{groups:F.current(db,i-panels.length,S)}
  const pending=h.predict(code,groups)
  const {c,f,steady,richer,choices}=pending
  const row=data[i]
  assert.equal(row[0],code)
  const {prediction,da,db:adjustedB}=h.observe(row,m)
  if(i<384||!d)continue
  assert.equal(d.code,code)
  assert.equal(f.kind==='fu',code>='2026014'&&code<='2026075')
  const arms=objects(sizes,n=>{
   const basket=choices[n],r=objects(M.ids,k=>result(basket[k].q,d))
   const reference=result(n===5?groups[0]:W.expand(code,groups[0]),d)
   const reason=V.decide({stressed:basket.S.net},{deadline:d.date+'T19:55:00+08:00'})
   return {reference,...r,reason,values:objects(M.ids,k=>compact(basket[k]))}
  })
  rows.push({code,segment:Math.floor((i-384)/180),n:c.unique,stability:c.stability,steady,richer,
   red:objects(['D','U'],k=>M.evaluate(c[k],d.red)),kind:f.kind,forecast:prediction,
   demand:(m.c1+m.c2)*2*J.reds/d.sales,actual:m,da,adjustedB,...arms})
 }
 assert.equal(rows.length,2340)
 const lock=require('./value-forward.json'),i=db.release13.locks.findIndex(t=>t.target===lock.target)
 const {f,c,choices,steady,richer}=h.predict(lock.target,F.current(db,i,S))
 assert.equal(f.prior,lock.source)
 const next={code:f.code,through:f.prior,kind:f.kind,pool:f.pool,unique:c.unique,stability:c.stability,steady,richer,
  perTicket:objects(sizes,n=>{
   assert.equal(D.pack(choices[n].D.q),lock.tickets[n][n===5?'base':'test'])
   const v=compact(choices[n].S)
   return {D:compact(choices[n].D),U:compact(choices[n].U),S:v,
    hypotheticalDouble:n===50&&f.promo?.left>0?v.optimistic+V.six/J.space:null,
    reason:V.decide({stressed:v.net},{deadline:lock.conditions.deadline})}
  })}
 return {rows,next}
}
function scores(a){
 if(!a.length)return {n:0}
 return {n:a.length,...objects(['D','U'],k=>({
  hit:mean(a.map(r=>r.red[k].hit)),log:sum(a.map(r=>r.red[k].log))
 }))}
}
function errors(a,key,target){
 if(!a.length)return null
 const diff=a.map(t=>t.forecast[key]-target(t))
 return {mae:mean(diff.map(Math.abs)),rmse:Math.sqrt(mean(diff.map(x=>x*x))),bias:mean(diff)}
}
function accuracy(a){
 const observed=a.filter(t=>t.actual.c1>0)
 return {n:a.length,missingA:a.length-observed.length,
  ...objects(['average','old','forecast'],k=>errors(a,k,t=>t.actual.b)),
  dilutedA:errors(observed,'a',t=>t.da),tierA:errors(observed,'ap',t=>t.da),
  dilutedB:errors(a,'b',t=>t.adjustedB)}
}
function population(rows){
 return objects(['low','mid','high'],key=>{
  const a=rows.filter(t=>t.forecast.bin===key),win=a.filter(t=>t.actual.c1>0)
  return {n:a.length,density:mean(a.map(t=>t.demand)),missingA:a.length-win.length,
   a:mean(win.map(t=>t.actual.a)),b:mean(a.map(t=>t.actual.b)),da:mean(a.map(t=>t.da)),
   db:mean(a.map(t=>t.adjustedB)),medianB:quantile(a.map(t=>t.actual.b),.5)}
 })
}
function random(rows,n,take){
 const rng=P.generator(1611)
 const blocks=Array.from({length:13},(_,i)=>{
  const a=rows.filter(r=>r.segment===i)
  return {net:a.map(r=>r[n].S.cash-2*n),count:a.filter(take).length}
 })
 if(blocks.every(t=>t.count===0||t.count===t.net.length))return null
 const draws=Array.from({length:1000},()=>{
  let value=0
  for(const t of blocks){
   const v=t.net.slice()
   for(let j=0;j<t.count;j++){
    const k=j+rng(v.length-j)
    value+=v[k];v[k]=v[j]
   }
  }
  return value
 })
 const actual=sum(rows.filter(take).map(r=>r[n].S.cash-2*n))
 return {count:1000,median:(quantile(draws,.5)+quantile(draws,.501))/2,lo:quantile(draws,.05),hi:quantile(draws,.95),
  mean:mean(draws),atLeast:draws.filter(v=>v>=actual).length}
}
function stats(rows,n,k,take=all,compare=false){
 const matched=compare?random(rows,n,take):null
 const a=L.stats(rows,take,n,k,matched)
 const fixedNet=sum(rows.filter(take).map(r=>r[n][k].fixed))-a.cost
 return {...a,available:rows.length,fixedNet}
}
function review(rows,n){
 const priced=rows.filter(r=>r.richer[n]!==null)
 const economics=objects(M.ids,k=>{
  const a=rows.map(r=>r[n].values[k])
  return {mean:mean(a.map(x=>x.net)),positive:a.filter(x=>x.net>0).length,
   peak:Math.max(...a.map(x=>x.net)),optimistic:Math.max(...a.map(x=>x.optimistic)),
   avgA:mean(a.map(x=>x.a)),avgB:mean(a.map(x=>x.b))}
 })
 return {economics,all:objects(ids,k=>stats(rows,n,k)),
  stability:stats(rows,n,'S',r=>r.steady,true),price:stats(priced,n,'S',r=>r.richer[n],true),
  strict:stats(rows,n,'S',r=>r[n].reason==='模拟参与'),zero:stats(rows,n,'S',()=>false)}
}
function summarize(rows,next){
 const blocks=Array.from({length:13},(_,i)=>{
  const a=rows.filter(t=>t.segment===i)
  const p=accuracy(a)
  return {start:a[0].code,end:a.at(-1).code,...scores(a),old:p.old.mae,new:p.forecast.mae}
 })
 const red=scores(rows),metrics=accuracy(rows)
 const redWins=blocks.filter(x=>x.U.log>0).length,shareWins=blocks.filter(x=>x.new<x.old).length
 const results={next,blocks,red,redWins,shareWins,
  redPass:red.U.log>Math.max(0,red.D.log)&&redWins>=7,
  sharePass:shareWins>=7&&metrics.forecast.mae<metrics.old.mae&&metrics.forecast.rmse<metrics.old.rmse,
  unique:objects([1,2,3,4,5],i=>rows.filter(t=>t.n===i).length),
  stable:scores(rows.filter(t=>t.steady)),other:scores(rows.filter(t=>!t.steady)),
  metrics,active:accuracy(rows.filter(t=>t.kind==='fu')),last:accuracy(rows.slice(-360)),bins:population(rows),
  common:accuracy(rows.slice(360)),...objects(sizes,n=>review(rows,n))}
 const prev=require('./tie-results.json')
 for(const n of sizes){
  const a=results[n].all.D,t=prev.observed[n][n===5?'base':'test']
  for(const key of ['hit','regular','fu','fixedNet','five','net','blocks'])assert.deepEqual(a[key],t[key])
 }
 return results
}
function build(){
 const {rows,next}=run()
 const summary=summarize(rows,next)
 let log=line(['期号','不同红球组','删组稳定度','高稳定','D前六','U前六','D对数比','U对数比','制度','预测需求对数',
  '需求组','实测相对密度','二等均值预测','二等原模型','二等新模型','二等实际','一等稀释预测','一等稀释情景','二等稀释预测','二等稀释情景'])
 let decisions=line(['期号','注数','高稳定','高估值','决定','S序号',...ids.flatMap(k=>['常规','福运','五红','奖级'].map(x=>k+x)),
  ...M.ids.flatMap(k=>['一等稀释','二等稀释','税前每注','税后每注','乐观每注'].map(x=>k+x))])
 for(const r of rows){
  const {D:a,U:b}=r.red,x=r.forecast
  log+=line([r.code,r.n,r.stability,+r.steady,a.hit,b.hit,a.log,b.log,r.kind,x.z,x.bin,r.demand,x.average,x.old,x.forecast,r.actual.b,x.a,r.da,x.b,r.adjustedB])
  for(const n of sizes){
   const z=r[n]
   decisions+=line([r.code,n,+r.steady,r.richer[n]===null?'':+r.richer[n],z.reason,z.values.S.i,
    ...ids.flatMap(k=>[z[k].gross,z[k].fu,z[k].five,'L'+z[k].levels]),...M.ids.flatMap(k=>{
     const e=z.values[k]
     return [e.a,e.b,e.pre,e.net,e.optimistic]
    })])
  }
 }
 return {'share-history.csv':log,'share-decisions.csv':decisions,
  'share-results.json':JSON.stringify(summary,(_,v)=>typeof v==='number'?+v.toFixed(9):v,2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.11 · 共识、分奖及择期逐期复算通过')
}
module.exports={run,random,build}
