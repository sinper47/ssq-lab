'use strict'
const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs')
const crypto=require('node:crypto')
const W=require('./lab/width.cjs'),S=require('./records.js')
const T=require('./lab/time-study.cjs'), {maxShift,elementary}=require('./lab/time-stat.cjs')
const file=k=>fs.readFileSync(__dirname+'/lab/'+k,'utf8')
const result=JSON.parse(file('time-results.js').split('=')[1])
test('one fixed five-ticket set, all 16 blues from ticket 16, no merged five-red neighborhoods',()=>{
  const lock=require('./lab/width-lock.json')
  const prefix=S.unpack(lock.groups.slice(0,5).join(''))
  const all=W.expand(lock.target,prefix)
  assert.deepEqual(all.map(W.pack),lock.groups)
  assert.deepEqual(all.slice(0,5),prefix)
  assert.equal(new Set(all.slice(0,16).map(t=>t.blue)).size,16)
  assert.ok(all.every((t,i)=>all.slice(0,i).every(o=>o.red.filter(v=>t.red.includes(v)).length<4)))
  assert.ok(file('time.js').includes(crypto.createHash('sha256').update(file('width-lock.json')).digest('hex')))
  assert.throws(()=>W.expand(lock.target,prefix.concat(prefix)))
  assert.throws(()=>W.expand(lock.target,prefix.map(t=>({...t,blue:1}))))
})
test('ranking is unchanged if current or future market observations are hidden',()=>{
  const features=T.national().slice(817).map(t=>t.x)
  const history=Array.from({length:500},(_,i)=>Array.from({length:8},(_,j)=>({points:(i+j*i)%13,hit:+((i+j)%4===0)})))
  assert.deepEqual(T.choose(features,history),T.choose(features.slice(0,history.length),history))
  const second=features.slice()
  second.fill([Infinity,NaN],history.length)
  assert.deepEqual(T.choose(second,history),T.choose(features,history))
})
test('one first and second, all four fixed tiers and special prize boundary',()=>{
  const q=S.parse('01 02 03 04 05 06 01\n01 02 03 04 05 06 02\n01 02 03 04 05 07 01\n01 02 03 04 05 07 02\n01 02 03 04 08 09 02\n01 02 07 08 09 10 01\n01 02 03 07 08 09 02')
  const d={code:'2026075',red:[1,2,3,4,5,6],blue:1,price:{p1m:1000000,p2m:10000}}
  const a=T.settle(q,d)
  assert.equal(a.levels,'1234560')
  assert.equal(a.gross,1013215)
  assert.equal(a.bonus,1)
  for(const code of ['2026076','2026013'])assert.equal(T.settle(q,{...d,code}).bonus,0)
  assert.throws(()=>T.settle(q,{...d,price:{}}))
})
test('rolling maximum matches direct boundary counts and red set law is normalized',()=>{
  const x=Array.from({length:720},(_,i)=>i<360?[0,1,2,3,4,5,33]:[6,7,8,9,10,11,34])
  const [r,b]=maxShift(x)
  assert.deepEqual(r,{i:360,score:12*360,w:360})
  assert.deepEqual(b,{i:360,score:2*360,w:360})
  assert.equal(elementary(Array(33).fill(1),6),1107568)
  assert.equal(elementary([2,3,4],2),26)
})
test('no duplication across windows, amount and full-period statistics reconcile',()=>{
  assert.equal(result.blocks.length,13)
  assert.equal(result.all.n,2340)
  assert.equal(result.bonus.n,62)
  for (const [name,t] of Object.entries(result.all.data)){
    for (const k of ['hit','cost','gross','paid','five','net','top4','top3','profit','bonus']){
      assert.equal(result.blocks.reduce((s,b)=>s+b.data[name][k],0),t[k])
    }
    assert.equal(t.net,t.gross-t.cost)
    assert.ok(t.profit<=t.paid&&t.paid<=t.hit)
  }
  for(const v of result.exact){
    assert.equal(v.first,v.size);assert.equal(v.second,15*v.size)
    assert.ok(v.profit<=v.paid&&v.paid<=v.any)
  }
  for(const k of ['D16','D25','D50','T50'])assert.equal(result.all.data[k].hit,result.all.n)
  assert.equal(result.all.data.D50.five,result.all.data.C50.five)
})
