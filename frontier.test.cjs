'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const S=require('./records.js')
const {options,profile,design,relabel,limit}=require('./lab/frontier.cjs')
const {enumerate}=require('./lab/blue-exact.cjs')
const {outcomes,threshold,expected}=require('./lab/budget-math.js')
const data=JSON.parse(fs.readFileSync(__dirname+'/lab/frontier-results.js','utf8').split('=')[1])

test('各档票数、组间红球交集和条件最差奖金',()=>{
  assert.equal(data.rows.length,46)
  assert.deepEqual([data.start,data.end,data.draws],['2011070','2026144',2340])
  for(const [i,{n,variants,bound,strictBound}] of data.rows.entries()){
    assert.equal(n,i+5)
    assert.equal(bound,limit(n))
    assert.equal(strictBound,limit(n,true))
    assert.ok(strictBound<=bound&&bound<outcomes)
    assert.ok(n*5428+Math.floor(n/16)*58500<1107568)
    assert.equal(variants.even.floor,5*Math.floor(n/16))
    assert.deepEqual(Object.keys(variants),options(n))
    for(const [key,r] of Object.entries(variants)){
      const q=relabel(design(n,key),'2011070')
      assert.equal(q.length,n)
      assert.ok(q.every(S.valid))
      assert.deepEqual(r.counts,profile(n,key))
      for(const [j,t] of q.entries())for(const u of q.slice(0,j)){
        const overlap=u.red.filter(x=>t.red.includes(x)).length
        assert.ok(overlap <= (t.blue===u.blue?1:2))
      }
      assert.equal(r.floorBound,limit(n,false,r.floor/5))
      assert.ok(r.paid<=r.floorBound && r.floorBound<=bound)
      assert.ok(r.floor<=variants.even.floor && r.floor<2*n)
      assert.ok(r.profit<=r.paid&&r.paid<=bound&&r.profit<=strictBound&&r.paid<=r.hit)
      assert.deepEqual([r.first,r.second,r.top3,r.top4],[n,15*n,178*n,7873*n])
      assert.equal(r.history.cost,n*2*data.draws)
      assert.equal(r.history.net,r.history.gross-r.history.cost)
      assert.ok(r.history.profit<=r.history.paid&&r.history.paid<=r.history.hit)
    }
  }
})

test('五注 2+2+1 达到任意五注组合的回本率上界',()=>{
  const {variants,bound}=data.rows[0]
  assert.equal(bound,2*1107568+14*5*5428+58500)
  assert.equal(variants.cover.paid,bound)
  assert.equal(threshold,26824226)
  assert.equal(expected(threshold-15*100000,100000),0)
})

test('用 V16.2 独立枚举交叉核对两个端点的实际回本与盈利事件',()=>{
  for(const n of [5,50])for(const [key,r] of Object.entries(data.rows[n-5].variants)){
    const check=enumerate(relabel(design(n,key),'2011070'))
    assert.deepEqual([r.hit,r.paid,r.profit],[check.any,check.paid,check.profit])
  }
})

test('浮动奖金情景只核对两档金额完整的期次',()=>{
  const prices=require('./lab/prices.json').filter(([id])=>id>=+data.start&&id<=+data.end)
  const scores=prices.filter(([,a,b])=>a>0&&b>0).map(([,a,b])=>a+15*b)
  assert.equal(prices.length,2340)
  assert.equal(scores.length,2322)
  assert.equal(Math.max(...scores),24911200)
  assert.equal(scores.filter(v=>v>=threshold).length,0)
})
