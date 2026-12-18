'use strict'
// Fixed, pre-outcome forecasts. No repository code is changed by the selector.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const P=require('../v13/engine.js')(),cases=require('./cases.js')(),snapshot=require('./states.json'),events=require('../research/v11/events.json')
const initial=require('./lock.json'),audit=require('../v13/check.cjs')
const digest=obj=>crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex')
const sourceHash=name=>crypto.createHash('sha256').update(fs.readFileSync(__dirname+'/'+name)).digest('hex')
const {transfer}=require('./transfer.js'),second=require('./transfer-lock.json')
const registry=['V9.4','V9.5','V13-P1','V14-C1','V14-C2']
const trial=require('./focus-track.cjs'),full=registry.concat(trial.names)
const rule=require('./upgrade-lock.json'),upgrade=require('./upgrade.cjs')
const upgraded=full.concat('R1'),eligible=upgraded.concat('J3')
const J=require('./joint-track.cjs'),S=require('../records.js')
const versions=Object.fromEntries(eligible.slice(1).map((v,i)=>[v,i+1]))
const stamp=(date,hm)=>Date.parse(date+'T'+hm+':00+08:00')
function summarize(a){
 const sum=k=>a.reduce((s,t)=>s+t[k],0)
 return {n:a.length,hit:sum('hit'),first:sum('first'),second:sum('second'),blocks:[0,1,2].map(j=>a.slice(60*j,60*(j+1)).reduce((s,t)=>s+t.hit,0))}
}
function compare(x,y,threshold){
 assert.equal(x.length,180);assert.equal(y.length,180)
 const a=summarize(x),b=summarize(y)
 const plus=x.filter((q,i)=>q.hit&&!y[i].hit).length,minus=x.filter((q,i)=>!q.hit&&y[i].hit).length
 // Each non-tie is a sign bet. No independence assumption conditional on the total number of non-ties.
 const e=[.55,.6,.7,.8].reduce((s,v)=>s+(2*v)**plus*(2-2*v)**minus,0)/4
 return {plus,minus,e,threshold,pass:a.hit>b.hit&&a.blocks.every((t,j)=>t>b.blocks[j])&&a.first>=b.first&&a.second>=b.second&&e>=threshold}
}
function select(series,active,round){
 const roster=eligible.filter(k=>Object.hasOwn(series,k))
 assert.ok(registry.every(k=>roster.includes(k))&&roster.includes(active))
 const stats=Object.fromEntries(roster.map(k=>[k,summarize(series[k])]))
 const tests=[],winners=[]
 for(const name of roster){
  if(name===active||name==='V9.4')continue
  const i=versions[name],threshold=20*i*(i+1)*round*(round+1)
  const refs=Array.from(new Set([active,'V9.5',...(name==='R1'?['B1']:name==='J3'?['B1','R1']:[])])).filter(v=>v!==name)
  const checks=refs.map(ref=>{
   if(!series[ref])return {ref,pass:false}
   const result=compare(series[name],series[ref],threshold)
   if(name!=='J3')return {ref,...result}
   const quality=J.quality(series[name],series[ref])
   return {ref,...result,quality,pass:result.pass&&quality.pass}
  })
  if(checks.length&&checks.every(t=>t.pass))winners.push(name)
  tests.push({name,checks})
 }
 winners.sort((a,b)=>stats[b].hit-stats[a].hit||stats[b].first-stats[a].first||stats[b].second-stats[a].second||versions[a]-versions[b])
 return {round,from:active,to:winners[0]||active,stats,tests}
}
function market(meta,d){
 const a=meta.get(d.code)
 if(!a)return null
 assert.equal(d.date,a.date);assert.deepEqual(d.red,a.reds);assert.equal(d.blue,a.blues[0])
 const fields=[a.sales,a.pool,a.p1c,a.p2c]
 if(!fields.every(n=>Number.isSafeInteger(n)&&n>=0)||!fields[0])return null
 return fields
}
async function refresh(db,meta,now=new Date()){
 const t=await audit(db)
 assert.equal(initial.model,sourceHash('cases.js'));assert.equal(initial.plan,sourceHash('plan.json'));assert.equal(initial.data,sourceHash('states.json'))
 assert.equal(second.model,sourceHash('transfer.js'));assert.equal(second.plan,sourceHash('transfer.json'))
 assert.equal(second.source,initial.source);assert.equal(second.target,initial.target)
 const records=cases.prepare(events,snapshot),draws=db.draws.slice(db.draws.findIndex(d=>d.code===initial.source))
 const locks=db.release13?.locks?.slice()||[],frozen=new Map(db.frozen.locks.map(r=>[r.target,r]))
 const extras=db.release13?.extras?.slice()||[]
 if(db.release13?.totals?.B1)assert.equal(extras.length,locks.length,'缺少候选留档')
 const start=frozen.get(initial.target)
 const enabled=extras.length>0||(!t.entries.length&&start&&+now<stamp(start.expected,'19:55'))
 const tracker=enabled?trial.prepare():null,roster=enabled?full:registry
 const upgrades=db.release13?.upgrades?.slice()||[]
 const startR1=enabled&&locks[1]?.hash===rule.parent&&extras[1]?.target===rule.target&&
   (upgrades.length>0||(t.entries.length===1&&t.pending?.target===rule.target&&+now<stamp(frozen.get(rule.target).expected,'19:55')))
 const joint=J.prepare(events,db.release13,upgrades,frozen.get(rule.target)?.expected,now,t.entries.length)
 if(joint)assert.ok(startR1)
 const tracks=joint?eligible:startR1?upgraded:roster
 const previous=locks.length,chain=[],releases=[],all=Object.fromEntries(tracks.map(k=>[k,[]]))
 if(db.release13?.totals?.R1||upgrades.length)assert.ok(startR1&&upgrades.length===previous-1,'R1 留档不完整')
 if(startR1){
  assert.equal(rule.model,sourceHash('upgrade.cjs'));assert.equal(rule.plan,sourceHash('upgrade-plan.json'))
 }
 const pending=t.pending,results=t.entries.slice()
 if(pending)results.push(pending)
 let state=snapshot.last,active='V9.4',status='等待上游留档',next=null
 assert.ok(locks.length<=results.length&&extras.length<=locks.length)
 for(const [j,row] of results.entries()){
  const {target}=row,f=frozen.get(target),source=draws[j],isPending=j===t.entries.length
  assert.equal(source.code,f.source)
  let a=locks[j],fields=j===0?snapshot.last:a?.market||market(meta,source)
  if(!a){
   if(!isPending)throw Error('缺少开奖前锁定 '+target)
   if(!fields){status='等待上期市场资料';break}
   if(+now>=stamp(f.expected,'19:55')){status='超过锁定期限';break}
  }
  if(j){
   // Recorded market observations stay fixed even when the upstream site later omits the data.
   const observed=market(meta,source)
   if(observed)assert.deepEqual(fields,observed)
   const context=records.at(-1).context.slice(-8)+cases.word(fields,state)
   records.push({code:source.code,draw:source.red.concat(source.blue),context})
  }
  state=fields
  const c1=P.pack(cases.card(records,records.length).tickets)
  const c2=P.pack(transfer(records,records.length).tickets)
  if(!j){assert.equal(c1,initial.groups);assert.equal(c2,second.groups)}
  const groups=[f.groups[0],f.groups[1],row.groups[0],c1,c2]
  for(const g of groups){
   const q=P.unpack(g)
   assert.equal(new Set(q.map(t=>t[6])).size,5)
   assert.equal(new Set(q.map(t=>t.slice(0,6).sort((a,b)=>a-b).join('-'))).size,5)
  }
  const body={target,source:f.source,time:a?.time||now.toISOString(),version:active,originalHash:f.hash,market:fields,groups,previous:locks[j-1]?.hash||null}
  assert.ok(Date.parse(body.time)>=Date.parse(f.time)&&Date.parse(body.time)<stamp(f.expected,'19:55'))
  if(a)assert.deepEqual(a,{...body,hash:digest(body)})
  else {a={...body,hash:digest(body)};locks.push(a)}
  const more=enabled?trial.attach(tracker,extras,j,a,f.expected,isPending,draws[j+1],now):[]
  if(startR1&&j>0){
   const existing=upgrades[j-1],pred=upgrade.predict(groups.concat(more).map(P.unpack))
   assert.ok(P.isSpread(pred)&&pred.every(P.valid))
   const group=P.pack(pred)
   if(j===1){
    assert.equal(target,rule.target);assert.equal(a.hash,rule.parent);assert.equal(group,rule.group)
   }
   assert.ok(existing||isPending,'不能事后补录 R1')
   const extra=extras[j]
   const proof={target,time:existing?.time||now.toISOString(),parent:extra.hash,previous:upgrades[j-2]?.hash||null,group}
   const when=Date.parse(proof.time)
   assert.ok(when>=Date.parse(extra.time)&&when<stamp(f.expected,'19:55'))
   if(!isPending)assert.ok(when<stamp(draws[j+1].date,'19:55'))
   const signed={...proof,hash:digest(proof)}
   if(existing)assert.deepEqual(signed,existing)
   else upgrades.push(signed)
   more.push(group)
   if(joint)more.push(joint.attach(j-1,signed,source,more[0],f.expected,draws[j+1],isPending))
  }
  if(isPending){status='已锁定';next=target;break}
  assert.ok(Date.parse(body.time)<stamp(draws[j+1].date,'19:55'))
  const scores=groups.concat(more).map(s=>{
   const result=P.score(P.unpack(s),row.draw)
   if(joint){
    const d=draws[j+1]
    result.gross=S.award({tickets:S.unpack(s)},d,db.frozen.prices?.[d.code]).amount
   }
   return result
  })
  scores.forEach((v,i)=>all[tracks[i]].push(v))
  chain.push(scores[tracks.indexOf(active)])
  if((j+1)%180===0){
   const series=Object.fromEntries(tracks.filter(k=>all[k].length>=180).map(k=>[k,all[k].slice(-180)]))
   const decision=select(series,active,(j+1)/180)
   releases.push({...decision,end:target});active=decision.to
  }
 }
 assert.ok(locks.length>=previous)
 const totals=Object.fromEntries(tracks.map(v=>[v,summarize(all[v])]))
 return {protocol:'SSQ-A1',registry,active,status,through:t.through,next,locks,...(enabled?{extras}:{}),...(startR1?{upgrades}:{}),...(joint?{joint:joint.history}:{}),releases,totals,formal:summarize(chain),stage:P.goal(chain.map(v=>v.hit)),allHit:chain.length>0&&chain.every(v=>v.hit===1)}
}
async function safe(db,meta,now){
 try{return await refresh(db,meta,now)}catch(e){
  console.warn('V13/V14 试验停止自动升级，保留原有记录',String(e.message).slice(0,120))
  return {...(db.release13||{}),status:'暂停核验',next:null}
 }
}
module.exports={select,compare,refresh,safe}
