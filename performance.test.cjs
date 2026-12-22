'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const B=require('./lab/performance.js'),data=require('./lab/performance-data.js'),publish=require('./lab/performance-publish.cjs')
const db=require('./cloud.json'),S=require('./records.js'),F=require('./lab/fusion.js'),D=require('./lab/fusion-data.cjs')
const track=require('./lab/tie-track.cjs')
const locks=['study','c2'].map(k=>JSON.parse(D.read(k+'.js').split('=')[1]).lock)
const verify=(d,state,info=data)=>B.verify(d,state,S,F,info)
test('线上绩优数据来自已冻结回放，首期研究组与正式留档独立',async()=>{
 assert.equal(D.read('performance-data.js'),publish.publish())
 const state=await S.verify(db,...locks),before=JSON.stringify(db)
 const report=await verify(db,state)
 const first=report.all[0],q=data.initial.tickets
 assert.equal(first.target,'2026147')
 assert.equal(D.pack(first.tickets[5]),q[5].base)
 assert.equal(D.pack(first.tickets[50]),q[50].test)
 assert.notDeepEqual(first.tickets[5],state.checked.get(first.target).tickets)
 assert.equal(JSON.stringify(db),before)
 const official=track.summary(db,track.check(db,data.initial,track.load(db)))
 assert.equal(report.settled.length,official.settled)
 assert.deepEqual(report.unpriced,official.unpriced)
 assert.deepEqual(report.missing,official.missing)
 const fake=structuredClone(data)
 fake.initial.time='2026-12-22T11:55:00Z'
 await assert.rejects(verify(db,state,fake))
})
test('自动同步仅封存新待开奖期，已开奖成绩用常规奖金，资料缺失分列',async()=>{
 const d=structuredClone(db),r=d.release13
 const first=data.initial,code='2026148',index=r.locks.findIndex(t=>t.target===first.target)
 r.locks=r.locks.slice(0,index+1);r.extras=r.extras.slice(0,index+1)
 d.draws=d.draws.filter(t=>t.code<first.target)
 d.performance=[]
 r.next=first.target;r.through=first.source
 assert.deepEqual(publish.update(d,first.time),[])
 const drawn=S.unpack(first.tickets[5].base)[0]
 d.draws.push({...drawn,date:first.expected,code:first.target})
 r.next=code;r.through=first.target
 const time='2026-12-23T03:00:00Z',expected='2026-12-24'
 r.locks.push({...r.locks[index],target:code,source:first.target,hash:'new'})
 r.extras.push({...r.extras[index],target:code,parent:'new',time,hash:'more'})
 d.frozen.locks=d.frozen.locks.filter(t=>t.target<=first.target)
 d.frozen.locks.push({expected,target:code})
 const mock={r,checked:new Map([[first.target,first],[code,{expected,source:first.target}]]),current:{target:code}}
 assert.deepEqual(publish.update(d,'2026-12-24T11:55:00Z'),[])
 assert.deepEqual((await verify(d,mock)).pending,null)
 d.performance=publish.update(d,time)
 assert.equal(d.performance.length,1)
 assert.deepEqual(publish.update(d,time),d.performance)
 delete d.frozen.prices[first.target]
 assert.deepEqual((await verify(d,mock)).unpriced,[first.target])
 d.frozen.prices[first.target]={p1m:1e7,p2m:280000}
 const a=await verify(d,mock)
 assert.equal(a.settled[0].results[5].amount,10000005)
 assert.equal(a.pending.target,code)
 const row=d.performance[0]
 for(const change of [{previous:'bad'},{time:'2026-12-24T12:00:00Z'},{parent:'bad'},{tickets:first.tickets}]){
  d.performance=[{...row,...change}]
  await assert.rejects(verify(d,mock))
  assert.throws(()=>publish.update(d,time))
 }
})
test('脚本按依赖顺序加载，同步任务使用实际发布的研究记录',()=>{
 const index=fs.readFileSync(__dirname+'/index.html','utf8')
 for(const src of ['lab/performance-data.js','lab/performance.js']){
  assert.ok(index.includes(src+'?v='+require('./versions.js')[0][0].slice(1)))
  assert.ok(index.indexOf(src)<index.indexOf('workspace.js'))
 }
 const source=fs.readFileSync(__dirname+'/sync.cjs','utf8')
 assert.ok(source.includes("require('./lab/performance-publish.cjs').update(snapshot")&&source.includes("json(performance)"))
})
