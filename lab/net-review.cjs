'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const N=require('./net-rule.cjs'),F=require('./fusion.js'),D=require('./fusion-data.cjs')
const S=require('../records.js'),T=require('./time-study.cjs'),db=require('../cloud.json')
const {sum,sizes,windows,arms}=N,all=arms.concat(windows.map(w=>'B'+w),'P','X','zero')
function settle(q,d){
 const s=T.settle(q,d)
 // For each ticket, only one of sixteen blues pays the blue-match prize.
 const average=sum(q.map(t=>{
  const r=t.red.filter(x=>d.red.includes(x)).length
  return ([5,5,5,10,200,3000,d.price.p1m][r]+15*[0,0,0,0,10,200,d.price.p2m][r])/16
 }))
 return {gross:s.gross,levels:s.levels,five:s.five,cost:s.cost,average}
}
const zero={gross:0,levels:'',five:0,cost:0,average:0}
function stats(a){
 const count=f=>a.filter(f).length,total=k=>sum(a.map(t=>t[k]))
 const gross=total('gross'),cost=total('cost'),net=gross-cost
 let high=0,cum=0,drawdown=0,longest=0,run=0
 for(const t of a){
  cum+=t.gross-t.cost;high=Math.max(high,cum);drawdown=Math.max(drawdown,high-cum)
  run=t.gross<t.cost?run+1:0;longest=Math.max(longest,run)
 }
 return {active:count(t=>t.cost),hit:count(t=>t.gross),paid:count(t=>t.cost&&t.gross>=t.cost),profit:count(t=>t.gross>t.cost),
  five:total('five'),first:count(t=>t.levels.includes('1')),second:count(t=>t.levels.includes('2')),
  cost,gross,net,drawdown,longest,stress:net-Math.max(...a.map(t=>t.gross)),blueMeanNet:total('average')-cost}
}
function report(rows){
 const out={start:rows[0].code,end:rows.at(-1).code,blueOn:sum(rows.map(t=>+t.up)),scores:[0,1].map(j=>sum(rows.map(t=>t.scores[j])))}
 for(const n of sizes)out[n]=Object.fromEntries(all.map(k=>[k,stats(rows.map(t=>t[n][k]))]))
 return out
}
function classify(stat,periods){
 const wins=periods.filter(t=>t.net>0).length,tail=sum(periods.slice(-3).map(t=>t.net))
 return {wins,tail,pass:!!(stat.active&&stat.net>0&&stat.stress>0&&tail>0&&wins>periods.length/2)}
}
function study(time){
 const input=D.panels(),history=[],state=N.create(),choices=[]
 const threshold=26824226,first=10000000,unit=17721088
 const previous=JSON.parse(D.read('fusion-results.js').split('=')[1])
 let decision
 function play({groups,d},i){
  // A decision is made on already closed dates and then held for the entire block.
  if(i>=384&&i<2724&&(i-384)%180===0){
   decision=Object.fromEntries(sizes.map(n=>[n,N.select(history.slice(-180),n)]))
   choices.push(decision)
  }
  const choice=N.pick(state,d.code,groups)
  const row={code:d.code,up:choice.up,decision}
  for(const n of sizes){
   const q=N.baskets(choice,n)
   row[n]=Object.fromEntries(Object.entries(q).map(([k,t])=>[k,settle(t,d)]))
   if(decision){
    row[n].P=row[n][decision[n].winner]
    row[n].X=decision[n].active?row[n].P:zero
    row[n].zero=zero
   }
  }
  row.scores=N.settleState(state,choice,d)
  history.push(row)
 }
 input.forEach(play)
 const rows=history.slice(384)
 const results=report(rows)
 const blocks=choices.map((p,i)=>({p,...report(rows.slice(i*180,(i+1)*180))}))
 assert.deepEqual([rows.length,blocks.length],[2340,13])
 for(const n of sizes){
  for(const [k,ref] of [['A','base'],['D','equal'],['E','dynamic']])
   for(const metric of ['net','gross','hit','paid','five','first','second','drawdown'])assert.equal(results[n][k][metric],previous.all[n][ref][metric])
  for(const k of all)Object.assign(results[n][k],classify(results[n][k],blocks.map(t=>t[n][k])))
 }
 const start='2026147',j=db.release13.locks.findIndex(t=>t.target===start)
 assert.equal(j,2)
 const prices=input.map(t=>t.d.price.p2m)
 for(let k=0;k<j;k++){
  const {target:code}=db.release13.locks[k],x=db.draws.find(t=>t.code===code)
  assert.ok(x&&x.code>history.at(-1).code)
  const d={...x,price:db.frozen.prices[code]}
  prices.push(d.price.p2m)
  play({groups:F.current(db,k,S),d},history.length)
 }
 const f=db.release13.extras[j],base=db.frozen.locks.find(t=>t.target===start)
 assert.ok(base.source===history.at(-1).code&&Date.parse(time)>=Date.parse(f.time)&&Date.parse(time)<Date.parse(base.expected+'T19:55:00+08:00'))
 const choice=N.pick(state,start,F.current(db,j,S))
 const next={start,expected:base.expected,source:base.source,parent:f.hash,time,limit:180,blueOn:choice.up,
  algorithm:D.digest(D.read('net-rule.cjs')),plan:D.digest(D.read('net-plan.md')),orders:choice.orders}
 for(const n of sizes){
  const q=N.baskets(choice,n)
  assert.equal(D.pack(q.E),previous.lock.tickets[n])
  next[n]={policy:N.select(history.slice(-180),n),B:D.pack(q.B),C:D.pack(q.C)}
 }
 const scenario={first,breakEvenSecond:(threshold-first)/15,cutoff:next.source,windows:windows.map(n=>{
  const b=sum(prices.slice(-n))/n
  return {n,b,ev:(first+15*b-threshold)/unit}
 })}
 const csv=['期号,蓝球启用,红球对数比,蓝球对数比,'+sizes.flatMap(n=>[n+'上段选择',n+'通过压力测试',...all.flatMap(k=>[n+k+'奖级',n+k+'奖金',n+k+'至少五红',n+k+'蓝球均值'])]).join(','),
  ...rows.map(r=>[r.code,+r.up,...r.scores,...sizes.flatMap(n=>[r.decision[n].winner,+r.decision[n].active,
   ...all.flatMap(k=>{const x=r[n][k];return ['L'+x.levels,x.gross,x.five,x.average]})])].join(','))].join('\n')+'\n'
 return {'net-forward.json':JSON.stringify(next,null,2)+'\n','net-history.csv':'\ufeff'+csv,
  'net-results.json':JSON.stringify({results,blocks,scenario},null,1)+'\n'}
}
if(require.main===module){
 const write=process.argv.includes('--freeze')
 if(write)assert.ok(db.release13.next==='2026147'&&!db.draws.some(t=>t.code>='2026147'))
 const outputs=study(write?new Date().toISOString():require('./net-forward.json').time)
 for(const [name,s] of Object.entries(outputs)){
  if(write)fs.writeFileSync(__dirname+'/'+name,s,{flag:'wx'})
  assert.ok(D.read(name)===s,name+' mismatch')
 }
 console.log('通过 2,340 期、13 轮及两档净额重放核验')
}
module.exports={stats,classify,study}
