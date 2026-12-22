'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const M=require('./top-policy.cjs'),P=require('./margin-policy.cjs'),A=require('./margin-study.cjs')
const J=require('./joint-model.cjs'),D=require('./fusion-data.cjs'),prior=require('./repack-results.json').stats
const {arms,map,names}=M,{sum,mean}=P,sizes=[5,50]
const grid=f=>map(sizes,n=>map(arms,k=>f(n,k)))
const line=cells=>cells.map(x=>typeof x==='number'?+x.toFixed(12):x).join(',')+'\n'
const groups=['red','blue1','blue3']
function tail(n,k,p){
 if(k===0)return 1
 let log=k*Math.log(p)+(n-k)*Math.log1p(-p)
 for(let i=0;i<k;i++)log+=Math.log((n-i)/(i+1))
 let term=Math.exp(log),s=term
 for(let i=k;i<n;i++){
  term*=(n-i)/(i+1)*p/(1-p)
  s+=term
 }
 return Math.min(1,s)
}
function test(a,key){
 const p={red:1/4,blue1:1/64,blue3:3/64}[key]
 const hits=a.map(t=>+(t.red<=4&&(key==='red'||t.blue<=(key==='blue1'?1:3))))
 const blocks=Array.from({length:13},(_,i)=>sum(hits.slice(i*180,i*180+180)))
 const count=sum(hits),last=sum(hits.slice(-360)),above=blocks.filter(x=>x>180*p).length
 const prob=tail(a.length,count,p),adjusted=Math.min(1,prob*12)
 return {count,expected:p*a.length,ratio:count/a.length/p,blocks,above,last,lastExpected:p*360,
  prob,adjusted,pass:adjusted<.05&&above>=7&&last>p*360}
}
function awards(row){
 const {first,second}=P.prices(row)
 return {first,second,rawSecond:15*row[6]/J.space}
}
function valuation(n,position,code,g,center){
 const w=M.weights(n,position.red,position.blue)
 const net=P.fixed+P.extra(code)-2
 const control=(key,x)=>center[key]+x*(g[key]-center[key])
 const first=control('first',w.first),second=control('second',w.second)
 return {a:w.first,b:w.second,first,second,floating:first+second,
  net:net+first+second,raw:net+w.first*g.first+w.second*g.second,
  randomBlue:net+control('first',w.red)+control('second',w.red),
  reference:net+g.first+g.second,
  optimistic:net+1e7/J.space+control('rawSecond',w.second)}
}
function run(){
 const data=require('./top-source.cjs').rows(),past=data.slice(0,841).map(M.encode),payments=data.slice(661,841).map(awards)
 const history=grid(()=>[]),rows=[]
 const decide=code=>grid((n,k)=>M.gate(history[n][k],code))
 for(let i=841;i<data.length;i++){
  const row=data[i],code=row[0],score=i>=1201&&i<=3540
  const policy=M.train(past,code)
  const groups=score?policy.portfolios():null
  const gates=score?decide(code):null
  const window=payments.slice(-180)
  const center=map(Object.keys(window[0]),k=>mean(window.map(t=>t[k])))
  // Only here is the current row disclosed.
  const pos=policy.evaluate(row),g=awards(row)
  const values=grid((n,k)=>{
   const result=valuation(n,pos[k],code,g,center)
   history[n][k].push(result.floating)
   return result
  })
  if(score){
   const t={code,segment:Math.floor(rows.length/180),pos,values,gates}
   for(const n of sizes)t[n]=map(names,k=>A.settle(groups[n][k],row))
   rows.push(t)
  }
  past.push(M.encode(row));payments.push(g)
 }
 assert.deepEqual([rows.length,rows[0].code,rows.at(-1).code],[2340,'2011070','2026144'])
 const lock=require('./value-forward.json')
 assert.equal(data.at(-1)[0],lock.source)
 const next=decide(lock.target)
 for(const n of sizes)for(const k of arms){
  const q=next[n][k]
  q.net=mean(q.estimates)
  q.full=n===50?q.net+5*1043640/J.space:null
 }
 return {rows,next,data}
}
function compare(rows,n,k){
 const a=rows.map(t=>t.values[n][k])
 const avg=f=>mean(a.map(f))
 const meanOf=field=>avg(t=>t[field])
 const fixedGap=mean(rows.map(t=>2-P.fixed-P.extra(t.code)))
 const floating=meanOf('floating')
 const hitRates=rows.map(t=>+(t.pos[k].red<=4))
 const active=rows.filter(t=>t.gates[n][k].positive)
 const stats=A.periodStats(rows,n,k)
 return {ratioFirst:meanOf('a'),ratioSecond:meanOf('b'),ratioCombined:mean(hitRates)*4,
  first:meanOf('first'),second:meanOf('second'),net:meanOf('net'),raw:meanOf('raw'),
  randomBlue:meanOf('randomBlue'),optimistic:meanOf('optimistic'),gain:avg(t=>t.net-t.reference),
  requiredMultiplier:floating>0?fixedGap/floating:null,
  threshold:active.map(t=>t.code),prefix:mean(a.slice(0,-360).map(v=>v.net)),last:mean(a.slice(-360).map(v=>v.net)),
  stats}
}
function repeats(data){
 const seen=new Map(),red=[],exact=[]
 for(const [code,balls] of data){
  const rank=J.rank(balls),prev=seen.get(rank)??[]
  for(const [id,b] of prev){
   red.push([id,code])
   if(b===balls[6])exact.push([id,code])
  }
  prev.push([code,balls[6]]);seen.set(rank,prev)
 }
 const count=data.length*(data.length-1)/2
 return {total:data.length,red,exact,expectedRed:count/J.reds,expectedExact:count/J.space}
}
function build(){
 const {rows,data,next}=run()
 const tests=map(arms,k=>map(groups,g=>test(rows.map(t=>t.pos[k]),g)))
 const trial=grid((n,k)=>compare(rows,n,k))
 const reference=map(sizes,n=>({uniform:A.periodStats(rows,n,'uniform'),copy:A.periodStats(rows,n,'copy'),
  D:prior[n===5?'five':'live']}))
 let stats=line(['期号','注数','方法','红组顺位','蓝顺位','一等相对覆盖','二等相对覆盖','模拟税后净估值','不居中','蓝球均匀','乐观税前','同期均匀','此前段1','此前段2','初筛'])
 let log=line(['期号','注数',...names.flatMap(k=>['奖级','常规','福运','固定奖','至少五红','高奖重叠'].map(x=>k+x))])
 for(const t of rows)for(const n of sizes){
  for(const k of arms){
   const p=t.pos[k],v=t.values[n][k],g=t.gates[n][k]
   stats+=line([t.code,n,k,p.red,p.blue,v.a,v.b,v.net,v.raw,v.randomBlue,v.optimistic,v.reference,...g.estimates,+g.positive])
  }
  log+=line([t.code,n,...names.flatMap(k=>{
   const r=t[n][k]
   return ['L'+r.levels,r.gross,r.fu,r.fixed,r.five,r.pair]
  })])
 }
 const report={repeats:repeats(data),tests,trial,reference,next}
 return {'top-ranks.csv':stats,'top-tickets.csv':log,
  'top-results.json':JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toPrecision(13):v,2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.14 · 组合顺位、两档高奖覆盖、动态净额初筛、全部票面逐注核奖通过')
}
module.exports={build,valuation,awards,repeats,tail,test}
