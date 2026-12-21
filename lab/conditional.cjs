'use strict'
// Conditional amount of a second prize, not probability of the draw.
const assert=require('node:assert/strict')
const {crowd,rank,reds,space}=require('./joint-model.cjs')
const {design,relabel}=require('./frontier.cjs')
const {settle}=require('./time-study.cjs')
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
const special=code=>code>='2026014' && code<='2026075' // frozen historical study only

// Reproduce the report's 16-way blocks of combinadic ranks.
const C=Array.from({length:34},()=>Array(7).fill(0))
for(let n=0;n<=33;n++)for(let k=0;k<=Math.min(n,6);k++)
  C[n][k]=k?C[n-1][k]+C[n-1][k-1]:1
function unrank(id) {
  const r=[]
  let n=32
  for(let k=6;k;k--){
    while(C[n][k]>id)n--
    r.unshift(n+1)
    id-=C[n--][k]
  }
  return r
}
function bucket(r,c) {
  const id=rank(r), block=reds/16, y=c.estimate(r)
  let ahead=0
  for(let i=id%block;i<reds;i+=block) {
    const v=c.estimate(unrank(i))
    if(v<y || (v===y && i<id))ahead++
  }
  return ahead<4?0:ahead<12?1:2
}

// Fit B = a + b / predicted relative demand. Clip to the observed support.
// Shrink the special-period multiplier toward 1 with ten neutral observations.
function fit(history,active) {
  const rows=history.slice(-360)
  assert.equal(rows.length,360)
  assert.ok(rows.every(t=>Number.isFinite(t.x)&&t.x>0&&Number.isSafeInteger(t.b)&&t.b>0))
  const base=mean(rows.map(t=>t.b))
  const ordinary=rows.filter(t=>!t.special)
  const train=ordinary.length>=180?ordinary:rows
  const X=train.map(t=>t.x), mx=mean(X), my=mean(train.map(t=>t.b))
  const v=mean(X.map(x=>(x-mx)**2))
  const slope=v>1e-12?Math.max(0,mean(train.map(t=>(t.x-mx)*(t.b-my)))/v):0
  const lo=Math.min(...X),hi=Math.max(...X)
  const raw=x=>Math.max(6000,my+slope*(Math.min(hi,Math.max(lo,x))-mx))
  const promo=rows.filter(t=>t.special)
  const scale=active&&train===ordinary ?
    promo.reduce((s,t)=>s+t.b,10*my)/promo.reduce((s,t)=>s+raw(t.x),10*my):1
  const groups=[0,1,2].map(g=>rows.filter(t=>t.g===g).map(t=>t.b))
  return {base,group:groups.map(a=>a.length?mean(a):base),
    amount:x=>Math.max(6000,Math.min(5000000,scale*raw(x)))}
}

// Each arm preserves all blue labels and red-set intersections of the control.
function pick(code,n,estimate) {
  const template=design(n,'cover'),fixed=relabel(template,code)
  let best,score=-Infinity
  for(let i=0;i<8;i++){
    const q=i===0?fixed:relabel(template,Number(code)+i*10000000)
      .map((t,j)=>({red:t.red,blue:fixed[j].blue}))
    const value=mean(q.map(t=>estimate(t.red)))
    if(value>score){score=value;best=q}
  }
  return [fixed,best]
}

// Optimistic sensitivity screen, not an upper confidence bound. Assume a
// 10M first prize and no dilution. Never feed realized awards into this screen.
function scenario(q,estimate,active) {
  const second=mean(q.map(t=>{
    const b=estimate(t.red)
    return b>10000?0.8*b:b
  }))
  return (8617950+(active?4387500:0)+8000000+15*second)/space-2
}
function replay(data) {
  const c=crowd(),history=[],results=[]
  for(const row of data){
    const code=row[0]
    if(code>'2026144')break
    if(code>='2011070'){
      const active=special(code)
      const x=r=>Math.exp(-c.estimate(r))
      const model=history.length>=360?fit(history,active):null
      const estimate=r=>model.amount(x(r))
      const arms=model?[5,50].flatMap(n=>pick(code,n,estimate)):[]
      const screen=arms.map(q=>scenario(q,estimate,active))
      // Only now use the realized combination to score the conditional forecasts.
      const [,numbers,,,w2,a,b]=row,red=numbers.slice(0,6)
      assert.ok(w2>0&&Number.isSafeInteger(b)&&b>0)
      const obs={x:x(red),g:bucket(red,c),b,special:active}
      if(model){
        const d={code,red,blue:numbers[6],price:{p1m:a,p2m:b}}
        const forecast=[model.base,model.group[obs.g],model.amount(obs.x)]
        results.push({code,active,b,forecast,screen,awards:arms.map(q=>settle(q,d))})
      }
      history.push(obs)
    }
    c.observe(row)
  }
  return results
}
function metrics(rows) {
  return rows[0].forecast.map((_,j)=>{
    const e=rows.map(t=>Math.abs(t.b-t.forecast[j]))
    return [Math.round(mean(e)),Math.round(Math.sqrt(mean(e.map(x=>x*x))))]
  })
}
function total(rows,j){
  const a=rows.map(t=>t.awards[j]),sum=f=>a.reduce((s,t)=>s+Number(f(t)),0)
  const gross=sum(t=>t.gross),cost=sum(t=>t.cost),bonus=sum(t=>5*t.bonus)
  // Includes the special prize, excludes other campaigns. No top-two wins in this replay.
  const tax=sum(t=>{const y=t.gross+5*t.bonus;return y>10000?0.2*y:0})
  const optimistic=rows.map(t=>t.screen[j])
  return {positive:optimistic.filter(v=>v>0).length,peak:Math.max(...optimistic),
    cost,gross,bonus,tax,net:gross+bonus-tax-cost,hit:sum(t=>t.hit),
    paid:sum(t=>t.gross>=t.cost),five:sum(t=>t.five),first:sum(t=>t.top===1),second:sum(t=>t.top===2)}
}
function summary(rows){
  const blocks=Array.from({length:rows.length/180},(_,i)=>metrics(rows.slice(i*180,(i+1)*180)))
  return {n:rows.length,all:metrics(rows),recent:metrics(rows.slice(-360)),special:metrics(rows.filter(t=>t.active)),
    wins:[0,1].map(k=>blocks.filter(b=>b[2][k]<b[1][k]).length),
    portfolios:[0,1,2,3].map(j=>total(rows,j))}
}
function csv(rows){
  return ['\ufeff'+'期号,公告二等元,整体均值,分组均值,条件估计,五注基线常规,五注候选常规,50注基线常规,50注候选常规,五注基线福运,五注候选福运,50注基线福运,50注候选福运,五注基线乐观单注净值,五注候选乐观单注净值,50注基线乐观单注净值,50注候选乐观单注净值',
    ...rows.map(t=>[t.code,t.b,...t.forecast,...t.awards.map(a=>a.gross),...t.awards.map(a=>a.bonus*5),...t.screen].join(','))
  ].join('\n')
}
if(require.main===module){
  const rows=replay(require('./joint-data.cjs').data)
  console.log(process.argv.includes('--csv')?csv(rows):JSON.stringify(summary(rows)))
}
module.exports={fit,pick,replay,summary,csv}
