'use strict'
const assert = require('node:assert/strict')
const { national, panels, settle } = require('./time-study.cjs')
const { expand } = require('./width.cjs')
const plan = require('./time-plan.json')
const balls = Array.from({length:16}, (_,i)=>i+1)

function rank(history) {
  assert.equal(history.length, 180)
  const counts = Array(17).fill(0)
  for (const b of history) counts[b]++
  return balls.slice().sort((a,b)=>counts[b]-counts[a] || a-b)
}

function assign(tickets, order) {
  assert.equal(tickets.length, 50)
  assert.deepEqual(order.slice().sort((a,b)=>a-b), balls)
  // Keep the first five distinct. Allocate the other 34 slots after full coverage.
  const blues = order.concat(Array(20).fill(order[0]), Array(14).fill(order[1]))
  return tickets.map(({red},i)=>({red, blue:blues[i]}))
}

function summarize(rows, name, control) {
  const total = {hit:0,paid:0,profit:0,five:0,first:0,second:0,cost:0,gross:0,bonus:0}
  const delta = []
  for (const [i,row] of rows.entries()) {
    const t = row[name]
    for (const k of ['hit','five','cost','gross','bonus']) total[k]+=t[k]
    total.first+=Number(t.top===1)
    total.second+=Number(t.top===2)
    total.paid+=Number(t.gross>=t.cost)
    total.profit+=Number(t.gross>t.cost)
    const metric = r=>r.cost===10 ? r.hit : Number(r.gross>=r.cost)
    if (i%plan.size===0) delta.push(0)
    delta[delta.length-1]+=metric(t)-metric(row[control])
  }
  return {...total,delta}
}

function run() {
  const data = panels(national())
  const rows = []
  for (let i=plan.warmup;i<data.length;i++) {
    const {d,groups} = data[i]
    const base = expand(d.code,groups[0])
    const hot = assign(base,rank(data.slice(i-180,i).map(r=>r.d.blue)))
    const shift = rows.length%16
    const cycle = assign(base,balls.slice(shift).concat(balls.slice(0,shift)))
    const tickets = {V94:groups[0],J3:groups[plan.base.indexOf('J3')],
      H5:hot.slice(0,5),R5:cycle.slice(0,5),D50:base,H50:hot,R50:cycle}
    rows.push(Object.fromEntries(Object.entries(tickets).map(([k,q])=>[k,settle(q,d)])))
  }
  return Object.fromEntries(Object.keys(rows[0]).map(k=>[k,summarize(rows,k,k.endsWith('50')?'D50':'V94')]))
}

module.exports = {rank,assign,run}
if (require.main===module) console.log(JSON.stringify(run()))
