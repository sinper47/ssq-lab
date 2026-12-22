'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const M=require('./top-policy.cjs'),P=require('./margin-policy.cjs'),D=require('./fusion-data.cjs')
const J=require('./joint-model.cjs'),{generator}=require('./tie-policy.cjs')
const report=require('./top-results.json'),{sum,mean}=P
const sizes=[5,50],seq=n=>Array.from({length:n},(_,i)=>i)
// Precompute just the 35 subset indices for each red combination. No draw inputs.
function buildIndex(){
 const table=new Uint16Array(35*J.reds),red=new Uint8Array(6*J.reds)
 for(let id=0;id<J.reds;id++){
  const r=P.unrank(id),v=M.terms(r)
  red.set(r,6*id)
  table.set(v.pairs,35*id)
  table.set(v.triples,35*id+15)
 }
 return {red,table}
}
function sample(input,table,bucket,index,best,points){
 best.fill(-1);points.fill(-1)
 const {pairs,triples}=input
 for(let id=bucket;id<J.reds;id+=P.bins){
  const start=35*id
  let a=0,b=0
  for(let i=start;i<start+15;i++)a+=pairs[table[i]]
  for(let i=start+15;i<start+35;i++)b+=triples[table[i]]
  const value=16*a+93*b
  if(value<=points[3])continue
  let j=3
  while(j>0&&value>points[j-1]){
   best[j]=best[j-1];points[j]=points[j-1];j--
  }
  best[j]=id;points[j]=value
 }
 return best[index]
}
function tickets(code,replica,model,cache){
 const seed=(Number(code)^1614^Math.imul(replica,0x9e3779b9))>>>0
 const shuffle=generator(seed),rand=generator(seed^0xa5f32419)
 const b=seq(16).map(x=>x+1)
 for(let i=15;i>0;i--){
  const j=shuffle(i+1)
  ;[b[i],b[j]]=[b[j],b[i]]
 }
 b.sort((i,j)=>model.blues[j]-model.blues[i])
 const buckets=new Set(),best=new Int32Array(4),points=new Int32Array(4)
 while(buckets.size<50)buckets.add(rand(P.bins))
 const red=Array.from(buckets,k=>{
  const j=sample(model,cache.table,k,rand(16)%4,best,points)
  return Array.from(cache.red.subarray(j*6,j*6+6))
 })
 return M.map(sizes,n=>red.slice(0,n).map((r,i)=>({red:r,blue:b[n===5?i>>1:Math.max(0,(i-18)>>1)]})))
}
function account(){
 return {net:0,fixed:0,after:0,hit:0,paid:0,profit:0,five:0,first:0,second:0,unknown:0,high:0,blocks:Array(13).fill(0)}
}
function settle(t,q,row,block){
 const [code,d,,,,a,b]=row
 let regular=0,fu=0,top=0,five=0
 for(const v of q){
  let r=0
  for(const x of v.red)r+=+(x===d[0]||x===d[1]||x===d[2]||x===d[3]||x===d[4]||x===d[5])
  const blue=v.blue===d[6]
  if(r===6){
   top=blue?a||0:b
   t.first+=+blue;t.second+=+!blue;t.unknown+=+!top
  }else if(r===5)regular+=blue?3000:200
  else if(r===4)regular+=blue?200:10
  else if(r===3){if(blue)regular+=10;else if(P.active(code))fu+=5}
  else if(blue)regular+=5
  if(r>=5)five=1
 }
 const cost=2*q.length,gross=regular+top,cash=gross+fu
 t.net+=cash-cost;t.fixed+=regular+fu-cost;t.after+=cash-P.levy(cash)-cost
 t.blocks[block]+=cash-cost;t.high=Math.max(t.high,cash)
 t.hit+=+(gross>0||five);t.paid+=+(gross>=cost);t.profit+=+(gross>cost);t.five+=five
}
function describe(runs){
 const v=runs.map(t=>t.net).sort((a,b)=>a-b),u=runs.map(t=>t.fixed).sort((a,b)=>a-b)
 const count=f=>runs.filter(f).length
 return {first:count(t=>t.first),second:count(t=>t.second),unknown:count(t=>t.unknown),
  mean:mean(v),median:(v[31]+v[32])/2,fixedMedian:(u[31]+u[32])/2,min:v[0],max:v[63],
  positive:count(t=>t.net>0),fixedPositive:count(t=>t.fixed>0),withoutMax:count(t=>t.net>t.high),
  seven:count(t=>t.blocks.filter(v=>v>0).length>=7)}
}
function build(){
 const cache=buildIndex(),rows=require('./top-source.cjs').rows()
 const history=rows.slice(0,1201).map(M.encode)
 const results=M.map(sizes,()=>seq(65).map(account))
 for(let i=1201;i<=3540;i++){
  const row=rows[i],code=row[0],policy=M.train(history,code),original=policy.portfolios()
  for(let s=0;s<=64;s++){
   const q=tickets(code,s,policy.models.all,cache)
   for(const n of sizes){
    if(!s)assert.deepEqual(q[n],original[n].all)
    settle(results[n][s],q[n],row,Math.floor((i-1201)/180))
   }
  }
  history.push(M.encode(row))
 }
 let log='注数,编号,净额,固定净额,模拟税后,中奖,回本,盈利,至少五红,一等,二等,缺价,清零最大期,盈利段数,末三段\n'
 const stats={}
 for(const n of sizes){
  const [first,...runs]=results[n],base=report.trial[n].all.stats
  for(const k of ['net','hit','paid','profit','five','blocks'])assert.deepEqual(first[k],base[k])
  assert.equal(first.fixed,base.fixedNet)
  stats[n]=describe(runs)
  for(const [s,t] of results[n].entries())log+=[n,s,t.net,t.fixed,+t.after.toFixed(2),t.hit,t.paid,t.profit,t.five,
   t.first,t.second,t.unknown,t.net-t.high,t.blocks.filter(v=>v>0).length,sum(t.blocks.slice(-3))].join(',')+'\n'
 }
 return {'top-runs.csv':log,'top-risk.json':JSON.stringify({stats,probability:require('./top-prob.cjs').summary()},null,2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.14 · 初始两档逐票一致，额外 64 轮及条件概率核对通过')
}
module.exports={describe,settle,build}
