'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const T = require('./time-study.cjs')
const W = require('./width.cjs')
const plan = require('./time-plan.json')
const {outcomes} = require('./budget-math.js')
const reds = outcomes/16
const seq = n=>Array.from({length:n},(_,i)=>i)
const methods = ['even','cover','surplus']

// For one winning blue, k matching tickets already yield k units of 5 yuan.
// Count 5+ reds or 4+blue first. Bound the remaining events by the number
// of extra 5-yuan units, capping a two-unit award at the outstanding need.
function limit(n, strict=false, minimum=0) {
  assert.ok(Number.isInteger(minimum) && minimum>=0 && 16*minimum<=n)
  assert.ok(Number.isInteger(n) && n>=5 && n<=50)
  const target=Math.ceil((2*n+Number(strict))/5)
  const upper=seq(n+1).map(k=>{
    const d=target-k
    if (d<=0) return reds
    const big=n*163+k*5265
    const units=k*58500+(n-k)*5265*Math.min(2,d)
    return Math.min(reds,big+Math.floor(units/d))
  })
  let best=[0]
  for(let b=0;b<16;b++){
    best=seq(n+1).map(t=>Math.max(...best.slice(0,Math.max(0,t+1-minimum)).map((v,i)=>v+upper[t-i])))
  }
  return best[n]
}

function profile(n,method) {
  if (method==='even') return seq(16).map(i=>Math.floor((n+15-i)/16)).filter(Boolean)
  if (method==='floor5'||method==='floor10') {
    const minimum=method==='floor5'?1:2
    assert.ok(16*minimum<=n)
    const first=Math.min(Math.ceil(2*n/5),n-15*minimum)
    return [first,n-14*minimum-first,...Array(14).fill(minimum)]
  }
  assert.ok(['cover','surplus'].includes(method))
  const m=Math.ceil((2*n+Number(method==='surplus'))/5)
  return [m,Math.min(m,n-m),...Array(Math.max(0,n-2*m)).fill(1)]
}

// A (31,6,1) difference set. Translates of one sign share one red.
// Opposite signs share at most two. Keep each blue group within one sign.
function design(n,method) {
  const used=[0,0], q=[]
  for (const [i,count] of profile(n,method).entries()) {
    const side=Number(used[0]>used[1])
    for(let k=0;k<count;k++){
      const shift=used[side]++
      assert.ok(shift<31)
      const red=n===5 ? seq(6).map(j=>6*q.length+j+1) :
        [0,1,3,8,12,18].map(x=>1+(shift+(side?-x:x)+31)%31).sort((a,b)=>a-b)
      q.push({red,blue:i+1})
    }
  }
  return q
}

// Hold the incidence structure fixed. Rotate number labels reproducibly
// using only the target issue number, never current draw values.
function names(code,n,salt) {
  const a=seq(n).map(i=>i+1)
  let seed=(Number(code)^salt)>>>0
  for(let i=n-1;i>0;i--){
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5
    const j=Math.floor((seed>>>0)/4294967296*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
function relabel(q,code) {
  const red=names(code,33,0x312eee63), blue=names(code,16,0x51a09fb2)
  return q.map(t=>({red:t.red.map(x=>red[x-1]).sort((a,b)=>a-b),blue:blue[t.blue-1]}))
}

function replay(q,data) {
  const results=data.map(({d})=>T.settle(relabel(q,d.code),d))
  const count=fn=>results.filter(fn).length
  const cost=q.length*2*results.length
  const gross=results.reduce((sum,r)=>sum+r.gross,0)
  return {hit:count(r=>r.hit),paid:count(r=>r.gross>=r.cost),profit:count(r=>r.gross>r.cost),
    five:count(r=>r.five),top4:count(r=>r.top&&r.top<=4),top3:count(r=>r.top&&r.top<=3),
    tiers:seq(6).map(i=>count(r=>r.counts[i])),cost,gross,net:gross-cost}
}

// Only threshold counts. Any floating award is assumed to exceed the stake.
// A match of 5+ reds always pays >100, so we may skip the blue loop there.
function exact(q) {
  const n=q.length, masks=q.map(t=>Uint8Array.from({length:34},(_,i)=>+t.red.includes(i)))
  const blues=q.map(t=>t.blue-1), freq=new Uint8Array(16), add=new Uint8Array(16)
  for(const i of blues) freq[i]++
  const floor=Math.min(...freq)*5, cost=2*n
  let total=0, hit=0, paid=0, profit=0, top4=0, top3=0, six=0, worst=Infinity
  for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
  for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
    let base=0, near=-1
    add.fill(0)
    for(let i=0;i<n;i++) {
      const m=masks[i], r=m[a]+m[b]+m[c]+m[d]+m[e]+m[f]
      if (r<3) continue
      if (r>=5) { near=r; break }
      if (r===4) { base+=2; add[blues[i]]+=37 }
      else add[blues[i]]++
    }
    total+=16
    if (near>0) {
      top4+=16; top3+=near===6?16:1; six+=Number(near===6)
      hit+=16; paid+=16; profit+=16
      continue
    }
    for(let j=0;j<16;j++){
      const v=5*(base+freq[j]+add[j])
      hit+=Number(v>0)
      paid+=Number(v>=cost)
      profit+=Number(v>cost)
      top4+=Number(add[j]>=37)
      worst=Math.min(worst,v)
    }
  }
  assert.equal(total,outcomes)
  assert.equal(floor,worst)
  return {floor,hit,paid,profit,top4,top3,first:six,second:15*six}
}

function options(n) {
  return [...methods,...(n>=16?['floor5']:[]),...(n>=32?['floor10']:[])]
}

function generate() {
  const data=T.panels(T.national()).slice(plan.warmup)
  const {groups,d}=data[0]
  const baseline=W.enumerate(W.expand(d.code,groups[0]))
  const rows=seq(46).map(i=>{
    const n=i+5, bound=limit(n), strictBound=limit(n,true)
    const variants={}
    for(const name of options(n)) {
      const q=design(n,name)
      const t=exact(q)
      assert.deepEqual([t.top4,t.top3,t.first,t.second],[7873*n,178*n,n,15*n])
      assert.ok(t.paid<=bound && t.profit<=strictBound)
      const floorBound=limit(n,false,t.floor/5)
      assert.ok(t.paid<=floorBound)
      variants[name]={...t,floorBound,counts:profile(n,name),history:replay(q,data)}
    }
    return {n,bound,strictBound,variants}
  })
  return {start:d.code,end:data.at(-1).d.code,draws:data.length,baseline,rows}
}

if(require.main===module) {
  const output='const Frontier='+JSON.stringify(generate())+'\n'
  const path=__dirname+'/frontier-results.js'
  if(process.argv.includes('--write'))fs.writeFileSync(path,output)
  else assert.ok(fs.readFileSync(path,'utf8')===output,'回本与高奖覆盖结果不一致')
  console.log('已复核 46 档注数及最低返还对照，每组 17,721,088 种开奖和 2,340 期历史回放')
}
module.exports={options,profile,limit,design,exact,relabel,generate}
