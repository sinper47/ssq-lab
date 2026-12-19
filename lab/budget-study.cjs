'use strict'
// Historical only. Reuse V16.0 issue alignment, locked ticket order and prize rules.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const T = require('./time-study.cjs')
const plan = require('./time-plan.json')
const {reserve,record} = require('./blue-check.cjs')
const {expand} = require('./width.cjs')
const {rank,assign} = require('./blue-budget.cjs')
const sizes = Array.from({length:46},(_,i)=>i+5)
const fixed = ['D','H','R','P','Q'] // W's original candidate pool stays frozen.
const methods = [...fixed,'F','G']

function split(tickets, order, n) {
  // Each targeted blue needs m six-tier wins to strictly exceed the stake.
  // At n=5 only the first can have m. Spread any leftover tickets.
  const m = Math.floor(2*n/5)+1
  return tickets.slice(0,n).map(({red},i)=>({
    red, blue:order[i<m ? 0 : i<2*m ? 1 : 2+i-2*m]
  }))
}

function candidates(code, base, history, index) {
  const tickets = expand(code,base)
  const hot = rank(history)
  const cycle = Array.from({length:16},(_,i)=>(index+i)%16+1)
  const h = assign(tickets,hot), r = assign(tickets,cycle)
  return n=>({
    D:tickets.slice(0,n), H:h.slice(0,n), R:r.slice(0,n),
    P:split(tickets,hot,n), Q:split(tickets,cycle,n),
    F:reserve(tickets,hot,n), G:reserve(tickets,cycle,n)
  })
}

function empty() {
  return {hit:0,paid:0,profit:0,five:0,gross:0,bonus:0,
    blueHit:0,bluePaid:0,blueProfit:0,blueGross:0,
    periods:Array(6).fill(0),prizes:Array(6).fill(0)}
}

function accumulate(a,t) {
  for (const k of ['hit','five','gross','bonus']) a[k]+=t[k]
  a.paid+=Number(t.gross>=t.cost)
  a.profit+=Number(t.gross>t.cost)
  t.counts.forEach((v,k)=>{
    a.periods[k]+=Number(v>0)
    a.prizes[k]+=v
  })
}

function evaluate(row,tickets,draw) {
  const actual=T.settle(tickets,draw)
  accumulate(row,actual)
  record(row,tickets,draw,actual)
}

function select(previous,n) {
  if (!previous) return 'D'
  return fixed.reduce((best,key)=>previous[key+n].gross>previous[best+n].gross ? key : best)
}

function generate() {
  const data = T.panels(T.national())
  const csv = fs.readFileSync(__dirname+'/time-ledger.csv','utf8')
  const reference = JSON.parse(fs.readFileSync(__dirname+'/time-results.js','utf8').split('=')[1])
  assert.equal(createHash('sha256').update(csv).digest('hex'),reference.sha)
  const ledger = csv.trim().split('\n').slice(1).map(line=>line.split(','))
  const blocks = []
  for (let offset=0;offset<ledger.length;offset+=plan.size) {
    const first = plan.warmup+offset
    const rows = {J3:empty(),T6:empty()}
    const picks = {}
    for (const n of sizes) {
      for (const key of methods) rows[key+n]=empty()
      picks[n]=select(blocks.at(-1)?.rows,n)
    }
    for (let j=0;j<plan.size;j++) {
      const i = first+j
      const {d,groups} = data[i]
      const [code,,,arm] = ledger[offset+j]
      assert.equal(code,d.code)
      const make = candidates(code,groups[0],data.slice(i-180,i).map(r=>r.d.blue),offset+j)
      for (const n of sizes) {
        const q = make(n)
        for (const key of methods) evaluate(rows[key+n],q[key],d)
      }
      for (const [id,name] of [['J3','J3'],['T6',arm]]) {
        evaluate(rows[id],groups[plan.base.indexOf(name)],d)
      }
    }
    // W repeats one preselected policy throughout the next 180 draws.
    for (const n of sizes) rows['W'+n]=rows[picks[n]+n]
    blocks.push({start:data[first].d.code,end:data[first+plan.size-1].d.code,n:plan.size,picks,rows})
  }
  assert.equal(blocks.length,plan.blocks)
  return blocks
}

if (require.main===module) {
  const result = 'const SSQBudget='+JSON.stringify(generate())+'\n'
  const path = __dirname+'/budget-results.js'
  if (process.argv.includes('--write')) fs.writeFileSync(path,result)
  else assert.ok(fs.readFileSync(path,'utf8')===result,'预算复算与存档不一致')
  console.log('预算回放通过 · 13 × 180 期 · 46 档注数 · 8 种配蓝策略及两套五注对照 · 每期核对 16 蓝')
}
module.exports={candidates,accumulate,empty,select,generate}
