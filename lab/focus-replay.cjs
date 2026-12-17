'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(__dirname)
const F=require('./focus.js'),T=F.tracker(),orig=require('./portfolio.json'),events=require('../research/v11/events.json')
const S=require('../records.js'),P=require('../v13/engine.js')(),spec=require('./focus-plan.json')
const digest=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const columns=f=>fs.readFileSync(f,'utf8').trim().split('\n').slice(1).map(x=>x.split(','))
const others=[columns('../v13/results.csv'),columns('history.csv'),columns('transfer.csv')]
const buckets=[],warm=events.length-orig.length
const exposure=q=>q.flatMap(x=>x.slice(0,6)).sort((a,b)=>a-b).join()
const lines=['期号,原方案五注,去重投票五注,仅调蓝五注,仅换红五注,联合实验五注,原奖级,去重奖级,蓝奖级,红奖级,联合奖级,使用原蓝,互换红球']
function scores(q,r,b){
 const levels=q.map(t=>S.score({red:t.slice(0,6),blue:t[6]},{red:r,blue:b}).level)
 const s=P.score(q,r.concat(b))
 assert.equal(+levels.some(Boolean),s.hit)
 assert.equal(+levels.includes(1),s.first);assert.equal(+levels.includes(2),s.second)
 return {...s,levels}
}
for(let i=0;i<warm;i++)T.observe(events[i][1])
for(const [i,[code,base,blues]] of orig.entries()){
 const a=P.unpack(base),b=a.map((t,k)=>t.slice(0,6).concat(+blues.slice(2*k,2*k+2)))
 const p=T.predict(a,b)
 const [id,red,blue]=events[warm+i]
 assert.equal(id,code)
 for(const q of p.arms){
  assert.ok(P.isSpread(q)&&q.every(P.valid))
  assert.equal(exposure(q),exposure(a))
 }
 const stats=p.arms.map(q=>scores(q,red,blue))
 const extra=others.map((list,j)=>{
  assert.equal(code,list[i][0])
  return scores(P.unpack(list[i][[7,2,1][j]]),red,blue)
 })
 buckets.push({code,stats:stats.concat(extra),guard:p.guard,swap:p.swap})
 T.observe(red,stats[1].hit-stats[0].hit)
 lines.push([code,...p.arms.map(P.pack),...stats.map(x=>'L'+x.levels.join('')),+p.guard,+p.swap].join(','))
}
function report(rows){
 const total=f=>rows.reduce((s,v)=>s+f(v),0)
 const arms=rows[0].stats.map((_,i)=>{
  const a=Object.fromEntries(['hit','blue','first','second','r4','r5','p4','p5'].map(k=>[k,total(v=>v.stats[i][k])]))
  a.prizes=Array.from({length:6},(_,k)=>total(v=>v.stats[i].levels.filter(n=>n===k+1).length))
  return a
 })
 const paired=(a,b)=>[total(v=>+(v.stats[a].hit&&!v.stats[b].hit)),total(v=>+(!v.stats[a].hit&&v.stats[b].hit))]
 return {start:rows[0].code,end:rows.at(-1).code,n:rows.length,arms,guard:total(v=>+v.guard),swap:total(v=>+v.swap),blueVs94:paired(2,0),vs94:paired(4,0),vs95:paired(4,1),blueEffect:paired(2,1),redEffect:paired(4,2)}
}
const results={all:report(buckets),early:report(buckets.slice(0,1228)),late:report(buckets.slice(1228)),last:report(buckets.slice(-180)),prev:report(buckets.slice(-360,-180)),last60:report(buckets.slice(-60)),prev60:report(buckets.slice(-120,-60))}
assert.deepEqual(results.all.arms.map(s=>s.hit),[923,935,945,934,944,930,874,898])
const first=require('../research/reference/cloud.json').frozen.locks.at(-1)
const [a,b]=first.groups.slice(0,2).map(P.unpack)
const firstArms=T.predict(a,b).arms,group=P.pack(firstArms[4]),blueOnly=P.pack(firstArms[2])
assert.equal(first.target,spec.first)
const lock={id:spec.id,target:spec.first,source:spec.cutoff,origin:first.hash,group,blueOnly,model:digest('focus.js'),plan:digest('focus-plan.json'),archive:digest('portfolio.json')}
fs.writeFileSync('focus-lock.json',JSON.stringify(lock,null,2)+'\n')
fs.writeFileSync('focus-results.js','const STUDY_S1='+JSON.stringify({results,archive:lock.archive,lock})+'\n')
fs.writeFileSync('focus.csv','\ufeff'+lines.join('\n')+'\n')
for(const [k,x] of Object.entries(results))console.log(k,x.arms.map(a=>a.hit),x.vs94,x.vs95,x.redEffect,x.guard,x.swap)
console.log(results.all.arms)
