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
test('draw outcome marks every prize independently and distinguishes an empty archive',()=>{
 const d={red:[1,2,3,4,5,6],blue:7}
 const q=S.parse('01020304050607\n01020304050608\n01020304050608\n01020304050707\n01020304252608')
 const award=S.award({tickets:q},d)
 assert.deepEqual(award.labels,['一等奖','二等奖 ×2','三等奖','五等奖'])
 assert.deepEqual(award.levels,[1,2,2,3,5])
 assert.equal(award.total,5)
 assert.ok(S.matches(award,'1')&&S.matches(award,'2')&&S.matches(award,'win')&&!S.matches(award,'6'))
 const miss=S.award({tickets:S.parse('11121314151602')},d)
 assert.ok(S.matches(miss,'miss')&&!S.matches(miss,'none')&&!S.matches(null,'miss'))
 assert.equal(S.award(undefined,d),null)
 assert.equal(S.index(0,0),null)
 assert.equal(S.index(5836380,17721088),100)
})
test('simulated baseline is distinct, checksum protected and accounts for exactly 923 hits',async()=>{
 const data=read('lab/portfolio.json'),lock=require('./lab/focus-lock.json')
 await assert.rejects(S.portfolios(data+' ',lock.archive))
 const portfolios=await S.portfolios(data,lock.archive)
 const rows=S.merge(require('./research/data/draws.json'),require('./research/direction/早期样本.json'))
 const wins=rows.map(d=>S.award(portfolios.get(d.code),d)).filter(Boolean)
 assert.equal(wins.length,2724)
 assert.equal(wins.filter(a=>a.won).length,923)
 assert.equal(wins.filter(a=>S.matches(a,'miss')).length,1801)
 assert.equal(wins.filter(a=>S.matches(a,'3')).length,1)
 assert.deepEqual(wins.reduce((total,a)=>a.counts.map((x,i)=>total[i]+x),Array(7).fill(0)).slice(1),[0,0,1,4,135,808])
})
test('additional preregistered candidates cannot rewrite an existing lock or be backfilled',async()=>{
 const db=await archive(),A=require('./lab/release.cjs'),init=require('./lab/focus-lock.json')
 const ext=db.release13.extras[0]
 assert.deepEqual(ext.groups,[init.blueOnly,init.group])
 assert.equal(ext.parent,db.release13.locks[0].hash)
 const x=structuredClone(db)
 delete x.release13.extras;delete x.release13.totals.B1;delete x.release13.totals.S1
 const later=await A.refresh(x,new Map(),new Date('2026-12-17T04:00Z'))
 assert.deepEqual(later.locks,x.release13.locks)
 assert.equal(later.extras[0].time,'2026-12-17T04:00:00.000Z')
 const late=await A.refresh(x,new Map(),new Date('2026-12-17T12:00Z'))
 assert.equal(late.extras,undefined)
 for(const f of [d=>d.release13.extras[0].groups.reverse(),d=>d.release13.extras.pop(),d=>d.release13.extras[0].parent='invalid']){
  const bad=structuredClone(db);f(bad)
  await assert.rejects(S.verify(bad,...locks))
  await assert.rejects(A.refresh(bad,new Map()))
 }
 const groups=Object.keys(db.release13.totals)
 const all=Object.fromEntries(groups.map(k=>[k,Array.from({length:180},(_,i)=>({hit:+(k==='B1'||i%3===0),first:0,second:0}))]))
 assert.equal(A.select(all,'V9.4',1).to,'B1')
 all['V9.4'][0].first=1
 assert.equal(A.select(all,'V9.4',1).to,'V9.4')
})
test('direct visits and unrelated frames never notify, authorized frame receives only route changes',async()=>{
 const part=read('workspace.js').split('let notifyPage=')[1].split('function navigate()')[0]
 const origin='https://private.example'
 const digest=require('node:crypto').createHash('sha256').update(origin).digest('hex')
 const run=Function('window','crypto','let route="pick",notifyPage='+part.replace(/[a-f0-9]{64}/,digest)+';return r=>{route=r;notifyPage()}')
 let message
 const calls=[],win={isSecureContext:true,addEventListener:(type,f)=>{assert.equal(type,'message');message=f}}
 win.parent=win
 run(win,crypto)('history')
 assert.equal(message,undefined)
 win.parent={postMessage:(...args)=>calls.push(args)}
 const change=run(win,crypto)
 const request={source:win.parent,data:'ssq-private:start',origin}
 await message({...request,source:{}})
 await message({...request,origin:'https://other.example'})
 await message({...request,data:'something else'})
 change('check')
 assert.deepEqual(calls,[])
 await message(request)
 change('check');change('history');change('history')
 assert.deepEqual(calls,['check','history'].map(page=>[{type:'ssq-private:view',page},origin]))
})
test('gross, unit stake, prizes and partial totals survive repeated tickets and missing floating payouts',async()=>{
 const text=read('lab/prices.json')
 const history=await S.prices(text)
 await assert.rejects(S.prices(text+' '))
 assert.equal(history.size,3542)
 assert.deepEqual(history.get('2026145'),{p1m:1111111,p2m:47911})
 assert.equal(history.get('2003001').p1m,null)
 assert.deepEqual(S.settlement([0,1,2,3,4,5,6,6],history.get('2026144')),{
  payments:[0,10000000,452034,3000,200,10,5,5],stake:16,known:10455254,pending:0,amount:10455254,net:10455238
 })
 for(const p of [undefined,{p1m:0},{p1m:'900'},{p1m:-1},{p1m:2.5}]){
  const missing=S.settlement([1,5,0],p)
  assert.equal(missing.pending,1)
  assert.deepEqual(S.balance([missing,S.settlement([6])]),{pending:1,known:15,stake:8,amount:null,net:null})
 }
 const gross=S.settlement([5,0,0,0,0])
 assert.equal(gross.stake,10);assert.equal(gross.net,0)
 assert.equal(S.settlement([0,0,0,0,0]).net,-10)
})
test('late challenger has its own clock, verifies existing five tickets and cannot score retrospectively',async()=>{
 const db=structuredClone(require('./cloud.json')),A=require('./lab/release.cjs'),when=new Date('2026-12-18T02:00:00Z')
 // Recreate the original starting data even after later syncs.
 db.draws=db.draws.filter(d=>d.code<='2026145')
 db.frozen.locks=db.frozen.locks.slice(0,3)
 db.tracking.series=db.tracking.series.filter(d=>d.code<='2026145')
 Object.assign(db.tracking.summary,{through:'2026145',pending:'2026146'})
 const before=db.release13.locks.slice(0,2),others=db.release13.extras.slice(0,2)
 db.release13={locks:before,extras:others}
 const r=await A.refresh(db,new Map(),when)
 assert.deepEqual(r.locks,before);assert.deepEqual(r.extras,others)
 assert.equal(r.totals.R1.n,0);assert.equal(r.formal.n,1)
 assert.equal(r.upgrades[0].group,require('./lab/upgrade-lock.json').group)
 const expire=await A.refresh(db,new Map(),new Date('2026-12-20T12:00Z'))
 assert.equal(expire.upgrades,undefined)
 db.release13=r
 const state=await S.verify(db,...locks)
 assert.equal(state.current.hash,before[1].hash)
 assert.deepEqual(state.current.tickets,S.unpack(before[1].groups[0]))
 assert.equal(state.checked.get('2026145').sets.length,7)
 for(const mutate of [x=>x.upgrades.pop(),x=>x.upgrades[0].time='2026-12-21T02:00Z',x=>x.upgrades[0].group=before[1].groups[0]]){
  const bad=structuredClone(db)
  mutate(bad.release13)
  await assert.rejects(S.verify(bad,...locks))
  await assert.rejects(A.refresh(bad,new Map(),when))
 }
 const lock=db.frozen.locks.at(-1),ticket=S.unpack(r.upgrades[0].group)[4]
 for(const blue of [ticket.blue,ticket.blue%16+1]){
  const x=structuredClone(db),draw={code:lock.target,date:lock.expected,red:ticket.red,blue}
  x.draws.push(draw);x.tracking.summary.through=draw.code;x.tracking.summary.pending=null
  x.tracking.series.push(require('./monitor.cjs').matchRow(draw,lock))
  x.release13=await A.refresh(x,new Map(),new Date('2026-12-20T15:00Z'))
  const v=await S.verify(x,...locks)
  assert.equal(v.r.totals.R1.n,1);assert.equal(v.r.formal.n,2)
  assert.equal(v.r.totals.R1.first,+(blue===ticket.blue))
  assert.equal(v.r.totals.R1.second,+(blue!==ticket.blue))
  assert.equal(v.checked.get(draw.code).sets.length,8)
 }
 const series=Object.fromEntries(state.roster.map(k=>[k,Array.from({length:180},(_,i)=>({hit:+(k==='R1'||i%3===0),first:0,second:0}))]))
 assert.equal(A.select(series,'V9.4',2).to,'R1')
 series.B1[1].second=1
 assert.equal(A.select(series,'V9.4',2).to,'V9.4')
})
