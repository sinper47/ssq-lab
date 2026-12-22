'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const M=require('./top-policy.cjs'),D=require('./fusion-data.cjs'),A=require('./top-study.cjs')
const data=require('../cloud.json'),rows=require('./top-source.cjs').rows()
const start='2026147',limit=180
function seal(time){
 const {source,hash,time:at}=data.release13.locks.find(t=>t.target===start)
 const {expected}=data.frozen.locks.find(t=>t.target===start)
 assert.ok(source===rows.at(-1)[0]&&Date.parse(time)>=Date.parse(at)&&Date.parse(time)<Date.parse(expected+'T19:55:00+08:00'))
 const files=['top-plan.md','top-source.json','top-source.cjs','top-policy.cjs','top-study.cjs','top-forward.cjs','margin-policy.cjs','joint-model.cjs','tie-policy.cjs']
 return {start,source,limit,time,parent:hash,stake:0,files:M.map(files,k=>D.digest(D.read(k))),
  input:D.digest(JSON.stringify(rows.slice(-720).map(r=>r.slice(0,7))))}
}
function inspect(db){
 const past=rows.slice(-720).map(M.encode),log=[],r=db.release13
 let blocked=null
 const draws=db.draws.filter(d=>d.code>=start).sort((a,b)=>a.code.localeCompare(b.code)).slice(0,limit)
 for(const d of draws){
  const before=r.locks.find(t=>t.target===d.code),after=r.locks.find(t=>t.source===d.code)
  const p=db.frozen.prices[d.code]
  if(before?.source!==past.at(-1).code||!after?.market||!p||(!p.p1m&&after.market[2])||(!p.p2m&&after.market[3])){
   blocked=d.code
   break
  }
  const model=M.train(past,d.code)
  const [sales,,a,b]=after.market
  const row=[d.code,d.red.slice().sort((x,y)=>x-y).concat(d.blue),sales,a,b,p.p1m,p.p2m]
  log.push({code:d.code,...model.evaluate(row)})
  past.push(M.encode(row))
 }
 const tests=log.length===limit?M.map(M.arms,k=>M.map([16,1,3],blue=>{
  const count=log.filter(t=>t[k].red<=4&&t[k].blue<=blue).length
  return {count,adjusted:Math.min(1,12*A.tail(limit,count,blue/64))}
 })):null
 return {start,limit,observed:log.length,stake:0,blocked,pending:blocked||tests?null:r.next??null,tests,log}
}
async function main(){
 const file=__dirname+'/top-forward.json',args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--seal')
 await require('../verify.cjs').audit(data)
 if(args.length){
  assert.equal(data.release13.next,start)
  assert.ok(data.draws.every(t=>t.code<start))
  fs.writeFileSync(file,JSON.stringify(seal(new Date().toISOString()),null,2)+'\n',{flag:'wx'})
 }
 const locked=JSON.parse(fs.readFileSync(file))
 assert.deepEqual(seal(locked.time),locked)
 console.log(JSON.stringify(inspect(data),null,2))
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
module.exports={seal,inspect}
