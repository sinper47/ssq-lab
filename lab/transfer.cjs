'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(__dirname)
const P=require('../v13/engine.js')(),C=require('./cases.js')(),{transfer}=require('./transfer.js')
const rows=C.prepare(require('../research/v11/events.json'),require('./states.json'))
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const key=q=>q.slice(0,6).join('-')
const seen=new Set(),out=['期号,C2五注,错位五注,历史案例,本期六红曾开奖,新增六红组数,常规奖,中蓝,至少四红,至少五红,四红以上加蓝,五红以上加蓝,一等奖,二等奖,错位常规奖,错位一等奖,错位二等奖']
const a=[]
for(const [i,r] of rows.entries()){
 if(i>=rows.length-2724){
  const m=transfer(rows,i),shift=transfer(rows,i,1)
  const arms=[m.tickets,shift.tickets]
  for(const q of arms)assert.ok(P.isSpread(q)&&q.every(P.valid))
  const scores=arms.map(q=>P.score(q,r.draw))
  const fresh=m.tickets.filter(q=>!seen.has(key(q))).length,repeat=+seen.has(key(r.draw))
  a.push({scores,fresh,repeat})
  out.push([r.code,...arms.map(P.pack),m.indexes.join(' '),repeat,fresh,...Object.values(scores[0]),scores[1].hit,scores[1].first,scores[1].second].join(','))
  if(i%113===0)assert.deepEqual(transfer(rows.slice(0,i),i),m)
 }
 seen.add(key(r.draw))
}
function stats(x){
 const sum=f=>x.reduce((s,r)=>s+f(r),0)
 const arms=x[0].scores.map((_,i)=>Object.fromEntries(Object.keys(x[0].scores[i]).map(k=>[k,sum(r=>r.scores[i][k])])))
 return {n:x.length,arms,fresh:sum(r=>r.fresh),repeat:sum(r=>r.repeat)}
}
const results={all:stats(a),early:stats(a.slice(0,1228)),late:stats(a.slice(1228)),last:stats(a.slice(-180))}
const q=transfer(rows,rows.length)
const lock={id:'V14-C2',source:'2026144',target:'2026145',cases:q.indexes,groups:P.pack(q.tickets),model:hash('transfer.js'),plan:hash('transfer.json')}
fs.writeFileSync('transfer-lock.json',JSON.stringify(lock,null,2)+'\n')
fs.writeFileSync('c2.js','const C2='+JSON.stringify({results,lock})+'\n')
fs.writeFileSync('transfer.csv','\ufeff'+out.join('\n')+'\n')
for(const [k,x] of Object.entries(results))console.log(k,x.arms.map(s=>s.hit),x.fresh,x.repeat)
console.log(results.all.arms)
