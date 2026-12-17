// Run with node --test study.test.cjs from this directory. No network or writes.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('sync.cjs','utf8'),html=fs.readFileSync('classic.html','utf8')
const data=JSON.parse(html.split('const seed=')[1].split('.map(([code,date')[0]).map(([code,date,...v])=>({code,date,red:v.slice(0,6),blue:v[6]}))
const build=()=>Function('require','module',src+'\nreturn {update,db,cycle,study,evaluateArm,spreadRate,evidence,isSpread}')(
 name=>name==='node:fs'?{readFileSync:()=>html,existsSync:()=>false}:require(name),{})
const api=build(),f=api.cycle(data)
const makeEntry=()=>({target:f.target,source:f.source,time:'2026-12-14T00:00:00Z',sets:f.sets,models:f.models,trial:{id:'S8.1',time:'2026-12-14T05:00:00Z',q:f.challenger}})
const sample={code:f.target,date:'2026-12-15',red:[1,2,3,4,5,6],blue:f.challenger[0].blue}
test('both engines use identical forecasting and validation rules',()=>{
 const common=src.slice(src.indexOf('const names=')).trim()
 assert(html.includes(common))
 assert.equal(f.history.length,2142)
 assert.deepEqual([0,5,6].map(i=>f.history.filter(x=>i===6?x.trialStats.hit:x.stats[i].hit).length),[717,736,697])
 assert(f.history.every(x=>api.isSpread(x.challenger)))
})
test('removing later draws never changes an earlier forecast',()=>{
 for(let n of [120,273,800,data.length-2]){
 const p=api.cycle(data.slice(0,n)),h=f.history[n-120]
 assert.deepEqual(p.challenger,h.challenger)
 assert.deepEqual(p.sets,h.sets)
 assert(Math.abs(p.votes.reduce((a,b)=>a+b)-1)<1e-10)
 }
})
test('preserve existing V7 entries, lock once, score only after publication',()=>{
 const {update,db,study}=build()
 const entry=makeEntry();delete entry.trial
 db.entries.push(entry)
 update([],new Date('2026-12-14T05:00Z'))
 const locked=JSON.stringify(db)
 assert.equal(study(db.entries,data).report.pending,f.target)
 assert.equal(study(db.entries,data).report.eligible,0)
 update([],new Date('2026-12-14T13:00Z'))
 assert.equal(JSON.stringify(db),locked)
 update([sample],new Date('2026-12-15T15:00Z'))
 const r=study(db.entries,data.concat(sample)).report
 assert.equal(r.eligible,1);assert.equal(r.feedback5.hits,1)
 assert.equal(r.pending,'2026145');assert.equal(r.signal,false)
 assert.equal(r.missing,0)
 assert.throws(()=>update([{...sample,blue:17}],new Date('2026-12-16')))
})
test('no retroactive forecasts, duplicates, wrong dates, corrupted combinations or missed issues',()=>{
 const e=makeEntry(),calc=(list,s=sample)=>api.study(list,data.concat(s)).report
 assert.equal(calc([]).missing,1)
 assert.equal(calc([e,e]).excluded,2)
 assert.equal(calc([e],{...sample,date:'2026-12-17'}).eligible,1)
 for(const change of [v=>v.excluded=true,v=>v.source='2026141',v=>v.trial.time='2026-12-15T11:55Z',v=>v.trial.time='invalid',v=>v.trial.q[0].red.fill(1),v=>v.trial.q[1].blue=v.trial.q[0].blue]){
 const q=structuredClone(e);change(q);assert.equal(calc([q]).eligible,0)
 }
 const {update,db}=build()
 update([],new Date('2026-12-15T12:01Z'));assert.equal(db.entries.length,0)
})
test('stable signal requires evidence plus size and three recent blocks',()=>{
 const v=api.evaluateArm
 assert(!v(Array(179).fill(1)).pass)
 assert(v(Array(180).fill(1)).pass)
 assert(!v(Array(120).fill(1).concat(Array(60).fill(0))).pass)
 const block=Array.from({length:60},(_,i)=>+(i<21))
 const weak=v([...block,...block,...block]);assert.deepEqual(weak.blocks,[21,21,21]);assert(!weak.pass)
 const p=api.spreadRate,e=api.evidence
 assert.equal(e(0,0),1)
 for(let n=0;n<50;n++)for(let k=0;k<=n;k++)assert(Math.abs((p*e(k+1,n+1)+(1-p)*e(k,n+1))/e(k,n)-1)<1e-10)
})
