'use strict'
const fs=require('fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {data,locks,target:next}=require('./joint-data.cjs')
const {forecast,crowd,rank,space,target,pick,pack,unpack,swapColors}=require('./joint-model.cjs')
const plan=fs.readFileSync(__dirname+'/joint-plan.json')
assert.equal(crypto.createHash('sha256').update(plan).digest('hex'),'345b0e26b70110e7a6cf3aff28add79699e13d4e6e6d9f0aee7f2ce32c325496')
const sum=a=>a.reduce((s,v)=>s+v,0),avg=a=>sum(a)/a.length
function evaluate(q,row){
 const t=row[1],draw=t.slice(0,6)
 assert.equal(q.length,5);assert.equal(new Set(q.map(a=>a[6])).size,5)
 const ticket=q.map(a=>a.slice(0,6))
 let common=0
 for(const [i,a] of ticket.entries()){
  assert.equal(new Set(a).size,6);assert.ok(a.every(x=>x>0&&x<=33)&&q[i][6]>0&&q[i][6]<=16)
  for(const b of ticket.slice(0,i)){
   let n=a.filter(x=>b.includes(x)).length
   assert.ok(n<=1)
   common+=n
  }
 }
 const counts=ticket.map(a=>a.filter(x=>draw.includes(x)).length)
 const levels=counts.map((c,i)=>(q[i][6]===t[6]?[6,6,6,5,4,3,1]:[0,0,0,0,5,4,2])[c])
 const prize=levels.map(l=>[0,row[5],row[6],3000,200,10,5][l])
 const gross=prize.some(x=>x==null)?null:sum(prize)
 const hit=+levels.some(Boolean),blue=+q.some(a=>a[6]===t[6])
 return {hit,blue,added:hit-blue,four:+(Math.max(...counts)>=4),five:+(Math.max(...counts)>=5),
  first:+levels.includes(1),second:+levels.includes(2),gross,redeem:+(gross>=10),over:+(gross>10),
  common,covered:726740-common*200,levels:levels.join('')}
}
function add(q,orig,model){
 return q.concat([swapColors(q[0],orig[1],model),swapColors(orig[2],q[0],model)])
}
function run(){
 const m=forecast(),c=crowd(),rows=[]
 for(const [i,row] of data.entries()){
  if(i>=817&&i<3541){
   const code=row[0],model=m.predict()
   // First generate both five-ticket arms and matched control without reading this draw.
   const q=pick(code,model,c)
   q.forEach(set=>assert.equal(new Set(set.flatMap(t=>t.slice(0,6))).size,30))
   const prior=row[7].map(unpack),sets=prior.concat(add(q,prior,model))
   const density=sets.map(g=>avg(g.map(t=>c.estimate(t))))
   const t=row[1],n=rank(t),b=t[6]-1
   const ll=[model.joint(n,b),model.red(n),model.blue[b]].map(Math.log2)
   const a=sets.map(set=>evaluate(set,row))
   assert.equal(a[6].blue,a[1].blue);assert.equal(a[6].four,a[3].four)
   assert.equal(a[6].five,a[3].five);assert.equal(a[6].common,0)
   const peer=[c.estimate(t),target(row),c.mean(),row[6],row[5],row[4],row[3]]
   rows.push({code,draw:t,sets:sets.slice(3).map(pack),ll,peer,density,a})
  }
  m.observe(row[1]);c.observe(row)
 }
 const prior=locks.map(unpack),model=m.predict()
 return {rows,current:prior.concat(add(pick(next,model,c),prior,model))}
}
function paired(x,y,rows){
 let p=0,q=0
 for(const {a}of rows){
  p+=+(a[x].hit&&!a[y].hit);q+=+(!a[x].hit&&a[y].hit)
 }
 const n=p+q
 let term=1,cdf=0,normal=0
 for(let j=n;j>=0;j--){
  if(j>=p)cdf+=term
  normal+=term
  term*=j/(n-j+1)
  if(term>1e150){term*=1e-120;normal*=1e-120;cdf*=1e-120}
 }
 // Upper tail under symmetric paired wins. Descriptive only for adaptive time series.
 return [p,q,Math.min(1,cdf/normal),Math.min(1,4*cdf/normal)]
}
function median(a){return a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]}
function report(rows){
 const names=['V9.4','B1','R1','J1','J2','control','J3','reverse']
 const arms=names.map((name,i)=>{
  const values=rows.map(r=>r.a[i])
  const metrics=Object.fromEntries(['hit','blue','added','four','five','first','second','gross','redeem','over','common','covered'].map(k=>[k,values.some(v=>v[k]===null)?null:sum(values.map(v=>v[k]))]))
  const prizes=[1,2,3,4,5,6].map(j=>sum(values.map(v=>v.levels.split(String(j)).length-1)))
  const peer=avg(rows.map(r=>r.density[i]))
  return {name,...metrics,prizes,peer}
 })
 const ll=[0,1,2].map(k=>sum(rows.map(r=>r.ll[k])))
 const tests=[3,4,6].map(i=>[paired(i,0,rows),paired(i,2,rows)])
 const v=rows.map(r=>r.peer)
 const r2=1-sum(v.map(([x,y])=>(x-y)**2))/sum(v.map(([,y,z])=>(y-z)**2))
 const sorted=v.slice().sort((a,b)=>a[0]-b[0])
 const profile=a=>({n:a.length,predicted:avg(a.map(t=>t[0])),observed:avg(a.map(t=>t[1])),median:median(a.map(t=>Math.exp(t[1]))),p2:median(a.map(t=>t[3]).filter(Boolean)),p1:median(a.map(t=>t[4]).filter(Boolean)),count:avg(a.map(t=>t[5]+t[6]))})
 const quantiles=[0,1,2,3,4].map(k=>profile(sorted.slice(Math.floor(k*rows.length/5),Math.floor((k+1)*rows.length/5))))
 return {start:rows[0].code,end:rows.at(-1).code,n:rows.length,arms,ll,tests,r2,quantiles}
}
function generate(){
 const {rows,current}=run()
 const intervals={all:rows,early:rows.slice(0,1228),late:rows.slice(1228),prev:rows.slice(-360,-180),prev60:rows.slice(-120,-60),mid:rows.slice(1228,-360),test:rows.slice(-360),last:rows.slice(-180),last60:rows.slice(-60)}
 const results=Object.fromEntries(Object.entries(intervals).map(([k,v])=>[k,report(v)]))
 const conditions=[3,4].map((j,i)=>({
  hit:['all','early','mid','test'].every(k=>[0,2].every(a=>results[k].arms[j].hit>results[k].arms[a].hit)),
  prizes:['first','second'].every(m=>[0,2].every(a=>results.all.arms[j][m]>=results.all.arms[a][m])),
  likelihood:results.test.ll[0]>0,paired:results.all.tests[i].every(t=>t[3]<=.05)}))
 assert.deepEqual(results.all.arms.slice(0,3).map(t=>t.hit),[923,945,947])
 for(const [k,t] of Object.entries(results))console.log(k,t.arms.map(v=>v.hit).join('/'),'bits',t.ll.map(v=>v.toFixed(2)).join(' '),'R2',t.r2.toFixed(3))
 console.table(results.all.arms.map(({name,hit,blue,added,four,five,first,second,gross,redeem,over,common,peer})=>({name,hit,blue,added,four,five,first,second,gross,redeem,over,common,peer:peer.toFixed(3)})))
 console.log(results.all.tests,conditions)
 for(const [k,x] of Object.entries(results))console.log(k,x.arms[6].prizes,'5red',x.arms[6].five,'gross',x.arms[6].gross,'pairs',x.tests[2].map(t=>t.slice(0,2)))
 for(const k of ['all','test'])console.log(k,results[k].quantiles.map(t=>[t.median.toFixed(2),t.p2]))
 return {results,conditions,current,rows}
}
if(require.main===module)generate()
module.exports={run,report,paired,evaluate,generate}
