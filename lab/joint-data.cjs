'use strict'
// Source lottery archive GuofengZ/lotto-trend data/ssq.json, blob 2300da12e6d44e2609b70105036682de784901a4.
// Market fields are joined by draw ID. Ticket generation sees them only after settlement.
const fs=require('fs'),assert=require('node:assert/strict')
const db=require('../cloud.json'),records=require('./joint-market.json'),prices=require('./prices.json')
const csv=f=>fs.readFileSync(__dirname+'/'+f+'.csv','utf8').trim().split('\n').slice(1).map(s=>s.split(','))
const orig=csv('focus'),r1=csv('upgrade'),events=require('../research/v11/events.json').slice()
const a=db.draws.find(t=>t.code==='2026145')
events.push([a.code,a.red,a.blue])
const data=events.map(([code,r,b],i)=>{
 const [id,sales,p1c,p2c]=records[i],[issue,p1m,p2m]=prices[i]
 assert.equal(+code,id);assert.equal(id,issue)
 const row=[code,r.slice().sort((a,b)=>a-b).concat(b),sales,p1c,p2c,p1m,p2m]
 if(i>=817&&i<3541){
  const j=i-817
  assert.equal(orig[j][0],code);assert.equal(r1[j][0],code)
  row.push([orig[j][1],orig[j][3],r1[j][1]])
 }
 return row
})
const x=db.release13,main=x.locks[1],up=x.upgrades[0]
assert.equal(data.length,3542);assert.equal(main.target,'2026146');assert.equal(up.target,main.target)
module.exports={data,target:main.target,locks:[main.groups[0],x.extras[1].groups[0],up.group],parent:up.hash}
