'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const T=require('./time-study.cjs'),W=require('./width.cjs'),Z=require('./frontier.cjs')
const F=require('./fusion.js'),H=require('./horizon.cjs'),D=require('./fusion-data.cjs'),lock=require('./fusion-lock.json')
const keys=['base','fixed','equal','even','dynamic'],sizes=[5,50]
const sum=a=>a.reduce((p,v)=>p+v,0)
function stats(rows){
 const n=rows.length,count=f=>rows.filter(f).length
 const cost=sum(rows.map(t=>t.cost)),gross=sum(rows.map(t=>t.gross))
 let balance=0,high=0,drawdown=0,run=0,longest=0
 for(const t of rows){
  balance+=t.gross-t.cost;high=Math.max(high,balance);drawdown=Math.max(drawdown,high-balance)
  run=t.gross<t.cost?run+1:0;longest=Math.max(longest,run)
 }
 return {n,hit:count(t=>t.hit),paid:count(t=>t.gross>=t.cost),profit:count(t=>t.gross>t.cost),
  five:count(t=>t.five),first:count(t=>t.counts[0]),second:count(t=>t.counts[1]),third:count(t=>t.counts[2]),
  top4:count(t=>t.top&&t.top<=4),cost,gross,net:gross-cost,drawdown,longest}
}
function replay(){
 const out=[]
 let banks=F.initial()
 for(const [i,{d,groups}] of D.panels().entries()){
  let row
  if(i>=384){
   const order=F.rank(d.code,groups,banks),equal=F.rank(d.code,groups,F.initial())
   row={code:d.code,w:F.mix(banks),order}
   for(const n of sizes){
    const q={base:n===5?groups[0]:W.expand(d.code,groups[0]),
     fixed:Z.relabel(F.shape(n),d.code),equal:F.layout(equal,n),
     even:F.layout(order,n,'even'),dynamic:F.layout(order,n)}
    row[n]=Object.fromEntries(keys.map(k=>[k,T.settle(q[k],d)]))
   }
  }
  const score=F.update(banks,groups,d)
  if(row)out.push({...row,log:score.log,equal:score.equal})
  banks=score.next
 }
 assert.equal(out.length,2340)
 return out
}
function report(rows){
 const a={start:rows[0].code,end:rows.at(-1).code,n:rows.length,
  log:sum(rows.map(t=>t.log)),equal:sum(rows.map(t=>t.equal))}
 for(const n of sizes){
  const entry=a[n]=Object.fromEntries(keys.map(k=>[k,stats(rows.map(t=>t[n][k]))]))
  const diffs=rows.map(t=>t[n].dynamic.gross-t[n].base.gross)
  const largest=diffs.reduce((best,v,i)=>Math.abs(v)>Math.abs(diffs[best])?i:best,0)
  entry.sensitivity={issue:rows[largest].code,delta:diffs[largest],others:sum(diffs)-diffs[largest]}
 }
 return a
}
function study(){
 assert.equal(D.digest(D.read('fusion-lock.json')),'9e25ef3584913fff641257f4cd0d9a5b05f11d145fab0b8e573e05c1bb8e5653')
 assert.ok(D.read('fusion-lock.json')===D.archive(lock.time))
 const width=D.read('width.cjs')
 assert.ok(D.read('fusion-track.js').includes(width.slice(width.indexOf('function random('),width.indexOf('function fiveBlue('))))
 const rows=replay(),all=report(rows)
 assert.deepEqual([all[5].base.gross,all[50].base.gross],[8440,55750])
 const blocks=Array.from({length:13},(_,i)=>report(rows.slice(i*180,(i+1)*180)))
 const results={lock,all,recent:report(rows.slice(-360)),blocks,risk:H.all()}
 const csv=['期号,权重合计前六项,红球排序,蓝球排序,动态对数比,等权对数比,'+sizes.flatMap(n=>keys.flatMap(k=>[n+k+'奖级',n+k+'奖金'])).join(','),
  ...rows.map(t=>[t.code,'W'+t.w.join('/'),'R'+t.order.red.join('/'),'B'+t.order.blue.join('/'),t.log,t.equal,
   ...sizes.flatMap(n=>keys.flatMap(k=>['L'+t[n][k].levels,t[n][k].gross]))].join(','))].join('\n')+'\n'
 return {results,files:{'fusion-results.js':'const FusionResults='+JSON.stringify(results)+'\n','fusion-history.csv':'\ufeff'+csv}}
}
if(require.main===module){
 const {results,files}=study()
 for(const [name,text] of Object.entries(files)){
  if(process.argv.includes('--write'))fs.writeFileSync(__dirname+'/'+name,text,{flag:'wx'})
  assert.ok(D.read(name)===text,name+' mismatch')
 }
 console.log('融合对照核验通过 ·',results.all.n,'期、12 种风险分布及 180 期累计回本区间')
}
module.exports={replay,report,study,stats}
