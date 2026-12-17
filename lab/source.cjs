'use strict'
// Optional provenance check against a local copy of the specific upstream JSON blob.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const snap=require('./states.json'),C=require('./cases.js')(),events=require('../research/v11/events.json')
const raw=fs.readFileSync(process.argv[2]),input=JSON.parse(raw)
const blob=crypto.createHash('sha1').update('blob '+raw.length+'\x00').update(raw).digest('hex')
const rows=input.rows.map(v=>Array.isArray(v)?v:[String(v.code),v.date,v.reds.slice().sort((a,b)=>a-b),v.blues[0],v.sales,v.pool,v.p1c,v.p2c])
const keyed=new Map(rows.map(r=>[r[0],r]))
assert.equal(keyed.size,rows.length)
let last,words=''
for(const [code,red,blue] of events){
 const [id,date,r,b,...fields]=keyed.get(code)
 assert.equal(id,code);assert.equal(blue,b);assert.deepEqual(red.slice().sort((a,b)=>a-b),r)
 assert.match(date,/^\d{4}-\d{2}-\d{2}$/)
 words+=C.word(fields,last||fields)
 last=fields
}
assert.deepEqual(last,snap.last);assert.equal(words,snap.words)
console.log('PASS |',events.length,'aligned drawings and market states.',blob===snap.blob?'Exact source Git blob.':'Content matches derived states. Input differs from original Git blob.')
