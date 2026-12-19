'use strict'
const fs = require('node:fs')
const assert = require('node:assert/strict')
const T = require('./time-study.cjs')
const {candidates} = require('./budget-study.cjs')
const {warmup} = require('./time-plan.json')
const {outcomes} = require('./budget-math.js')

// The original width.cjs is frozen by the prospective lock. Here we count
// only threshold events for arbitrary blue partitions and ticket counts.
function enumerate(q) {
  const masks=q.map(t=>Uint8Array.from({length:34},(_,j)=>+t.red.includes(j)))
  const blues=q.map(t=>t.blue-1), extra=new Int32Array(16)
  const cost=2*q.length
  // Six reds: assume either floating award exceeds cost. No payout estimate.
  const miss=[0,0,0,0,10,200,cost+1], hit=[5,5,5,10,200,3000,cost+1]
  let total=0, any=0, paid=0, profit=0, deepLoss=0
  for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
  for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++) {
    extra.fill(0)
    let base=0
    for(let i=0;i<q.length;i++) {
      const m=masks[i], r=m[a]+m[b]+m[c]+m[d]+m[e]+m[f]
      base+=miss[r]
      extra[blues[i]]+=hit[r]-miss[r]
    }
    for(let k=0;k<16;k++) {
      const gross=base+extra[k]
      any+=Number(gross>0)
      paid+=Number(gross>=cost)
      profit+=Number(gross>cost)
      deepLoss+=Number(2*gross<=cost)
    }
    total+=16
  }
  assert.equal(total,outcomes)
  return {any,paid,profit,deepLoss}
}

function partitions(n,max=n) {
  if (!n) return [[]]
  const result=[]
  for (let i=Math.min(max,n);i>=1;i--) {
    for (const tail of partitions(n-i,i)) result.push([i,...tail])
  }
  return result
}

function generate() {
  const data=T.panels(T.national())
  const {d,groups}=data[warmup]
  const make=candidates(d.code,groups[0],data.slice(warmup-180,warmup).map(t=>t.d.blue),0)
  const five=partitions(5).map(parts=>{
    // One fixed assignment per partition; no search over red permutations.
    const order=parts.flatMap((length,i)=>Array(length).fill(i+1))
    const tickets=groups[0].map(({red},i)=>({red,blue:order[i]}))
    return {label:parts.join('+'),...enumerate(tickets)}
  })
  const q=make(50)
  const fifty=['D','H','F','P'].map(key=>({label:key+'50',...enumerate(q[key])}))
  return {code:d.code,five,fifty}
}

if (require.main===module) {
  const result='const BlueExact='+JSON.stringify(generate())+'\n'
  const path=__dirname+'/blue-exact.js'
  if (process.argv.includes('--write')) fs.writeFileSync(path,result)
  else assert.equal(fs.readFileSync(path,'utf8'),result)
  console.log('蓝球分配枚举通过 · 11 组 × 17,721,088 种结果')
}
module.exports={enumerate,partitions}
