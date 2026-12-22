'use strict'
// Separate paper ledger. Never mutate the official archive or the D experiment.
const assert=require('node:assert/strict'),fs=require('node:fs')
const P=require('./margin-policy.cjs'),T=require('./top-policy.cjs'),X=require('./pairs-policy.cjs')
const S=require('./second-policy.cjs'),V=require('./value-model.cjs'),D=require('./fusion-data.cjs')
const J=require('./joint-model.cjs')
const start='2026147',sizes=[5,50],limit=180
const cutoff=day=>Date.parse(day+'T19:55:00+08:00')
const hash=value=>D.digest(JSON.stringify(value))
const round=x=>+x.toFixed(10)
function init(){
 const history=require('./top-source.cjs').rows()
 const model=P.rolling(),crowd=J.crowd(),values=[],past=[]
 model.initialize(history.slice(0,817))
 function observe(row){
  if(past.length>=817){
   model.predict(row[0])
   const {low}=model.observe(row)
   values.push(low.first+low.second)
  }
  crowd.observe(row);past.push(T.encode(row))
 }
 history.forEach(observe)
 let fu=false
 function make(lock,expected,time,previous){
  const {target,source,market}=lock
  assert.ok(market&&market[1]>0&&source===past.at(-1).code&&target>source)
  assert.ok(Date.parse(time)>=Date.parse(lock.time)&&Date.parse(time)<cutoff(expected))
  const kind=V.regime(target,market[1],fu)
  const base=P.fixed-2+(kind==='fu'?V.fu/J.space:0)
  const windows=[values.slice(-360,-180),values.slice(-180)].map(a=>round(P.mean(a)+base))
  const strategy=X.train(past,crowd,target).sample()
  const tickets=T.map(sizes,n=>D.pack(strategy[n].low))
  const record={version:'J2-low-1618',target,source,expected,time,parent:lock.hash,previous,
   stake:0,kind,windows,needSix:S.threshold(Math.min(...windows)).needL,tickets}
  return {...record,hash:hash(record)}
 }
 function advance(draw,lock,after,price){
  assert.ok(lock?.target===draw.code&&lock.source===past.at(-1).code)
  assert.ok(after?.source===draw.code&&after.market&&price)
  const [sales,,c1,c2]=after.market
  assert.ok(sales>0&&c1>=0&&c2>0&&price.p2m>0&&(!c1||price.p1m>0))
  fu=V.regime(draw.code,lock.market[1],fu)==='fu'
  observe([draw.code,draw.red.slice().sort((a,b)=>a-b).concat(draw.blue),sales,c1,c2,price.p1m,price.p2m])
 }
 return {make,advance}
}
function initial(db,time){
 const lock=db.release13.locks.find(x=>x.target===start)
 const expected=db.frozen.locks.find(x=>x.target===start).expected
 return init().make(lock,expected,time,null)
}
function publish(first){
 const stats=require('./pairs-results.json').trials,results=require('./second-results.json')
 const comparison=T.map(sizes,n=>T.map(['D','low','uniform'],k=>{
  const {hit,paid,profit,five,prizes,net,fixedNet,cost,regular,fu}=stats[n][k]
  return {hit,paid,profit,five,first:prizes[0],second:prizes[1],net,fixedNet,cost,regular,fu}
 }))
 const markets=['salesLow','salesMid','salesHigh'].map(k=>{
  const {n,effect,positive,used,net}=results.markets[k]
  return {n,effect,positive,used,net}
 })
 const data={first,limit,comparison,markets,effect:results.overall.effect,net:results.overall.net,
  baseline:results.overall.uniform,extra:V.six/J.space}
 return "'use strict'\nconst DemandData="+JSON.stringify(data)+"\nif(typeof module!=='undefined')module.exports=DemandData\n"
}
// Reconstruct every stored entry from its own prefix. Only an upcoming issue may be added.
function update(db,time){
 const {first}=require('./demand-data.js'),r=db.release13
 const extra=db.demand??[]
 assert.ok(Array.isArray(extra)&&extra.length<limit)
 const entries=[first,...extra],model=init(),locks=r.locks
 const dates=new Map(db.frozen.locks.map(t=>[t.target,t.expected]))
 const history=db.draws.filter(t=>t.code>=start).sort((a,b)=>a.code.localeCompare(b.code))
 let pos=0,previous=null
 for(const draw of history){
  if(pos===limit)break
  const lock=locks.find(t=>t.target===draw.code)
  if(entries[pos]?.target===draw.code){
   const t=entries[pos++]
   assert.ok(Date.parse(t.time)<cutoff(draw.date))
   assert.deepEqual(t,model.make(lock,dates.get(t.target),t.time,previous))
   previous=t.hash
  }
  if(pos<limit)model.advance(draw,lock,locks.find(t=>t.source===draw.code),db.frozen.prices[draw.code])
 }
 if(pos<entries.length){
  assert.equal(pos+1,entries.length)
  const t=entries[pos]
  assert.equal(t.target,r.next)
  assert.deepEqual(t,model.make(locks.find(l=>l.target===t.target),dates.get(t.target),t.time,previous))
  return extra
 }
 const next=r.next,expected=dates.get(next)
 if(!next||!time||pos===limit||!(Date.parse(time)<cutoff(expected)))return extra
 assert.ok(!history.length||next>history.at(-1).code)
 const feeds=db.tracking.summary.feeds
 if(feeds.length!==2||!feeds.every(f=>f.ok&&f.through===r.through))return extra
 return extra.concat(model.make(locks.find(l=>l.target===next),expected,time,previous))
}
if(require.main===module){
 const db=require('../cloud.json')
 if(process.argv[2]==='--seal'){
  assert.equal(db.release13.next,start)
  assert.ok(db.draws.every(d=>d.code<start))
  const first=initial(db,new Date().toISOString())
  fs.writeFileSync(__dirname+'/demand-data.js',publish(first),{flag:'wx'})
 }else{
  const data=require('./demand-data.js')
  assert.equal(publish(data.first),D.read('demand-data.js'))
  assert.deepEqual(update(db,null),db.demand??[])
  console.log('V16.18 · 独立低需求票组、两档历史对照和回本门槛复核通过')
 }
}
module.exports={initial,publish,update}
