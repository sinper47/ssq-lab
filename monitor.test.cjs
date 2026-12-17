'use strict'
// node --test study.test.cjs monitor.test.cjs. Offline fixtures never write to the archive.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const {follow,predict,unpack,labels,summarize,sha}=require('./monitor.cjs')
const html=fs.readFileSync('classic.html','utf8')
const rows=JSON.parse(html.split('const seed=')[1].split('.map(([code,date')[0]).map(([code,date,...v])=>({code,date,red:v.slice(0,6),blue:v[6]}))
const p=predict(rows),start=new Date('2026-12-15T03:02Z'),end=new Date('2026-12-15T14:23Z')
const pre=db=>follow(db,rows,start,{},()=>p)
const t=unpack(p.groups[0])[0],draw={...t,code:'2026144',date:'2026-12-15'},post=rows.concat(draw)
const forecast=()=>({...p,next:{source:'2026144',target:'2026145',expected:'2026-12-17'}})
test('only one prospective lock even after multiple runs',()=>{
 const db={},r=pre(db),copy=JSON.stringify(db)
 assert.equal(p.groups.length,28);assert.equal(p.chosen,17)
 assert.equal(r.summary.pending,'2026144');assert.equal(r.summary.n,0)
 assert.equal(r.summary.main.roi,null)
 pre(db);assert.equal(JSON.stringify(db),copy)
 const fresh=predict(post)
 assert.equal(fresh.next.target,'2026145')
 const s=follow(db,post,end,{},()=>fresh)
 assert.equal(s.summary.pending,'2026145')
 assert.equal(s.summary.main.unknown,1);assert.equal(s.summary.main.roi,null)
 assert.equal(s.summary.main.hits,1);assert.equal(s.summary.main.stake,10)
 const meta=new Map([[draw.code,{code:draw.code,date:draw.date,reds:draw.red,blues:[draw.blue],p1m:5525000,p2m:120000}]])
 const priced=follow(db,post,end,{meta})
 assert.equal(priced.summary.main.net,5524990)
 assert.deepEqual(follow(db,post,end,{}).metrics,priced.metrics)
 assert.equal(db.frozen.locks.length,2)
})
test('past cutoff, missing, altered, late and duplicate locks never score',()=>{
 const db={}
 follow(db,rows,new Date('2026-12-15T11:55Z'),{},()=>p)
 assert.equal(db.frozen.locks.length,0)
 const no=follow(db,post,end,{},forecast)
 assert.equal(no.summary.missing,1);assert.equal(no.summary.n,0)
 for(const op of [a=>a.push(a[0]),a=>a[0].groups.reverse(),a=>{
 const {hash,...body}=a[0];body.time='2026-12-15T11:55Z';a[0]={...body,hash:sha(body)}
 }]){
  const broken={};pre(broken);op(broken.frozen.locks)
  const r=follow(broken,post,end,{},forecast)
  assert(r.summary.excluded>0);assert.equal(r.summary.n,0);assert(!r.summary.main.pass)
 }
})
test('thresholds, blocks, cash flow, consecutive misses and random benchmark',()=>{
 const sample=xs=>xs.map(x=>({scores:labels.map(()=>[x,x,5*x,0,x?'60000':'00000'])}))
 const m=summarize(sample([0,0,1,0,0,0,1,0]),0,0)
 assert.deepEqual([m.hits,m.gap,m.longest,m.net,m.roi],[2,1,3,-70,-.875])
 const s=sample(Array.from({length:180},(_,i)=>+(i%5<3)))
 assert(summarize(s,0,0).pass);assert(summarize(s,1,0).pass)
 assert(!summarize(s,0,1).pass);assert(!summarize(s.slice(0,179),0,0).pass)
 assert(!summarize(sample(Array(120).fill(1).concat(Array(60).fill(0))),0,0).pass)
 assert(!summarize(sample(Array.from({length:180},(_,i)=>+(i%2))),0,0).pass)
})
