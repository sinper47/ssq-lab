'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),P=require('../v13/engine.js')()
const {tracker,merge}=require('./upgrade.cjs')
function data(){
 const csv=path=>fs.readFileSync(__dirname+'/'+path,'utf8').trim().split('\n').slice(1).map(s=>s.split(','))
 const events=require('../research/v11/events.json').slice(-2724),s=csv('focus.csv'),c=csv('history.csv'),d=csv('transfer.csv'),p=csv('../v13/results.csv')
 return events.map(([code,r,b],i)=>{
  for(const lines of [s,c,d,p])assert.equal(lines[i][0],code)
  const groups=[s[i][1],s[i][2],p[i][7],c[i][2],d[i][1],s[i][3]].map(P.unpack)
  return {code,groups,r,b}
 })
}
module.exports={data}
if(require.main===module){
 const T=tracker(),cases=data().slice(0,2364),scores={}
 for(const [i,{code,groups,r,b}] of cases.entries()){
  const {red,blue}=T.options(groups)
  const check=(key,q)=>{
   assert.ok(P.isSpread(q))
   const {hit,r4,r5,p4,p5}=P.score(q,r.concat(b))
   let a=scores[key]??=[0,0,0,0,0,0,0,0,0]
   for(const [j,v]of [hit,i<1228?hit:0,i>=1228?hit:0,r4,r5,p4,p5,i>=2004?hit:0,+(P.pack(q)!==P.pack(groups[5]))].entries())a[j]+=v
  }
  red.forEach((q,j)=>check('r'+j,q))
  blue.forEach((q,j)=>check('b'+j,merge(red[0],q)))
  T.observe(groups,b)
 }
 console.table(scores)
}
