'use strict'
const T=require('./time-study.cjs'),F=require('./fusion.js'),S=require('../records.js'),assert=require('node:assert/strict')
const fs=require('node:fs'),crypto=require('node:crypto'),db=require('../cloud.json')
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8')
const digest=x=>crypto.createHash('sha256').update(x).digest('hex')
const pack=q=>q.map(t=>t.red.concat(t.blue).map(S.pad).join('')).join('')
function panels(){
 const rows=T.panels(T.national()).map(({d,groups})=>({d,groups:[0,1,7,6,2].map(i=>groups[i])}))
 assert.deepEqual([rows.length,rows[384].d.code,rows.at(-1).d.code],[2724,'2011070','2026144'])
 return rows
}
function archive(time){
 let banks=F.initial()
 for(const {groups,d} of panels())banks=F.update(banks,groups,d).next
 const i=db.release13.locks.findIndex(l=>l.target==='2026147')
 assert.equal(i,2)
 for(let j=0;j<i;j++){
  const d=db.draws.find(v=>v.code===db.release13.locks[j].target)
  banks=F.update(banks,F.current(db,j,S),d).next
 }
 const base=db.release13.locks[i],parent=db.release13.extras[i],first=db.frozen.locks.find(l=>l.target===base.target)
 assert.ok(Date.parse(time)>=Date.parse(parent.time)&&Date.parse(time)<Date.parse(first.expected+'T19:55:00+08:00'))
 const order=F.rank(base.target,F.current(db,i,S),banks)
 const seal={start:base.target,prior:base.source,parent:parent.hash,expected:first.expected,time,limit:180,
  algorithm:digest(read('fusion.js')),plan:digest(read('fusion-plan.md')),banks,
  tickets:Object.fromEntries([5,50].map(n=>[n,pack(F.layout(order,n))]))}
 return JSON.stringify(seal,null,2)+'\n'
}
if(require.main===module){
 const stamp=new Date().toISOString()
 assert.equal(db.release13.next,'2026147')
 assert.ok(!db.draws.some(d=>d.code>='2026147'))
 fs.writeFileSync(__dirname+'/fusion-lock.json',archive(stamp),{flag:'wx'})
}
module.exports={panels,archive,read,digest,pack}
