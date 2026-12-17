'use strict'
const assert=require('node:assert/strict'),P=require('./engine.js')(),run=require('./check.cjs'),db=require('../research/reference/cloud.json')
const first=require('./lock.json'),hash=require('../monitor.cjs').sha
const clone=()=>structuredClone(db)
async function test(){
 const a=await run(clone());assert.equal(a.goal.n,0);assert.equal(a.pending.target,'2026145')
 for(const same of [true,false]){
  const x=clone(),t=P.unpack(first.groups[0])[0],f=x.frozen.locks.at(-1),draw=t.slice()
  if(!same)draw[6]=draw[6]%16+1
  const d={code:f.target,date:f.expected,red:draw.slice(0,6),blue:draw[6]}
  x.draws.push(d);x.tracking.summary.through=f.target;x.tracking.summary.pending=null
  x.tracking.series.push(require('../monitor.cjs').matchRow(d,f))
  const v=await run(x);assert.equal(v.goal.n,1);assert.equal(v.totals.first,+same);assert.equal(v.totals.second,+!same)
  assert.deepEqual(v.entries[0].groups,first.groups)
 }
 for(const change of [
   x=>x.frozen.locks.pop(),
   x=>x.frozen.locks.push(x.frozen.locks.at(-1)),
   x=>x.frozen.locks.at(-1).hash='bad',
   x=>{const f=x.frozen.locks.at(-1);delete f.hash;f.time='2026-12-17T11:55:00Z';f.hash=hash(f)},
   x=>x.draws.at(-1).blue=7,
   x=>x.tracking.summary.pending='2026146'
 ]){const x=clone();change(x);await assert.rejects(run(x))}
 const block=h=>Array.from({length:60},(_,i)=>+(i<h))
 assert.ok(P.goal([...block(36),...block(36),...block(36)]).pass)
 assert.ok(!P.goal([...block(36),...block(36),...block(35)]).pass)
 assert.ok(!P.goal([...block(19),...block(44),...block(45)]).pass)
 assert.ok(!P.goal(Array(179).fill(1)).pass)
 const q=[1,2,3,4,5,6,7],pool=Array.from({length:24},()=>[q,q,q,q,q])
 const check=require('./neighbors.js')(pool,'2026145')
 assert.equal(check.old,1);assert.equal(check.count,162);assert.ok(check.contains([1,2,3,4,5,33]))
 console.log('PASS | lock, altered data, late/duplicate/missing rows, both top prizes, 60% gates, 33rd ball')
}
test().catch(e=>{console.error(e);process.exitCode=1})
const html=require('node:fs').readFileSync(__dirname+'/index.html','utf8')
const study=JSON.parse(require('node:fs').readFileSync(__dirname+'/study.js','utf8').split('=')[1])
const nodes={},dom={getElementById:id=>nodes[id]??={}},source=html.split('<script>')[1].split('</script>')[0]
const view=Function('document','location','fetch','V13','policy13','neighbor13','check13',source+';return {paint,refresh}')(dom,{protocol:'https:'},async()=>({ok:true,json:async()=>db}),study,require('./engine.js'),require('./neighbors.js'),require('./audit.js'))
for(const k of ['all','last','early','late']){
 view.paint(k);assert.ok(!/undefined|NaN|Infinity/.test(nodes.board.innerHTML))
 assert.ok(nodes.board.innerHTML.includes('一等奖'))
}
view.refresh().then(()=>{assert.ok(nodes.live.innerHTML.includes('2026145'));console.log('PASS | all dashboard tabs and pending lock')})
