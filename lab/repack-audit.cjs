'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const Z=require('./frontier.cjs'),Q=require('./value-shapes.cjs'),D=require('./fusion-data.cjs')
const {optimize}=require('./repack-tail.cjs'),{replay,risk}=require('./repack-study.cjs')
function build(){
 const {base,two:live}=Q.shapes(50),output={},r=optimize()
 const prior=require('./repack-results.json'),ref=prior.search.ref
 assert.equal(r.baseline.loss90,prior.riskLive.losses[90])
 assert.equal(r.baseline.loss85plus,r.baseline.loss90+prior.riskLive.losses[85])
 for(const k of ['both','worst']){
  const w=r[k].winner
  if(!w)continue
  const {template:q}=w
  delete w.template
  w.changes=q.flatMap((t,i)=>t.blue===live[i].blue?[]:[[i+1,live[i].blue,t.blue]])
  assert.deepEqual(q.map(t=>t.red),live.map(t=>t.red))
  for(const [i,t] of q.entries())for(const u of q.slice(0,i))
   assert.ok(t.red.filter(x=>u.red.includes(x)).length<=(t.blue===u.blue?1:2))
  const exact=Z.exact(q),values=risk(q,exact)
  for(const key of ['paid','hit','floor','top3','top4','first','second'])assert.equal(exact[key],ref[key])
  assert.ok(exact.profit>ref.profit)
  assert.equal(w.ties,exact.paid-exact.profit)
  assert.equal(w.loss90,values.losses[90])
  assert.equal(w.loss85plus,values.losses[90]+values.losses[85])
  assert.ok(w.loss90<=r.baseline.loss90)
  if(k==='both')assert.ok(w.loss85plus<=r.baseline.loss85plus)
  const {csv,stats,comparisons}=replay({five:Q.shapes(5).base,base,live,repack:q})
  const rows=csv.trim().split('\n').map(s=>s.split(','))
  output[k]=rows.map(a=>a.slice(-6))
  r[k]={...r[k],exact,values,stats:stats.repack,vsLive:comparisons.repackVsLive}
 }
 const csv=D.read('repack-history.csv').trim().split('\n').map((row,i)=>{
  const cells=row.split(',').slice(0,2)
  for(const k of Object.keys(output))cells.push(...output[k][i].map(v=>i?v:v.replace('repack',k)))
  return cells.join(',')
 }).join('\n')+'\n'
 return {'repack-tail.csv':csv,'repack-tail.json':JSON.stringify(r,(_,v)=>typeof v==='number'?+v.toPrecision(13):v,2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.12 · 两档亏损约束与分蓝复核通过')
}
module.exports={build}
