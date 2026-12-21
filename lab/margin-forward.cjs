'use strict'
// Read-only forward evaluation of a distribution. This never constructs a ticket.
const assert=require('node:assert/strict'),fs=require('node:fs')
const db=require('../cloud.json'),P=require('./margin-policy.cjs'),J=require('./joint-model.cjs')
const D=require('./fusion-data.cjs'),A=require('./margin-study.cjs')
const first='2026147',limit=180
const files=['joint-model.cjs','margin-policy.cjs','margin-forward.cjs','margin-plan.md','margin-study.cjs']
function snapshot(time){
 const row=db.release13.locks.find(t=>t.target===first)
 const day=db.frozen.locks.find(t=>t.target===first).expected
 assert.ok(row.source==='2026146'&&Date.parse(time)>=Date.parse(row.time)&&Date.parse(time)<Date.parse(day+'T19:55:00+08:00'))
 const history=A.rows()
 assert.equal(history.at(-1)[0],row.source)
 return {first,limit,time,parent:row.hash,source:row.source,stake:0,
  inputs:D.digest(JSON.stringify(history.map(v=>v.slice(0,7)))),
  files:Object.fromEntries(files.map(f=>[f,D.digest(D.read(f))]))}
}
function inspect(data,history){
 const crowd=J.crowd(),values=[],observations=[]
 let source='2026146',blocked=null
 assert.equal(history.at(-1)[0],source)
 for(const r of history)crowd.observe(r)
 for(const row of history.slice(-180))values.push(P.prices(row))
 const draws=data.draws.filter(t=>t.code>=first).sort((a,b)=>a.code.localeCompare(b.code)).slice(0,limit)
 const verified=data.release13.locks
 for(const d of draws){
  const prior=verified.find(t=>t.target===d.code),next=verified.find(t=>t.source===d.code)
  const price=data.frozen.prices[d.code]
  if(!prior||prior.source!==source||!next?.market||!price||!price.p2m||!next.market[3]||next.market[2]&&!price.p1m){
   blocked=d.code
   break
  }
  const [sales,,c1,c2]=next.market
  const row=[d.code,d.red.slice().sort((a,b)=>a-b).concat(d.blue),sales,c1,c2,price.p1m,price.p2m]
  const rank=P.position(row[1].slice(0,6),crowd)+1,g=P.prices(row)
  const avg=P.mean(values.slice(-180).map(t=>t.first+t.second))
  const w=rank<=4?4:0,cash=g.first+g.second
  observations.push({code:d.code,rank,low:rank<=4,firstUnits:c1,secondUnits:c2,secondPrice:price.p2m,
   gain:(w-1)*(cash-avg),rawGain:(w-1)*cash})
  crowd.observe(row);values.push(g);source=d.code
 }
 const n=observations.length,avg=(a,k)=>a.length?P.mean(a.map(t=>t[k])):null
 const thirds=[0,60,120].filter(i=>i+60<=n).map(i=>avg(observations.slice(i,i+60),'gain'))
 const gain=avg(observations,'gain'),rawGain=avg(observations,'rawGain')
 return {first,limit,n,stake:0,blocked,pending:n<limit&&!blocked?(data.release13.next??null):null,
  hits:observations.filter(t=>t.low).length,gain,rawGain,thirds,
  relative:n===limit?gain>0&&rawGain>0&&thirds.filter(v=>v>0).length>=2:null,observations}
}
async function main(){
 const file=__dirname+'/margin-forward.json'
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--seal')
 await require('../verify.cjs').audit(db)
 if(args.length){
  assert.equal(db.release13.next,first)
  assert.ok(db.draws.every(d=>d.code<first))
  fs.writeFileSync(file,JSON.stringify(snapshot(new Date().toISOString()),null,2)+'\n',{flag:'wx'})
 }
 const seal=JSON.parse(fs.readFileSync(file,'utf8'))
 assert.deepEqual(snapshot(seal.time),seal)
 console.log(JSON.stringify(inspect(db,A.rows()),null,2))
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={inspect,snapshot}
