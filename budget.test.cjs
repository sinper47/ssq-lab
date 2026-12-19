'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {combine,expected,threshold,counts,chances} = require('./lab/budget-math.js')
const {candidates,empty,accumulate,select} = require('./lab/budget-study.cjs')
const {settle} = require('./lab/time-study.cjs')
const S = require('./records.js')
const lock = require('./lab/width-lock.json')
const read = name=>JSON.parse(fs.readFileSync(__dirname+'/lab/'+name+'-results.js','utf8').split('=')[1])
const blocks = read('budget')
const baseline = read('time')
const all = combine(blocks)

test('46 档预算都保留六红，双蓝优先满足严格盈利门槛',()=>{
  const q = S.unpack(lock.groups.slice(0,5).join(''))
  const make = candidates(lock.target,q,Array(180).fill(9),15)
  for (let n=5;n<=50;n++) {
    const versions = make(n)
    for (const tickets of Object.values(versions)) {
      assert.equal(tickets.length,n)
      assert.ok(tickets.every(t=>S.valid(t)))
      assert.deepEqual(tickets.map(t=>t.red),versions.D.map(t=>t.red))
    }
    assert.equal(new Set(versions.F.map(t=>t.blue)).size,Math.floor(3*Math.min(n,16)/4))
    const need = Math.floor(2*n/5)+1
    assert.equal(versions.P.filter(t=>t.blue===9).length,need)
    assert.equal(versions.Q.filter(t=>t.blue===1).length,Math.min(n-need,need))
    assert.equal(new Set(versions.H.map(t=>t.blue)).size,Math.min(n,16))
  }
})

test('同一期同奖级去重，回本包含持平，盈利排除持平',()=>{
  const d = {red:[1,2,3,4,5,6],blue:1,code:'2026010'}
  const a = empty()
  const q = [1,1,2,3,4].map(blue=>({red:[7,8,9,10,11,12],blue}))
  accumulate(a,settle(q,d))
  assert.deepEqual([a.hit,a.paid,a.profit,a.prizes[5],a.periods[5]],[1,1,0,2,1])
  accumulate(a,settle([q[0],q[1],q[0],q[2],q[3]],d))
  assert.deepEqual([a.hit,a.paid,a.profit,a.prizes[5],a.periods[5]],[2,2,1,5,2])
})

test('V16.0 基线按期对齐，分段切换只看上一段的同额奖金',()=>{
  assert.equal(blocks.length,13)
  for(const [i,b] of blocks.entries()){
    const ref=baseline.blocks[i]
    assert.deepEqual([b.n,b.start,b.end],[ref.n,ref.start,ref.end])
    for(const id of ['D5','D10','D16','D25','D50','J3','T6']){
      const t=ref.data[id==='D5'?'V9.4':id]
      for(const k of ['hit','five','paid','profit','prizes','gross','bonus']) assert.deepEqual(b.rows[id][k],t[k])
    }
    for(let n=5;n<=50;n++){
      const key=select(blocks[i-1]?.rows,n)
      assert.equal(key,b.picks[n])
      assert.deepEqual(b.rows['W'+n],b.rows[key+n])
    }
  }
  assert.equal(all.length,370)
  assert.ok(all.every(r=>r.n===2340 && r.cost===r.n*r.size*2 && r.net===r.gross-r.cost &&
    r.profit<=r.paid && r.paid<=r.hit && r.periods.every((v,i)=>v<=r.hit&&v<=r.prizes[i])))
  assert.equal(Math.max(...all.map(r=>r.net)),-8815)
  assert.equal(all.find(r=>r.id==='W5').positive,3)
  assert.equal(all.find(r=>r.id==='P49').profit,336)
  assert.equal(combine(blocks.slice(-2)).find(r=>r.id==='W5').net,-2520)
})

test('按组合数核对常规奖期望及浮动奖平衡点',()=>{
  assert.deepEqual(counts,[1,15,162,7695,137475,1043640])
  assert.equal(threshold,26824226)
  assert.equal(expected(25324226,100000),0)
  assert.ok(Math.abs(chances(50,2340).anyEver-0.10025081633)<1e-10)
  assert.equal(chances(5,1).first,5/17721088)
})

test('分段奖金差的双侧符号翻转与报告一致',()=>{
  for(const [left,right,p] of [['W5','D5',0.1621],['H50','R50',0.7007],['P50','Q50',0.4082]]) {
    const differences=blocks.map(b=>b.rows[left].gross-b.rows[right].gross)
    const observed=Math.abs(differences.reduce((a,b)=>a+b))
    const sums=differences.reduce((a,d)=>a.flatMap(x=>[x+d,x-d]),[0])
    const extreme=sums.filter(v=>Math.abs(v)>=observed).length
    assert.equal((extreme/sums.length).toFixed(4),p.toFixed(4))
  }
})

test('重建 V16.1 原 278 项，核对冻结的全部区间、奖级及实际奖金',()=>{
  const prior=structuredClone(blocks)
  for (const b of prior) for (const [id,row] of Object.entries(b.rows)) {
    if (/^[FG]/.test(id)) delete b.rows[id]
    for (const key of ['blueHit','bluePaid','blueProfit','blueGross']) delete row[key]
  }
  const hash=require('node:crypto').createHash('sha256').update('const SSQBudget='+JSON.stringify(prior)+'\n')
  assert.equal(hash.digest('hex'),'d72acaa5f382288ad211bcb6dff4b5f7840a47c857513421281dd763321ccad4')
})

test('16 蓝等权后同红方案净额一致，逐段比较也成立',()=>{
  for(const b of blocks) for(let n=5;n<=50;n++){
    const t=b.rows['D'+n]
    for(const k of 'DHRPQWFG'){
      const row=b.rows[k+n]
      assert.equal(row.blueGross,t.blueGross)
      assert.ok(row.blueProfit<=row.bluePaid && row.bluePaid<=row.blueHit && row.blueHit<=16*b.n)
    }
    for(const [a,c] of ['HR','PQ','FG']) {
      for(const field of ['blueHit','bluePaid','blueProfit']) assert.equal(b.rows[a+n][field],b.rows[c+n][field])
    }
  }
  assert.ok(all.every(t=>t.net<0 && t.blueNet<0))
})

test('逐蓝核奖涵盖六档，缺浮动奖时停止',()=>{
  const {blueCheck}=require('./lab/blue-check.cjs')
  const draw={code:'2011070',red:[1,2,3,4,5,6],blue:7,price:{p1m:6000000,p2m:100000}}
  const q=Array.from({length:7},(_,i)=>({
    red:Array.from({length:6},(_,j)=>j<i?j+1:10+j),blue:i+1
  }))
  assert.deepEqual(blueCheck(q,draw),Array.from({length:16},(_,i)=>settle(q,{...draw,blue:i+1}).gross))
  assert.throws(()=>blueCheck(q,{...draw,price:{}}))
})

test('独立均匀枚举满足五注解析命中数，交叉核对原始五注和 50 注枚举',()=>{
  const exact=JSON.parse(fs.readFileSync(__dirname+'/lab/blue-exact.js','utf8').split('=')[1])
  assert.equal(exact.five.length,7)
  for (const t of exact.five){
    const m=t.label.split('+').length
    assert.equal(t.any,m*1107568+(16-m)*5*5428)
  }
  const width=require('./lab/width.cjs')
  const {panels,national}=require('./lab/time-study.cjs')
  const first=panels(national())[384]
  assert.equal(first.d.code,exact.code)
  const ref=width.enumerate(width.expand(first.d.code,first.groups[0]))
  for (const [row,base] of [[exact.five.at(-1),ref[0]],[exact.fifty[0],ref.at(-1)]]) {
    for(const k of ['any','paid','profit']) assert.equal(row[k],base[k])
  }
})
