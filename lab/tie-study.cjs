'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const D=require('./fusion-data.cjs'),P=require('./tie-policy.cjs'),prior=require('./value-results.json')
const {sizes,arms,modes,objects,forms}=P
const paths=1000,periods=2340
const grid=fn=>objects(sizes,n=>objects(arms,k=>fn(n,k)))
const sum=a=>a.reduce((x,y)=>x+y,0)
const round=x=>typeof x==='number'?Number(x.toFixed(9)):x
const line=a=>a.map(round).join(',')+'\n'
function account(){
 return {hit:0,paid:0,profit:0,five:0,first:0,second:0,regular:0,fu:0,unknown:0,
  fixedNet:0,net:0,taxNet:0,high:0,peak:0,drawdown:0,blocks:Array(13).fill(0)}
}
// Evaluate one joint assignment of winning labels. All tickets use the same draw.
function score(q,red,blue,d,special){
 let first=0,second=0,five=0,fixed=0,fu=0
 for(let i=0;i<q.length;i++){
  const t=q[i],v=t.red,b=t.blue===blue
  const k=red[v[0]]+red[v[1]]+red[v[2]]+red[v[3]]+red[v[4]]+red[v[5]]
  if(k===6){first+=+b;second+=+!b}
  else if(k===5)fixed+=b?3000:200
  else if(k===4)fixed+=b?200:10
  else if(k===3){if(b)fixed+=10;else if(special)fu+=5}
  else if(b)fixed+=5
  if(k>=5)five=1
 }
 const regular=fixed+first*(d.price.p1m??0)+second*d.price.p2m
 return {regular,fixed,fu,first,second,five,hit:+!!(regular||first||second),unknown:+(first>0&&d.price.p1m==null)}
}
function update(a,r,cost,block){
 const cash=r.regular+r.fu
 a.hit+=r.hit;a.five+=r.five;a.first+=r.first;a.second+=r.second
 a.paid+=+(cash>=cost);a.profit+=+(cash>cost)
 a.regular+=r.regular;a.fu+=r.fu;a.unknown+=r.unknown
 a.net+=cash-cost;a.fixedNet+=r.fixed+r.fu-cost
 a.high=Math.max(a.high,cash);a.peak=Math.max(a.peak,a.net)
 a.drawdown=Math.max(a.drawdown,a.peak-a.net)
 a.taxNet+=cash-cost-(cash>10000?cash/5:0)
 a.blocks[block]+=cash-cost
}
function finish(a){
 const won=a.blocks.filter(x=>x>0).length,tail=sum(a.blocks.slice(-3))
 const noMax=a.net-a.high
 const stress=a.net>0&&noMax>0&&tail>0&&won>=7&&a.taxNet>0
 return {...a,won,tail,noMax,stress,net10m:a.net+1e7*a.unknown}
}
function quantiles(values){
 const v=values.slice().sort((a,b)=>a-b)
 return {lo:v[Math.ceil(.05*v.length)-1],median:(v[(v.length-1)>>1]+v[v.length>>1])/2,
  hi:v[Math.ceil(.95*v.length)-1],mean:sum(v)/v.length}
}
function summarize(a){
 const count=f=>a.filter(f).length
 return {paths:a.length,...objects(['net','fixedNet','taxNet','hit','paid','profit','five','first','second','regular','fu','drawdown'],k=>quantiles(a.map(v=>v[k]))),
  positive:count(x=>x.net>0),positive10m:count(x=>x.net10m>0),missing:count(x=>x.unknown>0),
  fixedPositive:count(x=>x.fixedNet>0),taxPositive:count(x=>x.taxNet>0),
  noMaxPositive:count(x=>x.noMax>0),stress:count(x=>x.stress),
  anyFirst:count(x=>x.first>0),anySecond:count(x=>x.second>0),twiceSecond:count(x=>x.second>=2)}
}
function paired(x,y){
 const dn=x.map((a,i)=>a.fixedNet-y[i].fixedNet)
 return {fixed:quantiles(dn),ahead:dn.filter(v=>v>0).length,equal:dn.filter(v=>v===0).length,
  netAhead:x.filter((a,i)=>a.net>y[i].net).length}
}
function aggregate(){
 return objects(modes,()=>({blocks:Array(13).fill(0)}))
}
function addExpected(target,values,block,n){
 for(const mode of modes){
  const a=target[mode],v=values[mode]
  for(const k of Object.keys(v))a[k]=(a[k]||0)+v[k]
  a.blocks[block]+=v.fixed-n*2
 }
}
function exactSummary(stats,n){
 return objects(modes,mode=>{
  const a=stats[mode],fixedNet=a.fixed-periods*2*n,net=fixedNet+a.floating
  return {...a,fixedNet,net,net10m:net+a.unknown*1e7,won:a.blocks.filter(x=>x>1e-7).length}
 })
}
function build(){
 const rows=D.panels(),state=P.history(),random=P.generator(),red=new Uint8Array(34)
 const exact=grid(aggregate),original=grid(account),sims=grid(()=>Array.from({length:paths},account))
 const chosen={5:0,50:0}
 let log=line(['期号','注数','选择','前60期差1','前60期差2','前60期差3',
  '原型固定均额','挑战固定均额','原型浮动均额','挑战浮动均额','原型一等期望注数','挑战一等期望注数','原型二等期望注数','挑战二等期望注数',
  '动态常规奖金','动态福运','动态至少五红','动态一等','动态二等'])
 for(const [i,{groups,d}] of rows.entries()){
  const setup=P.prepare(d.code,groups)
  const decision=i>=384?state.choose():null
  const {obs,bySize}=state.settle(setup,d)
  if(!decision)continue
  const block=Math.floor((i-384)/180)
  for(const n of sizes){
   const {arm,deltas}=decision[n],v=bySize[n]
   chosen[n]+=+(arm==='test')
   const actual={}
   for(const k of ['base','test']){
    const s=actual[k]=score(forms[n][k],obs.red,obs.blue,d,obs.special)
    assert.equal(s.fixed+s.fu,v[k].original.fixed)
    assert.equal(s.regular-s.fixed,v[k].original.floating)
    addExpected(exact[n][k],v[k],block,n)
    update(original[n][k],s,n*2,block)
   }
   const a=actual[arm],x=v.base.both,y=v.test.both
   addExpected(exact[n].dynamic,v[arm],block,n)
   update(original[n].dynamic,a,n*2,block)
   log+=line([d.code,n,arm,...deltas,x.fixed,y.fixed,x.floating,y.floating,x.first,y.first,x.second,y.second,
    a.regular,a.fu,a.five,a.first,a.second])
  }
  for(let j=0;j<paths;j++){
   const blue=P.sample(obs,random,red)
   for(const n of sizes){
    const a=score(forms[n].base,red,blue,d,obs.special),b=score(forms[n].test,red,blue,d,obs.special)
    update(sims[n].base[j],a,n*2,block)
    update(sims[n].test[j],b,n*2,block)
    update(sims[n].dynamic[j],decision[n].arm==='test'?b:a,n*2,block)
   }
  }
 }
 const results={periods,paths,chosen,observed:grid((n,k)=>finish(original[n][k])),
  exact:grid((n,k)=>exactSummary(exact[n][k],n)),random:{},pairs:{},comparison:{}}
 const fields=['hit','paid','profit','five','first','second','regular','fu','fixedNet','net','taxNet','unknown','net10m','noMax','won','tail','drawdown','stress']
 let runs=line(['path','n','arm',...fields])
 for(const n of sizes){
  const sim=objects(arms,k=>sims[n][k].map(finish))
  for(const k of ['base','test']){
   const a=results.observed[n][k],v=prior.trials[n][k].always
   for(const key of ['hit','five','regular','fu','net','blocks'])assert.deepEqual(a[key],v[key])
   assert.deepEqual([a.first,a.second,a.paid,a.profit],[...v.prizes.slice(0,2),v.allPaid,v.allProfit])
  }
  results.random[n]=objects(arms,k=>summarize(sim[k]))
  results.pairs[n]={testBase:paired(sim.test,sim.base),dynamicBase:paired(sim.dynamic,sim.base),dynamicTest:paired(sim.dynamic,sim.test)}
  const e=results.exact[n]
  results.comparison[n]=objects(['base','test'],k=>{
   const diff=e.dynamic.both.blocks.map((x,i)=>x-e[k].both.blocks[i])
   return {diff,net:sum(diff),better:diff.filter(x=>x>1e-7).length}
  })
  for(let j=0;j<paths;j++)for(const k of arms)runs+=line([j+1,n,k,...fields.map(key=>sim[k][j][key])])
 }
 return {'tie-results.json':JSON.stringify(results,(_,v)=>round(v),2)+'\n','tie-history.csv':log,'tie-runs.csv':runs}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(args.length===0||args.length===1&&args[0]==='--write')
 for(const [file,content] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,content,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(content),file)
 }
 console.log('V16.10 · 同分精确平均、2340 期逐期决策及 1000 轮配对回放通过')
}
module.exports={score,update,account,finish,quantiles,build}
