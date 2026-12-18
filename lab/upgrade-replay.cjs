'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {data}=require('./upgrade-study.cjs'),S=require('../records.js'),P=require('../v13/engine.js')()
const {predict}=require('./upgrade.cjs'),plan=require('./upgrade-plan.json')
const digest=s=>crypto.createHash('sha256').update(s).digest('hex')
const raw=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const cases=data(),rows=[],summaries={}
function score(q,r,b){
 const levels=q.map(t=>S.score({red:t.slice(0,6),blue:t[6]},{red:r,blue:b}).level)
 return {...P.score(q,r.concat(b)),levels}
}
for(const {code,groups,r,b} of cases){
 const q=predict(groups),base=groups[5]
 assert.ok(P.isSpread(q)&&q.every(P.valid))
 assert.deepEqual(q.map(t=>t[6]),base.map(t=>t[6]))
 assert.ok(q.reduce((s,t,i)=>s+t.slice(0,6).filter(x=>!base[i].slice(0,6).includes(x)).length,0)<=1)
 const [a,z]=[base,q].map(t=>score(t,r,b))
 rows.push({code,a,z,q:P.pack(q)})
}
function report(sub){
 const sum=f=>sub.reduce((s,t)=>s+f(t),0)
 const metrics=k=>({...Object.fromEntries(['hit','first','second','r4','r5','p4','p5','blue'].map(x=>[x,sum(t=>t[k][x])])),
    prizes:Array.from({length:6},(_,i)=>sum(t=>t[k].levels.filter(j=>j===i+1).length))})
 return {n:sub.length,start:sub[0].code,end:sub.at(-1).code,baseline:metrics('a'),candidate:metrics('z'),
   gained:sum(t=>+(t.z.hit&&!t.a.hit)),lost:sum(t=>+(!t.z.hit&&t.a.hit))}
}
for(const [k,v] of Object.entries({all:rows,early:rows.slice(0,1228),late:rows.slice(1228),last:rows.slice(-180),prev:rows.slice(-360,-180),last60:rows.slice(-60),prev60:rows.slice(-120,-60),development:rows.slice(0,plan.development),test:rows.slice(plan.development)})){
 const s=report(v);summaries[k]=s
 console.log(k,s.baseline.hit,s.candidate.hit,s.gained,s.lost,s.candidate.r5,s.candidate.prizes)
}
assert.equal(summaries.development.candidate.hit,826)
assert.equal(summaries.development.candidate.r5,5)
assert.equal(summaries.test.n,plan.test)
const db=require('../cloud.json').release13,i=db.locks.findIndex(v=>v.target===plan.first)
assert.ok(i>=0)
const parent=db.locks[i],first=P.pack(predict(parent.groups.concat(db.extras[i].groups).map(P.unpack)))
const lock={id:plan.id,target:plan.first,source:plan.prior,parent:parent.hash,group:first,model:digest(raw('upgrade.cjs')),plan:digest(raw('upgrade-plan.json'))}
const csv='\ufeff期号,五注号码,原B1奖级,R1奖级\n'+rows.map(x=>[x.code,x.q,'L'+x.a.levels.join(''),'L'+x.z.levels.join('')].join(',')).join('\n')+'\n'
const save=(file,content)=>fs.writeFileSync(__dirname+'/'+file,content)
save('upgrade-lock.json',JSON.stringify(lock,null,2)+'\n')
save('upgrade-results.js','const STUDY_R1='+JSON.stringify({lock,summaries,csv:digest(csv)})+'\n')
if(process.argv.includes('--csv'))save('upgrade.csv',csv)
