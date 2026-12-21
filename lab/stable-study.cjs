'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const A=require('./stable-five.js'),R=require('./v94-red.js'),T=require('./time-study.cjs')
const F=require('./frontier.cjs'),M=require('../monitor.cjs'),lock=require('./stable-lock.json')
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8')
const sha=p=>crypto.createHash('sha256').update(read(p)).digest('hex')
const keys=['base','spread','stable','multiply','blend']
const sum=a=>a.reduce((x,y)=>x+y,0)
const mean=a=>sum(a)/a.length
const quantile=(a,f)=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*f)-1]
const round=v=>Math.round(10000*v)/10000
function features(past,n,red){
 const count=Array(n+1).fill(0),age=Array(n+1).fill(null)
 for(let j=0;j<past.length;j++){
  const d=past[past.length-1-j]
  for(const v of (red?d.red:[d.blue])){
   if(j<50)count[v]++
   if(age[v]===null)age[v]=j
  }
  if(j>=49&&age.slice(1).every(v=>v!==null))break
 }
 return Array.from({length:n},(_,i)=>({v:i+1,count:count[i+1],age:age[i+1]??past.length}))
}
function ranking(list,product,red){
 const f=Math.max(...list.map(x=>x.count),1),g=Math.max(...list.map(x=>x.age),1)
 return list.map(({v,count,age})=>({v,score:product?count*(20+age):
  (red?3:2)*count*g+(red?2:3)*age*f})).sort((a,b)=>b.score-a.score||a.v-b.v).map(t=>t.v)
}
function models(past){
 const r=features(past,33,true),b=features(past,16,false)
 return [true,false].map(product=>{
  const red=ranking(r,product,true),blue=ranking(b,product,false)
  return blue.slice(0,5).map((v,i)=>({blue:v,red:Array.from({length:6},(_,j)=>red[i+5*j]).sort((x,y)=>x-y)}))
 })
}
function replay(){
 const draws=T.national(),rows=T.panels(draws)
 const start=draws.findIndex(t=>t.code===rows[0].d.code),past=draws.slice(0,start)
 assert.deepEqual([rows.length,rows[0].d.code,rows.at(-1).d.code],[2724,'2008147','2026144'])
 let prev
 return rows.map(({d,groups:[base]})=>{
  assert.ok(past.at(-1).code<d.code)
  const spread=R.spread(base),stable=prev?A.next(prev.stable,base):spread
  const [multiply,blend]=models(past)
  const q={base,spread,stable,multiply,blend},row={code:d.code}
  for(const k of keys){
   A.validate(q[k],k!=='base')
   const diff=prev?A.align(prev[k],q[k]):null
   row[k]={raw:M.pack(q[k]),...T.settle(q[k],d),red:diff?.red??null,blue:diff?.blue??null,
    blueHit:+q[k].some(t=>t.blue===d.blue)}
   if(k==='stable'&&diff)assert.ok(Math.max(...diff.reds)<=1&&diff.blue<=1)
  }
  prev=q
  past.push(d)
  return row
 })
}
function stats(a){
 const changes=a.slice(1),red=changes.map(t=>t.red)
 const count=f=>a.filter(f).length,gross=sum(a.map(t=>t.gross))
 let longest=0,run=0
 for(const t of a){run=t.gross<10?run+1:0;longest=Math.max(longest,run)}
 // Anchor non-overlapping 60-draw blocks at the last draw, dropping 24 at the start.
 const blocks=[]
 for(let i=a.length%60;i<a.length;i+=60)blocks.push(sum(a.slice(i,i+60).map(t=>t.gross-10)))
 const mu=mean(blocks)
 return {n:a.length,hit:count(t=>t.hit),blueHit:count(t=>t.blueHit),paid:count(t=>t.gross>=10),profit:count(t=>t.gross>10),
  five:count(t=>t.five),first:count(t=>t.counts[0]),second:count(t=>t.counts[1]),third:count(t=>t.counts[2]),
  cost:10*a.length,gross,net:gross-10*a.length,withoutBest:gross-10*a.length-Math.max(...a.map(t=>t.gross)),
  longest,worst:Math.min(...blocks),sd:round(Math.sqrt(mean(blocks.map(x=>(x-mu)**2)))),
  changes:red.length,red:round(mean(red)),p95:quantile(red,.95),max:Math.max(...red),
  blue:round(mean(changes.map(t=>t.blue))),maxBlue:Math.max(...changes.map(t=>t.blue))}
}
function paired(rows){
 const last=rows.slice(-2340),blocks=Array.from({length:13},(_,i)=>{
  const a=last.slice(180*i,180*i+180)
  return {start:a[0].code,end:a.at(-1).code,delta:sum(a.map(t=>t.stable.gross-t.base.gross))}
 })
 let seed=2026147
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const samples=Array.from({length:10000},()=>sum(blocks.map(()=>blocks[Math.floor(rand()*13)].delta))/2340)
 return {blocks,plus:blocks.filter(b=>b.delta>0).length,delta:round(mean(blocks.map(b=>b.delta))/180),
  interval:[.025,.975].map(f=>round(quantile(samples,f)))}
}
function study(){
 assert.equal(sha('stable-lock.json'),'f3901696b3ec49bc1d6b22ad9497441b982a9880c218c8658a40bd8edde20fc7')
 for(const [name,hash] of Object.entries(lock.digests))assert.equal(sha(name),hash)
 const rows=replay()
 const summarize=data=>Object.fromEntries(keys.map(k=>[k,stats(data.map(t=>t[k]))]))
 const all=summarize(rows),recent=summarize(rows.slice(-360))
 assert.deepEqual([all.base.gross,all.spread.gross,all.base.hit,all.spread.hit],[9190,6140,923,917])
 const coverage=F.exact(M.unpack(lock.tickets))
 assert.equal(coverage.first,5);assert.equal(coverage.second,75)
 const results={lock,all,recent,coverage,paired:paired(rows)}
 const csv=['期号,'+keys.flatMap(k=>['五注','奖级','奖金','换红','换蓝'].map(col=>k+col)).join(','),
  ...rows.map(x=>[x.code,...keys.flatMap(k=>{const t=x[k];return ['Q'+t.raw,'L'+t.levels,t.gross,t.red,t.blue]})].join(','))].join('\n')+'\n'
 return {results,files:{'stable-history.csv':'\ufeff'+csv,'stable-results.js':'const StableResults='+JSON.stringify(results)+'\n'}}
}
if(require.main===module){
 const {results,files}=study()
 for(const [f,body] of Object.entries(files)){
  if(process.argv.includes('--write'))fs.writeFileSync(__dirname+'/'+f,body,{flag:'wx'})
  assert.ok(read(f)===body,f+' mismatch')
 }
 console.log('五注稳定性核对通过',results.all.stable.n,'期，',results.paired.blocks.length,'个配对区间')
}
module.exports={features,models,stats,study}
