'use strict'
// Scoped correction. Frozen releases and their historical input hashes are untouched.
const assert=require('node:assert/strict')
const source=require('./top-source.json'),A=require('./margin-study.cjs')
function rows(){
 const data=A.rows(),[prev,current]=source
 const duplicates=[],seen=new Map()
 for(const [code,,sales,c1,c2] of data){
  const key=[sales,c1,c2].join(',')
  if(seen.has(key))duplicates.push([seen.get(key),code])
  seen.set(key,code)
 }
 assert.deepEqual(duplicates,[[prev.code,current.code]])
 for(const s of source){
  const i=data.findIndex(t=>t[0]===s.code),r=data[i]
  assert.deepEqual([r[1],...r.slice(5,7)],[s.balls,...s.units.slice(0,2)])
  assert.deepEqual(r.slice(2,5),[prev.sales,...prev.counts.slice(0,2)])
  assert.deepEqual(require('./tier-counts.json')[i].slice(1),prev.counts.slice(2))
  data[i]=[s.code,r[1],s.sales,...s.counts.slice(0,2),...r.slice(5)]
 }
 return data
}
module.exports={rows}
