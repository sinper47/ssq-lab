'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const S=require('./records.js'),fixture=require('./research/reference/cloud.json')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const locks=['study.js','c2.js'].map(f=>JSON.parse(read('lab/'+f).replace(/^[^=]*=/,'')).lock)
async function archive(){
 const db=structuredClone(fixture)
 db.release13=await require('./lab/release.cjs').refresh(db,new Map(),new Date('2026-12-17T01:00:00Z'))
 return db
}
test('front page shows exactly one locked portfolio and keeps previous F96 outcomes separate',async()=>{
 const db=await archive()
 const {checked,current,r}=await S.verify(db,...locks)
 assert.equal(r.formal.n,0)
 assert.equal(current.target,'2026145')
 assert.deepEqual(current.tickets,S.unpack(db.frozen.locks.at(-1).groups[0]))
 assert.deepEqual(S.parse(S.plain(current.tickets)),current.tickets)
 const old=checked.get('2026144')
 assert.ok(old.legacy)
 assert.deepEqual(old.tickets.map(t=>S.score(t,db.draws.at(-1)).level),[0,0,6,0,0])
})
test('fail closed for missing, late, conflicting and tampered data',async()=>{
 const db=await archive()
 for(const change of [
   t=>t.release13.locks.pop(),
   t=>t.release13.locks[0].time='2026-12-17T12:00:00Z',
   t=>t.release13.locks[0].groups.reverse(),
   t=>t.release13.active='V14-C2',
   t=>t.frozen.locks.at(-1).groups.reverse(),
   t=>t.release13.totals['V13-P1'].second++,
   t=>t.release13.status='暂停核验',
   t=>t.release13.next='2026146'
 ]){
  const x=structuredClone(db);change(x)
  await assert.rejects(S.verify(x,...locks))
 }
})
test('after settlement, the next official page can be empty while the previous result remains inspectable',async()=>{
 const db=await archive(),f=db.frozen.locks.at(-1),q=S.unpack(f.groups[0])[0]
 const d={...q,code:f.target,date:f.expected}
 db.draws.push(d);db.tracking.summary.through=d.code;db.tracking.summary.pending=null
 db.tracking.series.push(require('./monitor.cjs').matchRow(d,f))
 db.release13=await require('./lab/release.cjs').refresh(db,new Map(),new Date('2026-12-17T15:00:00Z'))
 const x=await S.verify(db,...locks)
 assert.equal(x.current,undefined);assert.equal(x.r.formal.first,1)
 assert.deepEqual(x.checked.get(d.code).tickets[0],q)
})
test('archive merge deduplicates the overlapping draw and rejects discrepancies',()=>{
 const rows=S.merge(require('./research/direction/早期样本.json'),require('./research/data/draws.json'),fixture.draws)
 assert.equal(rows.length,3541)
 assert.equal(rows[0].code,'2026144');assert.equal(rows.at(-1).code,'2003001')
 assert.throws(()=>S.merge(rows,[{...rows[0],blue:9}]))
})
test('manual and bulk checks use the same prize rules as the original model',()=>{
 const tickets=S.parse('01，02 03 04 05 06 + 07\n01020304050608')
 const draw=tickets[0]
 assert.equal(S.score(tickets[1],draw).level,2)
 for(const plus of [false,true])for(let count=0;count<=6;count++){
  const red=Array.from({length:6},(_,i)=>i<count?i+1:i+11)
  const t={red,blue:plus?7:8}
  assert.equal(S.score(t,draw).level,(plus?[6,6,6,5,4,3,1]:[0,0,0,0,5,4,2])[count])
 }
 for(const x of ['','01 02 03 04 05 05 06','33 31 32 34 22 23 01','01 02 03 04 05 06 17','01 02 03 04 05 06 07\nbad'])assert.throws(()=>S.parse(x))
})
