'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
process.chdir(__dirname)
const M=require('./model.js')(),forward=require('./forward.js'),repair=require('./repair.js')
const study=JSON.parse(fs.readFileSync('study.js','utf8').split('=')[1]),lock=study.lock
const history=require('../research/v11/events.json'),data=history.map(([,r,b])=>r.slice().sort((a,b)=>a-b).concat(b))
const rows=fs.readFileSync('results.csv','utf8').trim().split('\n').slice(1).map(s=>s.split(','))
const db={draws:[{code:'2026144',date:'2026-12-15',red:study.warm.at(-1).slice(0,6),blue:study.warm.at(-1)[6]}],tracking:{summary:{through:'2026144'}}}
assert.equal(forward(M,study,db).entries.length,0)
const sample=lock.tickets[0],draw={code:'2026145',date:'2026-12-17',red:sample.slice(0,6),blue:sample[6]}
db.draws.push(draw);db.tracking.summary.through=draw.code
assert.equal(forward(M,study,db).metrics.first,1)
draw.blue=sample[6]%16+1
const second=forward(M,study,db)
assert.equal(second.metrics.second,1);assert.equal(second.metrics.first,0)
assert.deepEqual(second.entries[0].forecast.tickets,lock.tickets)
db.draws.push(draw);assert.throws(()=>forward(M,study,db));db.draws.pop()
draw.code=db.tracking.summary.through='2026146';assert.throws(()=>forward(M,study,db))
for(const i of [0,7,179,1227,1228,2050,2723]){
 const idx=data.length-rows.length+i,m=M.machine()
 data.slice(idx-540,idx).forEach(t=>m.update(t))
 const q=m.forecast(),old=M.unpack(rows[i][5]),patch=repair(old,q)
 assert.equal(M.pack(q.tickets),rows[i][4]);assert.equal(M.pack(patch.tickets),rows[i][25])
 // Small independent recurrence on a combinatorially enumerable subproblem.
 const w=q.panels[0].model.v.slice(0,8)
 let z=0
 for(let a=0;a<8;a++)for(let b=0;b<a;b++)z+=Math.exp(w.reduce((s,x,j)=>s+((j===a||j===b)?0:x),0))
 assert.ok(Math.abs(Math.log(z)-M.dist(w,6).logZ)<1e-10)
}
const old=M.unpack(require('../v11/x1.json').V95.match(/.{14}/g).join(' / ')),m=M.machine()
study.warm.forEach(t=>m.update(t))
const q=m.forecast()
assert.deepEqual(repair(old,q).tickets,lock.exploratory.tickets)
// Brute force all five single-group replacements for the sealed period.
const weight=a=>Math.exp(a.slice(0,6).reduce((s,n)=>s+q.panels[0].model.v[n-1],0))
let best=0
function check(a,from){
 if(a.length<6){for(let i=from;i<=20-(6-a.length);i++)check([...a,q.reds[i]],i+1);return}
 for(let j=0;j<5;j++)if(old.every((t,i)=>i===j||t.slice(0,6).filter(x=>a.includes(x)).length<=1))best=Math.max(best,weight(a)-weight(old[j]))
}
check([],0)
assert.ok(Math.abs(best-lock.exploratory.tickets.reduce((s,t,i)=>s+weight(t)-weight(old[i]),0))<1e-9)
console.log('PASS | independent prefixes, first/second prize, missing issue and duplicate guards, exhaustive D2 check')
// Exercise the actual inline UI with a read-only DOM substitute.
const src=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
const nodes={},dom={getElementById:k=>nodes[k]??={dataset:{}}}
const fake=async()=>({ok:true,json:async()=>({draws:db.draws.slice(0,1),tracking:{summary:{through:'2026144'}}})})
const views=Function('v12Model','v12Forward','STUDY12','document','fetch','location',src+';return {paint,refresh}')(require('./model.js'),forward,study,dom,fake,{protocol:'https:'})
for(const k of Object.keys(study.segments)){
 views.paint(k)
 assert.ok(nodes.board.innerHTML.includes('二等奖'))
 assert.ok(!/undefined|NaN|Infinity/.test(nodes.board.innerHTML))
}
views.refresh().then(()=>{
 assert.ok(nodes.live.innerHTML.includes('2026145'))
 assert.ok(nodes.live.innerHTML.includes('观察中'))
 console.log('PASS | four dashboard views and initial prospective state')
}).catch(e=>{console.error(e);process.exitCode=1})
