'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(__dirname)
const P=require('../v13/engine.js')(),C=require('./cases.js')(),source=require('./states.json')
const events=require('../research/v11/events.json')
const rows=C.prepare(events,source)
const read=f=>fs.readFileSync(f,'utf8')
const hash=f=>crypto.createHash('sha256').update(read(f)).digest('hex')
const history=read('../v13/results.csv').trim().split('\n').slice(1).map(x=>x.split(','))
const out=['期号,实际开奖,C1五注,错位五注,匹配前态,历史案例期号,常规奖,中蓝,至少四红,至少五红,四红以上加蓝,五红以上加蓝,一等奖,二等奖,前20案例保留六红,错位常规奖,V9.5常规奖,V13常规奖']
const a=[]
for(let t=rows.length-2724;t<rows.length;t++){
 const m=C.card(rows,t),shift=C.card(rows,t,1),r=rows[t],old=history[a.length]
 assert.equal(old[0],r.code)
 const arms=[m.tickets,shift.tickets,P.unpack(old[8]),P.unpack(old[7])]
 for(const q of arms)assert.ok(P.isSpread(q)&&q.every(P.valid))
 const scores=arms.map(q=>P.score(q,r.draw))
 const covered=+m.pool.has(r.draw.slice(0,6).join('-'))
 a.push({code:r.code,scores,covered})
 out.push([r.code,P.pack([r.draw]),P.pack(m.tickets),P.pack(shift.tickets),'S'+m.ref,m.indexes.join(' '),...Object.values(scores[0]),covered,...scores.slice(1).map(s=>s.hit)].join(','))
 if(a.length%219===1)assert.deepEqual(C.card(rows.slice(0,t),t),m)
}
function stats(x){
 const sum=f=>x.reduce((s,r)=>s+f(r),0)
 const arms=x[0].scores.map((_,i)=>Object.fromEntries(Object.keys(x[0].scores[i]).map(k=>[k,sum(r=>r.scores[i][k])])))
 const high=[],gain=sum(z=>+(z.scores[0].hit&&!z.scores[2].hit)),loss=sum(z=>+(!z.scores[0].hit&&z.scores[2].hit))
 for(let j=180;j<=x.length;j++)high.push(x.slice(j-180,j).reduce((s,t)=>s+t.scores[0].hit,0))
 const max=Math.max(...high),start=high.indexOf(max)
 return {n:x.length,start:x[0].code,end:x.at(-1).code,arms,gain,loss,covered:sum(t=>t.covered),max,best:[x[start].code,x[start+179].code]}
}
const results={all:stats(a),early:stats(a.slice(0,1228)),late:stats(a.slice(1228)),last:stats(a.slice(-180))}
const prior=JSON.parse(read('../v13/study.js').split('=')[1])
for(const [k,v] of Object.entries(results)){
 assert.equal(v.n,prior.results[k].n)
 v.arms.push(prior.results[k].v94)
}
const q=C.card(rows,rows.length),lock={id:'V14-C1',target:'2026145',source:'2026144',cases:q.indexes,word:q.ref,groups:P.pack(q.tickets),model:hash('cases.js'),plan:hash('plan.json'),data:hash('states.json')}
fs.writeFileSync('lock.json',JSON.stringify(lock,null,2)+'\n')
fs.writeFileSync('study.js','const LAB14='+JSON.stringify({results,lock})+'\n')
fs.writeFileSync('history.csv','\ufeff'+out.join('\n')+'\n')
for(const [k,x] of Object.entries(results))console.log(k,x.arms.map(s=>s.hit),x.max,x.covered,x.gain,x.loss)
console.log(results.all.arms[0])
