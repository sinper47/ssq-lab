'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const db=require('./cloud.json'),S=require('./records.js'),D=require('./lab/fusion-data.cjs')
const B=require('./lab/demand-board.js'),A=require('./lab/demand-publish.cjs'),data=require('./lab/demand-data.js')
const locks=['study','c2'].map(k=>JSON.parse(D.read(k+'.js').split('=')[1]).lock)
const {first}=data
test('V16.18 核验后单列低需求票面、原研究和正式五注',async()=>{
 const original=JSON.stringify(db),state=await S.verify(db,...locks)
 const board=await B.verify(db,state,S,data)
 assert.equal(first.target,'2026147')
 assert.deepEqual(A.initial(db,first.time),first)
 assert.equal(A.publish(first),D.read('demand-data.js'))
 assert.equal(board.all[0].tickets[50].length,50)
 assert.notEqual(first.tickets[5],require('./lab/value-forward.json').tickets[5].base)
 assert.notEqual(first.tickets[5],D.pack(state.checked.get(first.target).tickets))
 assert.deepEqual(first.windows,require('./lab/second-results.json').next.cases.low.estimates.map(t=>+t.toFixed(10)))
 assert.equal(first.needSix,18)
 assert.equal(JSON.stringify(db),original)
 const fake=structuredClone(data)
 fake.first.windows[0]=1
 await assert.rejects(B.verify(db,state,S,fake))
})
test('新期严格在截止前留档，旧期独立核奖，缺价单列，拒绝追补和篡改',async()=>{
 const d=structuredClone(db),r=d.release13,code='2026148',time='2026-12-23T01:00:00Z',expected='2026-12-24'
 d.demand=[]
 d.draws=d.draws.filter(t=>t.code<first.target)
 d.draws.push({code:first.target,date:first.expected,...S.unpack(first.tickets[5])[0]})
 r.locks=r.locks.filter(t=>t.target<=first.target)
 r.locks.push({source:first.target,target:code,time,hash:'new',market:[350000000,1e9,10,150]})
 r.next=code;r.through=first.target
 d.frozen.locks=d.frozen.locks.filter(t=>t.target<=first.target)
 d.frozen.locks.push({target:code,expected})
 d.tracking.summary.feeds.forEach(f=>{f.ok=true;f.through=r.through})
 const state={r,current:{target:code},checked:new Map([[first.target,first],[code,{expected}]])}
 delete d.frozen.prices[first.target]
 assert.deepEqual((await B.verify(d,state,S,data)).unpriced,[first.target])
 assert.throws(()=>A.update(d,time))
 d.frozen.prices[first.target]={p1m:1e7,p2m:200000}
 assert.deepEqual(A.update(d,'2026-12-24T11:55:00Z'),[])
 d.demand=A.update(d,time)
 assert.equal(d.demand.length,1)
 assert.deepEqual(A.update(d,time),d.demand)
 const result=await B.verify(d,state,S,data)
 assert.equal(result.pending.target,code)
 assert.deepEqual(result.settled[0].results[5].levels,[1,6,0,5,0])
 assert.equal(result.settled[0].results[5].amount,10000015)
 d.demand[0].parent='bad'
 await assert.rejects(B.verify(d,state,S,data))
 assert.throws(()=>A.update(d,time))
})
test('入口资源版本及同步写入包含低需求组',()=>{
 const read=name=>require('node:fs').readFileSync(__dirname+'/'+name,'utf8')
 const index=read('index.html'),sync=read('sync.cjs')
 for(const file of ['lab/demand-board.js','lab/demand-data.js']){
  assert.ok(index.includes(file+'?v='+require('./versions.js')[0][0].slice(1)))
  assert.ok(index.indexOf(file)<index.indexOf('workspace.js'))
 }
 assert.ok(sync.includes("require('./lab/demand-publish.cjs').update(snapshot")&&sync.includes('json(demand)'))
})
