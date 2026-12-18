'use strict'
// Regenerate the fixed archive from GuofengZ/lotto-trend data/ssq.json.
// A draw with no winners has no observed payout for that tier.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const S=require('../records.js'),raw=fs.readFileSync(process.argv[2])
const data=JSON.parse(raw),map=new Map(data.rows.map(d=>[String(d.code),d]))
const draws=S.merge(require('../research/data/draws.json'),require('../research/direction/早期样本.json'),require('../cloud.json').draws)
const aligned=draws.filter(d=>d.code<='2026145').reverse()
assert.equal(aligned.length,3542);assert.equal(map.size,data.rows.length)
const dates=[]
const pairs=aligned.map(d=>{
 const a=map.get(d.code)
 assert.deepEqual(a.reds.slice().sort((a,b)=>a-b),d.red);assert.deepEqual(a.blues,[d.blue])
 if(d.date!==a.date)dates.push(d.code)
 const valid=(n,m)=>Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(m)&&m>0?m:null
 return [+d.code,valid(a.p1c,a.p1m),valid(a.p2c,a.p2m)]
})
const out=JSON.stringify(pairs)+'\n'
const blob=crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')
console.log({blob,matched:pairs.length,dates,sha256:crypto.createHash('sha256').update(out).digest('hex')})
if(process.argv.includes('--write'))fs.writeFileSync(__dirname+'/prices.json',out)
else assert.equal(fs.readFileSync(__dirname+'/prices.json','utf8'),out)
