'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const P=require('./lab/tie-policy.cjs'),D=require('./lab/fusion-data.cjs'),Q=require('./lab/value-shapes.cjs')
const S=require('./lab/tie-study.cjs'),X=require('./lab/tie-cross.cjs'),T=require('./lab/time-study.cjs')
const panels=D.panels()
const sum=a=>a.reduce((s,x)=>s+x,0)
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y)
test('同分组以无放回分布精确平均，分组退化时等于原顺序',()=>{
 assert.deepEqual(P.matches(4,2,2),[1/6,4/6,1/6])
 assert.deepEqual(P.convolve([.5,.5],[.5,.5]),[.25,.5,.25])
 assert.throws(()=>P.matches(2,1,3))
 const {d,groups}=panels[384],setup=P.prepare(d.code,groups)
 for(const k of ['red','blue'])setup[k]=setup[k].flat().map(i=>[i])
 const obs=P.observed(setup,d)
 for(const n of P.sizes){
  const a=P.expectation(obs,P.forms[n].base,d.price)
  for(const mode of P.modes)assert.deepEqual(a[mode],a.original)
 }
})
test('全同分还原单注理论概率，非蓝三红福运奖不重算',()=>{
 const {d,groups}=panels.at(-120),setup=P.prepare(d.code,groups)
 for(const k of ['red','blue'])setup[k]=[setup[k].flat()]
 const obs=P.observed(setup,{...d,code:'2026014'})
 for(const n of P.sizes)for(const q of Object.values(P.forms[n])){
  const a=P.expectation(obs,q,d.price).both
  for(const [k,count] of Object.entries({first:1,second:15,third:162,fourth:7695,fifth:137475,sixth:1043640,fu:58500*15}))
   close(a[k],count*n/Q.total)
 }
})
test('两种抽样保留各组红蓝数量，逐注奖金与旧核奖器一致',()=>{
 const next=P.generator(),next2=X.stream(),red=new Uint8Array(34)
 for(const {d,groups} of panels.slice(-180)){
  const setup=P.prepare(d.code,groups),obs=P.observed(setup,d)
  for(const fn of [()=>P.sample(obs,next,red),()=>X.draw(structuredClone(obs.bins),obs.blueBin,red,next2)]){
   const blue=fn()
   assert.ok(obs.blueBin.includes(blue))
   for(const {pos,wins} of obs.bins)assert.equal(sum(pos.map(i=>red[i])),wins)
   const actual={...d,red:Array.from(red.keys()).filter(i=>red[i]),blue,price:{...d.price,p1m:d.price.p1m??1e7}}
   for(const n of P.sizes)for(const q of Object.values(P.forms[n])){
    const a=T.settle(q,actual),b=S.score(q,red,blue,actual,obs.special)
    assert.deepEqual([a.gross,5*a.bonus,a.five,...a.counts.slice(0,2)],[b.regular,b.fu,b.five,b.first,b.second])
   }
  }
 }
})
test('动态规则只看前三段，任意一段不合格都回到原型',()=>{
 assert.throws(()=>P.select(Array(179).fill(1)))
 assert.equal(P.select([-1e6,...Array(180).fill(.01)]).arm,'test')
 for(const i of [0,60,120]){
  const a=Array(180).fill(0)
  a[0]=a[60]=a[120]=100
  a[i]=.01
  assert.equal(P.select(a).arm,'base')
 }
 const h=P.history()
 for(const {d,groups} of panels.slice(0,384))h.settle(P.prepare(d.code,groups),d)
 const before=h.choose(),{d,groups}=panels[384]
 P.prepare(d.code,groups)
 assert.deepEqual(before,h.choose())
 assert.throws(()=>h.settle(P.prepare(d.code,groups),panels[383].d))
})
test('缺失一等奖单价单列且本金不退，模拟税以整组计',()=>{
 const red=Array(34).fill(0),q=P.forms[5].base
 for(const v of q[0].red)red[v]=1
 const draw={price:{p1m:null,p2m:12000}}
 const a=S.account(),r=S.score(q,red,1,draw,false)
 assert.deepEqual([r.unknown,r.first,r.fixed],[1,1,5])
 S.update(a,r,10,0)
 assert.deepEqual([S.finish(a).net,S.finish(a).net10m],[-5,9999995])
 const b=S.account()
 S.update(b,S.score(q,red,2,draw,false),10,0)
 assert.equal(b.taxNet,12010*.8-10)
 assert.equal(S.finish(b).noMax,-10)
})
test('首期沿用原档，拒绝重复、超期、事后回填和未核奖金',()=>{
 const track=require('./lab/tie-track.cjs'),db=structuredClone(require('./cloud.json'))
 const first=require('./lab/value-forward.json')
 const records=track.check(db,first,[])
 db.release13.next=first.target
 db.release13.through=first.source
 db.draws=db.draws.filter(d=>d.code<=first.source)
 const a=track.summary(db,records)
 assert.deepEqual([a.settled,a.pending],[0,[first.target]])
 assert.throws(()=>track.append(db,records,first.time))
 const raw=first.tickets[5].base.slice(0,14).match(/../g).map(Number)
 db.draws.push({code:first.target,date:first.expected,red:raw.slice(0,6),blue:raw[6]})
 db.release13.through=first.target
 delete db.frozen.prices[first.target]
 assert.deepEqual(track.summary(db,records).unpriced,[first.target])
 db.frozen.prices[first.target]={p1m:1e7,p2m:90000}
 const b=track.summary(db,records)
 assert.equal(b.settled,1)
 assert.equal(b.results[5].base.first,1)
 assert.equal(b.results[5].base.fixedNet,-5)
 assert.throws(()=>track.append(db,records,first.time))
 assert.throws(()=>track.append(db,Array(180).fill(first),first.time))
 const l=structuredClone(first)
 l.time=first.expected+'T19:55:00+08:00'
 assert.throws(()=>track.check(db,l,[]))
})
test('后续纸面记录必须依赖当时的正式留档，漏期单列并验证前后关系',()=>{
 const track=require('./lab/tie-track.cjs'),db=structuredClone(require('./cloud.json'))
 const first=require('./lab/value-forward.json'),r=db.release13
 const i=r.locks.findIndex(l=>l.target===first.target),code='2026149',time='2026-12-25T02:00:00Z'
 r.locks=r.locks.slice(0,i+1);r.extras=r.extras.slice(0,i+1)
 r.locks.push({...r.locks[i],target:code,source:'2026148',hash:'fixture'})
 r.extras.push({...r.extras[i],target:code,parent:'fixture',time,hash:'extra'})
 db.frozen.locks=db.frozen.locks.filter(x=>x.target<=first.target)
 db.frozen.locks.push({target:code,expected:'2026-12-27'})
 db.draws=db.draws.filter(d=>d.code<first.target)
 const draw={date:first.expected,red:[1,2,3,4,5,6],blue:1}
 db.draws.push({...draw,code:first.target},{...draw,code:'2026148',date:'2026-12-24'})
 r.next=code;r.through='2026148'
 const next=track.append(db,[first],time)
 const valid=track.check(db,first,[next])
 const state=track.summary(db,valid)
 assert.deepEqual([state.pending,state.missing],[[code],['2026148']])
 assert.throws(()=>track.check(db,first,[{...next,previous:'forged'}]))
 assert.throws(()=>track.append(db,[first],'2026-12-27T12:01:00Z'))
})
test('独立大样本保留原始统计及运行边界',()=>{
 assert.equal(D.digest(D.read('tie-cross.json')),'8f0183eb9a4e9f7d33bb686ac43e720942b93ea21c0ea9ba1dc5d21749dbde3b')
 const results=require('./lab/tie-cross.json')
 for(const n of P.sizes)for(const k of P.arms){
  const a=results[n][k]
  assert.equal(a.paths,10000)
  assert.ok(a.positive>=a.afterTax&&a.positive>=a.withoutMax&&a.positive>=a.fixedPositive)
 }
})
