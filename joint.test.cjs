'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const S=require('./records.js'),A=require('./lab/release.cjs'),M=require('./lab/joint-model.cjs')
const read=f=>fs.readFileSync(__dirname+'/lab/'+f,'utf8')
const ids=['study.js','c2.js'].map(f=>JSON.parse(read(f).split('=')[1]).lock)
const stamp=new Date('2026-12-18T02:20:00Z')
function starting(){
 const d=structuredClone(require('./cloud.json'))
 d.draws=d.draws.slice(0,2)
 d.frozen.locks=d.frozen.locks.slice(0,3)
 d.tracking.series=d.tracking.series.filter(s=>s.code<='2026145')
 Object.assign(d.tracking.summary,{through:'2026145',pending:'2026146'})
 const {locks,extras,upgrades}=d.release13
 d.release13={locks:locks.slice(0,2),extras:extras.slice(0,2),upgrades:upgrades.slice(0,1)}
 return d
}
test('all six-red ranks bijective, both projections uniform, transition kernel normalized',()=>{
 const seen=new Uint8Array(1107568),counts=[Array(16).fill(0),Array(16).fill(0)]
 for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
 for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
  const i=M.rank([a,b,c,d,e,f])
  assert.equal(seen[i],0);seen[i]=1
  M.bins(i).forEach((v,k)=>counts[k][v]++)
 }
 assert.ok(counts.flat().every(n=>n===69223))
 const x=M.forecast()
 for(let i=0;i<100;i++)x.observe([1,3,5,7,9,11,i%16+1])
 const v=x.predict(),sum=xs=>xs.reduce((s,n)=>s+n,0)
 assert.ok(Math.abs(sum(v.blue)-16)<1e-10)
 for(const n of [0,1,15,130001,1107567])assert.ok(Math.abs(sum(v.blue.map((_,i)=>v.joint(n,i)))/16-v.red(n))<1e-10)
})
test('additional freeze preserves previous bets, blocks late additions, rejects corruption',async()=>{
 const d=starting(),before=structuredClone(d.release13)
 assert.equal((await A.refresh(d,new Map(),new Date('2026-12-20T11:55Z'))).joint,undefined)
 const r=d.release13=await A.refresh(d,new Map(),stamp)
 for(const k of ['locks','extras','upgrades'])assert.deepEqual(r[k],before[k])
 assert.equal(r.joint[0].group,require('./lab/joint-lock.json').group)
 assert.equal(r.totals.J3.n,0)
 const beforeDraw=S.paired(d,await S.verify(d,...ids))
 assert.deepEqual([beforeDraw.start,beforeDraw.through,beforeDraw.n],['2026146',null,0])
 assert.deepEqual((await S.verify(d,...ids)).current.tickets,S.unpack(before.locks[1].groups[0]))
 assert.deepEqual(await A.refresh(d,new Map(),new Date(+stamp+86400000)),r)
 for(const change of [x=>x.joint.pop(),x=>x.joint[0].parent='missing',x=>x.joint[0].time='2026-12-20T12:00Z',x=>x.joint[0].group=x.locks[1].groups[0]]){
  const draft=structuredClone(d);change(draft.release13)
  await assert.rejects(A.refresh(draft,new Map(),stamp))
  await assert.rejects(S.verify(draft,...ids))
 }
})
test('hypothetical next issue settles real six-red classes only in their own track',async()=>{
 const db=starting()
 db.release13=await A.refresh(db,new Map(),stamp)
 const lock=db.frozen.locks.at(-1),t=S.unpack(db.release13.joint[0].group)[0]
 for(const blue of [t.blue,t.blue%16+1]){
  const d=structuredClone(db),draw={code:lock.target,date:lock.expected,red:t.red,blue}
  delete d.frozen.prices[draw.code] // This synthetic draw tests a missing prize, even after real settlement.
  d.draws.push(draw);Object.assign(d.tracking.summary,{through:draw.code,pending:null})
  d.tracking.series.push(require('./monitor.cjs').matchRow(draw,lock))
  d.release13=await A.refresh(d,new Map(),new Date('2026-12-20T15:00Z'))
  const out=await S.verify(d,...ids)
  assert.equal(out.r.totals.J3.n,1);assert.equal(out.r.formal.n,2)
  assert.equal(out.r.totals.J3.first,+(blue===t.blue))
  assert.equal(out.r.totals.J3.second,+(blue!==t.blue))
  assert.equal(out.r.formal.first+out.r.formal.second,0)
  assert.equal(out.checked.get(draw.code).sets.length,9)
  const pair=S.paired(d,out),j=pair.sides[0]
  assert.deepEqual([pair.n,pair.through,j.first,j.second,j.five],[1,draw.code,+(blue===t.blue),+(blue!==t.blue),1])
  assert.equal(pair.both+pair.onlyJ3+pair.onlyR1+pair.neither,1)
  assert.equal(pair.onlyJ3+pair.both,1)
  assert.deepEqual([j.pending,j.amount,j.covered],[1,null,null])
  d.frozen.prices={...d.frozen.prices,[draw.code]:{p1m:5000000,p2m:200000}}
  const paid=S.paired(d,out).sides[0]
  assert.deepEqual([paid.pending,paid.covered],[0,1])
  assert.ok(paid.amount>=(blue===t.blue?5000000:200000))
  delete d.release13.joint
  d.release13.totals.J3.n=0
  await assert.rejects(A.refresh(d,new Map(),new Date()))
 }
})
test('J3 must beat the original gates plus B1, R1, gross and five-red safeguards',()=>{
 const names=S.models.concat(S.extras,'R1','J3')
 const series=Object.fromEntries(names.map(k=>[k,Array.from({length:180},(_,i)=>({hit:+(k==='J3'||i%3===0),r5:0,gross:5,first:0,second:0}))]))
 assert.equal(A.select(series,'V9.4',2).to,'J3')
 for(const f of [t=>t.R1[0].second++,t=>t.B1[0].first++,t=>t.R1[0].r5++,t=>t.J3[0].gross--,t=>t.J3[0].gross=null,t=>t.R1[0].gross=null]){
  const x=structuredClone(series);f(x)
  assert.equal(A.select(x,'V9.4',2).to,'V9.4')
 }
})
test('2026147 can be locked and verified again without appending R1/J3 to signed B1/S1',async()=>{
 const db=structuredClone(require('./cloud.json'))
 const r=db.release13
 db.draws=db.draws.filter(t=>t.code<='2026146')
 db.frozen.locks=db.frozen.locks.filter(t=>t.target<='2026147')
 db.tracking.series=db.tracking.series.filter(t=>t.code<='2026146')
 Object.assign(db.tracking.summary,{through:'2026146',pending:'2026147'})
 const {time,market,target}=r.locks[2]
 assert.equal(target,'2026147')
 const expected=r.extras[2]
 assert.equal(expected.hash,'d0966a64a9ddf1a57d7ace9390a5b6cd34b5c00aea0c2850d8fa35e16f3b4967')
 const [sales,pool,p1c,p2c]=market
 const {code,red,blue,date}=db.draws.at(-1)
 db.release13={locks:r.locks.slice(0,2),extras:r.extras.slice(0,2),upgrades:r.upgrades.slice(0,1),joint:r.joint.slice(0,1)}
 db.release13=await A.refresh(db,new Map([[code,{date,reds:red,blues:[blue],sales,pool,p1c,p2c}]]),new Date(time))
 assert.equal(db.release13.extras[2].groups.length,2)
 assert.deepEqual(db.release13.extras[2],expected)
 const s=await S.verify(db,...ids)
 assert.equal(s.current.target,target)
 assert.equal(S.paired(db,s).n,1)
 assert.deepEqual(await A.refresh(db,new Map(),new Date(time)),db.release13)
})
