'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const D=require('./fusion-data.cjs'),F=require('./fusion.js'),R=require('./value-trial.cjs'),V=require('./value-model.cjs')
const db=require('../cloud.json'),S=require('../records.js'),T=require('./time-study.cjs')
const {search}=require('./value-results.json')
const files=['plan-169.md','value-plan.md','value-model.cjs','value-shapes.cjs','value-trial.cjs',
 'value-pools.csv','value-promo.csv','fusion.js','value-results.json','value-forward.cjs']
const name='value-forward.json'
function archive(time){
 const index=db.release13.locks.findIndex(t=>t.target==='2026147')
 const parent=db.release13.extras[index],base=db.release13.locks[index]
 const {expected}=db.frozen.locks.find(t=>t.target===base.target)
 const {model}=R.calendar(V.series())
 const f=model.predict(base.target),e=V.conditions(f,expected,R.bases)
 assert.ok(Date.parse(time)>=Date.parse(parent.time)&&Date.parse(time)<Date.parse(e.deadline))
 assert.equal(f.prior,base.source)
 assert.equal(f.pool,base.market[1])
 const q=R.groupsFor(base.target,F.current(db,index,S),R.candidates(search))
 const result={target:base.target,source:base.source,parent:parent.hash,received:parent.time,time,
  expected,limit:180,mode:'仅事前纸面观察',eligible:false,stake:0,files:R.mapping(files,v=>D.digest(D.read(v))),
  forecast:f,conditions:e,tickets:R.mapping(R.sizes,n=>({
   candidate:search[n].compare,keep:search[n].best,
   base:D.pack(q[n].base),test:D.pack(q[n].test)
  }))}
 return JSON.stringify(result,null,2)+'\n'
}
function read(){
 const body=D.read(name),lock=JSON.parse(body)
 assert.equal(archive(lock.time),body)
 return lock
}
function status(){
 const lock=read(),d=db.draws.find(d=>d.code===lock.target)
 if(!d)return {target:lock.target,mode:lock.mode,state:'待开奖',settled:0,limit:lock.limit}
 const price=db.frozen.prices[d.code]
 if(!price)return {target:lock.target,state:'待核奖金',settled:0,limit:lock.limit}
 return {target:lock.target,state:'纸面核奖',settled:1,limit:lock.limit,stake:0,
  results:R.mapping(R.sizes,n=>R.mapping(['base','test'],id=>{
   const raw=lock.tickets[n][id]
   const q=raw.match(/.{70}/g).flatMap(s=>S.unpack(s))
   assert.equal(q.length,n)
   return T.settle(q,{...d,price})
  }))}
}
if(require.main===module){
 if(process.argv[2]==='--seal'){
  assert.equal(db.release13.next,'2026147')
  assert.ok(!db.draws.some(t=>t.code>='2026147'))
  fs.writeFileSync(__dirname+'/'+name,archive(new Date().toISOString()),{flag:'wx'})
 }
 console.log(JSON.stringify(status()))
}
module.exports={archive,read,status}
