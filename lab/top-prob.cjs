'use strict'
const assert=require('node:assert/strict')
const J=require('./joint-model.cjs'),M=require('./top-policy.cjs'),D=require('./fusion-data.cjs')
// Probabilities over independent portfolio draws for a fixed historical path.
function poissonBinomial(probs){
 let zero=1,one=0,more=0,mean=0
 for(const p of probs){
  assert.ok(p>=0&&p<=1)
  more+=one*p
  one=one*(1-p)+zero*p
  zero*=1-p;mean+=p
 }
 assert.ok(Math.abs(1-zero-one-more)<1e-10)
 return {mean,zero,one,more,any:one+more}
}
function law(n,rows){
 const a=rows.map(w=>w.first*n/J.space),b=rows.map(w=>w.second*15*n/J.space)
 return {first:poissonBinomial(a),second:poissonBinomial(b),either:poissonBinomial(a.map((x,i)=>x+b[i]))}
}
function summary(){
 const rows=D.read('top-ranks.csv').trim().split('\n').slice(1).map(s=>s.split(','))
 return M.map([5,50],n=>M.map(['fair',...M.arms],k=>{
  const list=k==='fair'?Array(2340).fill({first:1,second:1}):
   rows.filter(r=>+r[1]===n&&r[2]===k).map(r=>M.weights(n,+r[3],+r[4]))
  assert.equal(list.length,2340)
  return law(n,list)
 }))
}
module.exports={poissonBinomial,law,summary}
