'use strict'
const {scan,forecast} = require('./time-plan.json')
const sum = a => a.reduce((s,v)=>s+v,0)
const round = n => +n.toFixed(6)

// Evaluate the largest adjacent-window shift for a whole draw order.
// Store d = right counts minus left counts and update its squared norm.
function maxShift(rows) {
  const best = [{score:-1},{score:-1}]
  for (const w of scan.halfWindows) {
    const d = new Int32Array(49)
    let red = 0, blue = 0
    function add(x,k) {
      for (let j=0;j<6;j++) {
        const n = x[j]
        red += k*(2*d[n]+k)
        d[n] += k
      }
      const n = x[6]
      blue += k*(2*d[n]+k)
      d[n] += k
    }
    for(let i=0;i<w;i++){add(rows[i],-1);add(rows[w+i],1)}
    for(let i=w;;i++){
      if(red/w>best[0].score)best[0]={score:red/w,w,i}
      if(blue/w>best[1].score)best[1]={score:blue/w,w,i}
      if(i+w>=rows.length)break
      add(rows[i-w],1);add(rows[i],-2);add(rows[i+w],1)
    }
  }
  return best
}

function scanOrder(draws) {
  const rows=draws.map(d=>[...d.red.map(v=>v-1),d.blue+32])
  const observed=maxShift(rows), exceed=[0,0]
  let seed=scan.seed
  for(let k=0;k<scan.permutations;k++){
    for(let j=rows.length-1;j>0;j--){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
      const t=Math.floor((seed>>>0)/4294967296*(j+1)),tmp=rows[t]
      rows[t]=rows[j];rows[j]=tmp
    }
    maxShift(rows).forEach((o,j)=>{if(o.score>=observed[j].score)exceed[j]++})
  }
  return observed.map(({score,i,w},j)=>{
    const p=(1+exceed[j])/(scan.permutations+1)
    return {score:round(score),w,from:draws[i-w].code,split:draws[i].code,to:draws[i+w-1].code,
      exceed:exceed[j],p,adjusted:Math.min(1,2*p)}
  })
}

// Elementary symmetric polynomial, order 6. Each unordered red set occurs once.
function elementary(weights,k) {
  const e=Array(k+1).fill(0);e[0]=1
  for (const w of weights) for(let j=k;j>0;j--) e[j]+=w*e[j-1]
  return e[k]
}
function scoreWindows(draws) {
  const {prior,windows,startIndex}=forecast
  return windows.map(w=>{
    const r=Array(33).fill(0), b=Array(16).fill(0)
    function insert(d,k){for(const n of d.red)r[n-1]+=k;b[d.blue-1]+=k}
    let red=0,blue=0,tail=0
    for (let i=0;i<draws.length;i++){
      const d=draws[i]
      if(i>=startIndex){
        const weights=r.map(v=>(v+prior*6/33)/(w-v+prior*27/33))
        const p=d.red.reduce((v,n)=>v*weights[n-1],1)/elementary(weights,6)
        const x=Math.log2(p*1107568), y=Math.log2((b[d.blue-1]+prior/16)*16/(w+prior))
        red+=x;blue+=y
        if(i>=draws.length-360)tail+=x+y
      }
      insert(d,1)
      if(i>=w)insert(draws[i-w],-1)
    }
    return {w,red:round(red),blue:round(blue),total:round(red+blue),tail:round(tail)}
  })
}

function markets(rows) {
  const groups = []
  for(let y=2003;y<=2023;y+=4){
    const a=rows.filter(d=>+d.code.slice(0,4)>=y && +d.code.slice(0,4)<y+4)
    const sales=sum(a.map(d=>d.sales))
    const counts=a[0].counts.map((_,k)=>sum(a.map(d=>d.counts[k])))
    groups.push({start:a[0].code,end:a.at(-1).code,n:a.length,sales,counts,
      rates:counts.map(x=>round(x*2e6/sales))})
  }
  const errors=rows[0].x.map((_,k)=>{
    let past=0,recent=0,base=0,short=0
    for(let i=0;i<rows.length;i++){
      const v=rows[i].x[k]
      if(i>=forecast.startIndex){
        base+=(v-past/i)**2
        short+=(v-recent/90)**2
      }
      past+=v;recent+=v
      if(i>=90)recent-=rows[i-90].x[k]
    }
    return {base:round(base/(rows.length-forecast.startIndex)),short:round(short/(rows.length-forecast.startIndex)),gain:round(1-short/base)}
  })
  return {groups,errors}
}
module.exports={scanOrder,scoreWindows,markets,elementary,maxShift}
