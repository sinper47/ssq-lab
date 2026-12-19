'use strict'
const fs=require('fs'),crypto=require('crypto'),assert=require('node:assert/strict')
const study=require('./joint-replay.cjs'),M=require('./joint-model.cjs'),count=require('./joint-count.cjs')
const {data,parent,target}=require('./joint-data.cjs')
const hash=v=>crypto.createHash('sha256').update(v).digest('hex')
const dir=__dirname+'/',read=name=>fs.readFileSync(dir+name)
const save=(name,data)=>{
 if(process.argv.includes('--write'))fs.writeFileSync(dir+name,data)
 else assert.ok(read(name).equals(Buffer.from(data)),name+' does not match replay')
}
const {results,conditions,current,rows}=study.generate()
const live=M.forecast()
for(let i=0;i<data.length;i++){
 const [code,t,,,,,,prior]=data[i]
 if(prior){
  const g=M.tickets(code,live,M.unpack(prior[1]))
  assert.equal(M.pack(g),rows[i-817].sets[3])
 }
 live.observe(t)
}
assert.deepEqual(M.tickets(target,live,current[1]),current[6])
const fixed={id:'J3',target,parent,group:M.pack(current[6]),model:hash(read('joint-model.cjs')),plan:hash(read('joint-plan.json')),addendum:hash(read('joint-addendum.json')),events:hash(read('../research/v11/events.json'))}
assert.equal(fixed.addendum,'a5e29b889d602a0c7e156c3f772442ad88bca8b7bfd559c2a742f3ff1de5300d')
const universe=[0,1,2,6].map(i=>count(current[i]))
const higher=(k,op)=>[0,2].every(i=>op(results[k].arms[6],results[k].arms[i]))
const wins=(a,b)=>a.hit>b.hit
assert.ok(higher('all',wins)&&higher('test',wins)&&results.last.arms[6].hit>=results.last.arms[2].hit)
assert.ok(higher('all',(a,b)=>a.first>=b.first&&a.second>=b.second))
assert.ok(universe.slice(0,3).every(x=>universe[3].paid>x.paid))
const summary={}
for(const [key,{n,start,end,arms,tests,ll,r2,quantiles}] of Object.entries(results)){
 const a=arms[6],r=arms[2]
 assert.equal(a.hit-r.hit,a.added-r.added)
 summary[key]={n,start,end,candidate:{...a,r4:a.four,r5:a.five},r1:r,formal:arms[0],b1:arms[1],comparisons:[0,1,2].map(i=>study.paired(6,i,rows.filter(t=>t.code>=start&&t.code<=end)).slice(0,3)),
  trials:arms.slice(3).map(t=>t.hit),bits:ll.map(x=>+x.toFixed(3)),r2:+r2.toFixed(3),split:quantiles.map(t=>t.p2)}
}
const csv='\ufeff期号,J3五注,J3逐注奖级,J3常规奖金元,R1常规奖金元,J3中蓝,J3至少四红,J3至少五红,J3一等奖,J3二等奖,J1命中,J2命中,首组对照命中,反向组合命中\n'+rows.map(t=>{
 const a=t.a[6]
 return [t.code,t.sets[3],'L'+a.levels,a.gross,t.a[2].gross,a.blue,a.four,a.five,a.first,a.second,...[3,4,5,7].map(i=>t.a[i].hit)].join(',')
}).join('\n')+'\n'
save('joint.csv',csv)
save('joint-lock.json',JSON.stringify(fixed,null,2)+'\n')
const report={summary,universe,conditions,csv:hash(csv),target}
if(process.argv.includes('--write'))save('joint-results.js','const STUDY_J3='+JSON.stringify(report)+'\n')
else console.log('J3 max peer rounding difference',require('./joint-check.cjs')(read('joint-results.js').toString(),report))
console.log('Verified',rows.length,'live-equivalent forecasts and 4 exhaustive checks')
