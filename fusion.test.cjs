'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test')
const db=require('./cloud.json'),F=require('./lab/fusion.js'),S=require('./records.js'),W=require('./lab/width.cjs')
const H=require('./lab/horizon.cjs'),Z=require('./lab/frontier.cjs'),{fusionTrack,fusionWidth}=require('./lab/fusion-track.js')
const lock=require('./lab/fusion-lock.json'),plan=require('./lab/fusion-data.cjs')
const ids=['study','c2'].map(x=>JSON.parse(fs.readFileSync(__dirname+'/lab/'+x+'.js','utf8').split('=')[1]).lock)
test('dynamic ranking uses no current result or mutated bank',()=>{
 const banks=F.initial(),groups=F.current(db,2,S),copy=structuredClone({banks,groups})
 const a=F.rank(lock.start,groups,banks)
 const x=F.update(banks,groups,db.draws[0]),y=F.update(banks,groups,db.draws[1])
 assert.notDeepEqual(x.next,y.next)
 assert.deepEqual(a,F.rank(lock.start,groups,banks))
 assert.deepEqual({banks,groups},copy)
 assert.deepEqual([new Set(a.red).size,new Set(a.blue).size],[33,16])
 assert.throws(()=>F.rank(lock.start,groups.slice(1),banks))
 assert.throws(()=>F.mix([[],[]]))
})
test('identical designs match previous coverage, reference D50 matches at both endpoints',()=>{
 for(const n of [5,50])for(const key of Z.options(n))assert.deepEqual(F.shape(n,key),Z.design(n,key))
 const q=S.unpack(db.release13.locks[1].groups[0])
 assert.deepEqual(fusionWidth('2026146',q,S).map(W.pack),require('./lab/width-lock.json').groups)
 assert.deepEqual(fusionWidth('2026147',q,S),W.expand('2026147',q))
})
test('streak and cumulative payout match exhaustive two-outcome examples',()=>{
 assert.equal(H.streak(.5,3,2),3/8)
 assert.equal(H.streak(1),0);assert.equal(H.streak(0),1)
 const m=17721088/2
 for(const high of [false,true])assert.equal(H.cumulative([[0,0,m],[2,0,m]],5,high,3),.5)
 const top=[[0,0,m],[0,1,m]]
 assert.equal(H.cumulative(top,10,false,3),0)
 assert.equal(H.cumulative(top,10,true,3),7/8)
})
test('forward simulation rejects gaps, late seals and substitutions; top prize stays pending',async()=>{
 const s=await S.verify(db,...ids)
 fusionTrack(db,s,S,F,lock)
 const d=structuredClone(db),state={...s,r:{next:lock.start}}
 d.release13.locks=d.release13.locks.slice(0,3)
 d.draws=d.draws.filter(t=>t.code<lock.start)
 const a=fusionTrack(d,state,S,F,lock)
 assert.equal(a.pairs.length,0)
 const p=a.pending.tickets
 for(const n of [5,50])assert.equal(plan.pack(p[n].dynamic),lock.tickets[n])
 for(const bad of [{limit:179},{parent:'x'},{time:lock.expected+'T19:55:00+08:00'},{tickets:{5:'x'}}])
  assert.throws(()=>fusionTrack(d,state,S,F,{...lock,...bad}))
 d.draws.push({code:lock.start,date:lock.expected,...p[50].dynamic[0]})
 delete d.frozen.prices[lock.start]
 state.r.next=null
 const b=fusionTrack(d,state,S,F,lock)
 assert.equal(b.pairs.length,1);assert.equal(b.pending,null)
 assert.equal(b.pairs[0][50].dynamic.net,null)
 assert.equal(b.pairs[0][50].dynamic.counts[1],1)
 assert.equal(b.pairs[0][5].dynamic.stake,10)
 assert.equal(b.pairs[0][50].base.stake,100)
 d.release13.locks[2].source='2026145'
 assert.throws(()=>fusionTrack(d,state,S,F,lock))
})
test('the published workspace renders both fusion budgets with helpers in their real scope',()=>{
 const vm=require('node:vm'),read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
 const events={},nodes={},document={
  addEventListener:(name,fn)=>{events[name]=fn},
  getElementById:id=>nodes[id]??={dataset:{},classList:{toggle(){}},addEventListener(){},setAttribute(){}},
  documentElement:{dataset:{}},querySelector(){return null}
 }
 const window={scrollTo(){},addEventListener(){}}
 window.parent=window
 const ctx=vm.createContext({document,window,location:{hash:'#fusion'},setInterval(){},AbortSignal,
  fetch:()=>new Promise(()=>{}),SSQ:S})
 for(const [,src] of read('index.html').matchAll(/<script defer src="([^"?]+)(?:\?[^"]*)?"><\/script>/g)){
  if(src.startsWith('lab/fusion')||src==='workspace.js'||src==='versions.js')
   vm.runInContext(read(src),ctx,{filename:src})
 }
 const choose=key=>events.click({target:{closest:selector=>selector==='[data-do]'?{dataset:{do:key}}:null}})
 assert.match(nodes.page.innerHTML,/14\.97%/)
 assert.match(nodes.page.innerHTML,/0\.82% ～ 0\.90%/)
 choose('budget167-50')
 assert.match(nodes.page.innerHTML,/7\.83%/)
 assert.match(nodes.page.innerHTML,/173,710 元/)
 choose('period167-0')
 assert.match(nodes.page.innerHTML,/2011070 至 2012096/)
 choose('period167-recent')
 assert.match(nodes.page.innerHTML,/24,940 元/)
})
