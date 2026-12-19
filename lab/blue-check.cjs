'use strict'
const assert = require('node:assert/strict')
const S = require('../records.js')

// Reserve a single ticket per distinct blue first. Concentrate the remaining
// slots on rank 1 up to the strict-profit threshold, then rank 2.
function reserve(tickets, order, n) {
  const distinct = Math.floor(3*Math.min(n,16)/4)
  const first = Math.min(Math.floor(2*n/5)+1, n-distinct+1)
  const second = n-first-distinct+2
  return tickets.slice(0,n).map(({red},i)=>({
    red, blue:order[i<first ? 0 : i<first+second ? 1 : i-first-second+2]
  }))
}

// Condition on the observed red draw and the already chosen portfolio.
// Each ticket earns its missed-blue value on 15 outcomes, and upgrades on one.
function blueCheck(tickets, draw) {
  const totals = Array(16).fill(0)
  let base=0
  for (const t of tickets) {
    const {red}=S.score(t,draw)
    const miss=S.unit([0,0,0,0,5,4,2][red],draw.price)
    const hit=S.unit([6,6,6,5,4,3,1][red],draw.price)
    assert.ok(miss!==null && hit!==null,'浮动奖资料不足 '+draw.code)
    base+=miss
    totals[t.blue-1]+=hit-miss
  }
  return totals.map(delta=>base+delta)
}
function record(row,tickets,draw,actual) {
  const totals=blueCheck(tickets,draw)
  assert.equal(totals[draw.blue-1],actual.gross)
  for (const gross of totals) {
    row.blueHit+=Number(gross>0)
    row.bluePaid+=Number(gross>=actual.cost)
    row.blueProfit+=Number(gross>actual.cost)
    row.blueGross+=gross
  }
}
module.exports={reserve,blueCheck,record}
