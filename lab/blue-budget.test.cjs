'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {rank,assign,run} = require('./blue-budget.cjs')

test('频次排序、并列顺序和蓝球分配',()=>{
  const order = rank(Array(180).fill(16))
  assert.deepEqual(order.slice(0,5),[16,1,2,3,4])
  const input = Array.from({length:50},(_,red)=>({red,blue:1}))
  const out = assign(input,order)
  assert.deepEqual(out.map(t=>t.red),input.map(t=>t.red))
  assert.deepEqual(order.map(b=>out.filter(t=>t.blue===b).length),[21,15,...Array(14).fill(1)])
  assert.equal(input[0].blue,1)
})

test('同期开奖复算及预算约束',()=>{
  const a = run()
  assert.deepEqual([a.V94.hit,a.J3.hit,a.D50.paid],[789,822,46])
  assert.deepEqual([a.H5.hit,a.H50.paid,a.R50.paid],[838,196,182])
  for(const k of ['H5','R5','H50','R50']){
    const wide = k.endsWith('50')
    const ref = wide?a.D50:a.V94
    assert.equal(a[k].cost,ref.cost)
    assert.equal(a[k].five,ref.five)
    assert.equal(a[k].first+a[k].second,ref.first+ref.second)
    if(wide) assert.equal(a[k].hit,2340)
  }
})
