'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const S=require('../records.js'),{spread}=require('./v94-red.js'),T=require('./time-study.cjs')
const {exact}=require('./frontier.cjs'),{pack}=require('../monitor.cjs')
const db=require('../cloud.json')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const digest=f=>crypto.createHash('sha256').update(read(f)).digest('hex')
function stats(results){
 const count=f=>results.filter(f).length
 const gross=results.reduce((s,t)=>s+t.gross,0)
 return {n:results.length,hit:count(t=>t.hit),paid:count(t=>t.gross>=10),profit:count(t=>t.gross>10),
  five:count(t=>t.five),first:count(t=>t.top===1),second:count(t=>t.top===2),
  cost:10*results.length,gross,net:gross-10*results.length}
}
function study(){
 const rows=T.panels(T.national())
 assert.deepEqual([rows.length,rows[0].d.code,rows.at(-1).d.code],[2724,'2008147','2026144'])
 const ledger=rows.map(({d,groups})=>{
  const a=groups[0],b=spread(a)
  assert.deepEqual(a.map(t=>t.blue),b.map(t=>t.blue))
  assert.equal(new Set(b.flatMap(t=>t.red)).size,30)
  return {code:d.code,a:T.settle(a,d),b:T.settle(b,d),raw:pack(a),alt:pack(b)}
 })
 function compare(x){
  const a=stats(x.map(t=>t.a)),b=stats(x.map(t=>t.b))
  return {a,b,delta:b.net-a.net,plus:x.filter(t=>t.b.hit&&!t.a.hit).length,minus:x.filter(t=>t.a.hit&&!t.b.hit).length}
 }
 const base=db.frozen.locks.find(t=>t.target==='2026147')
 const q=S.unpack(S.finalize94(base)),alt=spread(q)
 const report={all:compare(ledger),recent:compare(ledger.slice(-360)),
   blocks:Array.from({length:13},(_,i)=>compare(ledger.slice(384+180*i,564+180*i)).delta),
   before:exact(q),after:exact(alt)}
 const csv=['期号,V9.4五注,30红模拟五注,V9.4奖级,30红奖级,V9.4奖金,30红奖金,V9.4至少五红,30红至少五红',
  ...ledger.map(t=>[t.code,'Q'+t.raw,'Q'+t.alt,'L'+t.a.levels,'L'+t.b.levels,t.a.gross,t.b.gross,t.a.five,t.b.five].join(','))].join('\n')+'\n'
 return {report,csv,base,alt}
}
if(require.main===module){
 const {report,csv,base,alt}=study()
 const lockName=__dirname+'/v94-lock.json'
 const write=process.argv.includes('--freeze')
 const time=write?new Date().toISOString():require(lockName).time
 const lock={start:base.target,parent:base.hash,time,expected:base.expected,rule:digest('v94-red.js'),tickets:pack(alt),limit:180}
 assert.ok(Date.parse(time)>=Date.parse(base.time)&&Date.parse(time)<Date.parse(base.expected+'T19:55:00+08:00'))
 const outputs={'v94-lock.json':JSON.stringify(lock,null,2)+'\n','v94-history.csv':'\ufeff'+csv,
   'v94-results.js':'const V94Study='+JSON.stringify({lock,report})+'\n'}
 if(write){
  assert.equal(db.release13.next,base.target)
  assert.ok(!db.draws.some(d=>d.code>=base.target))
  for(const [file,body] of Object.entries(outputs))fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
 }
 for(const [file,body] of Object.entries(outputs))assert.ok(read(file)===body,file+' mismatch')
 console.log(JSON.stringify(report))
}
module.exports={study}
