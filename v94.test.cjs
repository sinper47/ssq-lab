'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test')
const S=require('./records.js'),M=require('./monitor.cjs'),db=require('./cloud.json')
const R=require('./lab/v94-red.js'),review=require('./lab/v94-audit.js'),lock=require('./lab/v94-lock.json')
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const ids=['study','c2'].map(f=>JSON.parse(read('lab/'+f+'.js').split('=')[1]).lock)
test('V9.4 replays all 28 panels from each prior prefix, including the fourth pending at release',()=>{
 const input=JSON.parse(read('classic.html').split('const seed=')[1].split('.map(([code,date')[0])
  .map(([code,date,...v])=>({code,date,red:v.slice(0,6),blue:v[6]}))
 for(const row of db.frozen.locks.slice(0,4)){
  assert.equal(input.at(-1).code,row.source)
  const p=M.predict(input)
  assert.equal(p.next.target,row.target)
  assert.equal(p.chosen,row.chosen)
  assert.deepEqual(p.groups,row.groups)
  assert.equal(S.finalize94(p),row.groups[0])
  const d=db.draws.find(t=>t.code===row.target)
  if(d)input.push(d)
 }
})
test('finalization detects wrong winner, changed blue, wrong tie-break and invalid main',()=>{
 const l=structuredClone(db.frozen.locks[0])
 assert.throws(()=>S.finalize94({...l,chosen:22}))
 const changed=structuredClone(l)
 changed.groups[0]=l.groups[0].slice(0,-2)+'15'
 assert.throws(()=>S.finalize94(changed))
 const bad=structuredClone(l)
 bad.groups[24]=bad.groups[2]
 assert.throws(()=>S.finalize94(bad))
 const panel=Array.from({length:5},(_,i)=>({red:[1,2,3,4,5,6],blue:i+1}))
 const raw=M.pack(panel),groups=Array(28).fill(raw)
 // Five identical red sets: only red 6 remains shared; 7..26 fill in order.
 const expected=panel.map((t,i)=>({blue:t.blue,red:i===4?t.red:[6,...Array.from({length:5},(_,j)=>7+5*i+j)]}))
 groups[0]=M.pack(expected)
 assert.equal(S.finalize94({groups,chosen:0}),groups[0])
 groups[0]=raw
 assert.throws(()=>S.finalize94({groups,chosen:0}))
})
test('original three results and independent D50 rewards cannot be counted twice',async()=>{
 const state=await S.verify(db,...ids)
 const r=review(db,state,S,R,lock)
 assert.deepEqual(r.settled.slice(0,3).map(x=>[x.code,x.legacy,x.wins.amount,x.peak,x.blue]),[
  ['2026144',true,5,2,1],['2026145',false,10,4,0],['2026146',false,0,2,0]])
 assert.ok(r.pairs.every(x=>x.code>=lock.start))
 const d=db.draws.find(t=>t.code==='2026146'),q=S.parse(require('./lab/width-lock.json').groups.join('\n'))
 assert.deepEqual(q.flatMap((t,i)=>S.score(t,d).level?[[i+1,t.blue,S.score(t,d).level]]:[]),[[8,14,6],[24,14,6],[40,14,6]])
 const x=structuredClone(db)
 x.tracking.series[0].scores[0][2]++
 assert.throws(()=>review(x,state,S,R,lock))
 assert.throws(()=>review(db,state,S,R,{...lock,time:lock.expected+'T19:55:00+08:00'}))
})
test('R30 keeps five blues, original union and minimum number of replacements',()=>{
 for(const l of db.frozen.locks){
  const a=S.unpack(l.groups[0]),b=R.spread(a),raw=new Set(a.flatMap(t=>t.red)),out=new Set(b.flatMap(t=>t.red))
  assert.equal(out.size,30);assert.ok([...raw].every(x=>out.has(x)))
  assert.deepEqual(b.map(t=>t.blue),a.map(t=>t.blue))
  assert.equal(b.flatMap((t,i)=>t.red.filter(r=>!a[i].red.includes(r))).length,30-raw.size)
  assert.deepEqual(R.spread(b),b)
 }
})
test('first prospective comparison starts exactly at the lock and keeps unknown jackpots pending',async()=>{
 const state=await S.verify(db,...ids)
 const x=structuredClone(db)
 const base=x.frozen.locks.find(t=>t.target===lock.start)
 const a=S.unpack(base.groups[0]),b=S.unpack(lock.tickets)
 const different=b.find(t=>!a.some(u=>u.red.join()===t.red.join()))
 const draw={code:lock.start,date:lock.expected,...different}
 // Synthetic outcome applied only to a private copy of the first four periods.
 x.frozen.locks=x.frozen.locks.filter(t=>t.target<=lock.start)
 x.draws=x.draws.filter(t=>t.code<lock.start).concat(draw)
 x.tracking.series=x.tracking.series.filter(t=>t.code<lock.start).concat(M.matchRow(draw,base))
 delete x.frozen.prices[lock.start]
 const {pairs}=review(x,state,S,R,lock)
 assert.deepEqual(pairs.map(t=>t.code),[lock.start])
 assert.deepEqual(pairs[0].base,{...S.award({tickets:a},draw),five:a.some(t=>S.score(t,draw).red>=5)})
 assert.equal(pairs[0].alt.five,true)
 assert.equal(pairs[0].alt.top,1)
 assert.equal(pairs[0].alt.pending,1)
 assert.equal(pairs[0].alt.net,null)
})
