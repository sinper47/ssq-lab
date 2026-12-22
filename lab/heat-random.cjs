'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const {generator}=require('./tie-policy.cjs'),{map}=require('./top-policy.cjs')
const V=require('./value-model.cjs'),{mean,sum}=V
const {run}=require('./heat-study.cjs'),H=require('./heat-policy.cjs')
const fields=['net','eligible','replay'],sizes=[5,50]
function moments(values,count){
 assert.ok(count>=0&&count<=values.length&&Number.isInteger(count))
 const n=values.length,avg=mean(values)
 return {expected:count*avg,variance:n<=1?0:count*(n-count)/(n-1)*mean(values.map(x=>(x-avg)**2))}
}
function pack(a,n){
 const take=t=>t.dates[n].union
 const picked=a.filter(take)
 const transform=t=>[t.low.net,n===50?t.low.eligible:t.low.net,t.tickets[n].low.regular+t.tickets[n].low.fu-2*n]
 const blocks=Array.from({length:13},(_,i)=>{
  const rows=a.slice(i*180,(i+1)*180)
  return {count:rows.filter(take).length,values:rows.map(transform)}
 })
 const describe=blocks=>map(fields,k=>{
  const j=fields.indexOf(k),divisor=j===2?1:sum(blocks.map(t=>t.count))
  const momentsList=blocks.map(b=>moments(b.values.map(x=>x[j]),b.count))
  const exact=sum(momentsList.map(t=>t.expected))/divisor
  const sd=Math.sqrt(sum(momentsList.map(t=>t.variance)))/divisor
  const selected=sum(picked.filter(t=>t.segment<blocks.length).map(t=>transform(t)[j]))/divisor
  return {selected,exact,sd,diff:selected-exact}
 })
 return {blocks,n:picked.length,all:describe(blocks),early:describe(blocks.slice(0,12))}
}
function simulate(a){
 const rng=generator(1616),runs=10000
 const data=map(sizes,n=>pack(a,n)),samples=map(sizes,()=>map(fields,()=>[]))
 const order=Array.from({length:180},(_,i)=>i)
 for(let i=0;i<runs;i++){
  const totals=map(sizes,()=>[0,0,0])
  for(let b=0;b<13;b++){
   const perm=order.slice()
   for(let j=179;j>0;j--){
    const k=rng(j+1)
    ;[perm[j],perm[k]]=[perm[k],perm[j]]
   }
   for(const n of sizes){
    const {count,values}=data[n].blocks[b],t=totals[n]
    for(let k=0;k<count;k++){
     const x=values[perm[k]]
     t[0]+=x[0];t[1]+=x[1];t[2]+=x[2]
    }
   }
  }
  for(const n of sizes)fields.forEach((f,j)=>samples[n][f].push(totals[n][j]/(j===2?1:data[n].n)))
 }
 const summaries=map(sizes,n=>{
  const {all,early}=data[n]
  return {early,all:map(fields,k=>{
   const u=samples[n][k],t=all[k]
   return {...t,average:mean(u),lo:V.quantile(u,.05),hi:V.quantile(u,.95),
    greaterOrEqual:u.filter(x=>x>=t.selected-1e-10).length}
  })}
 })
 const campaign=a.filter(t=>t.dates[50].promo)
 const v=campaign.map(t=>t.low.eligible),omitted=v.map(x=>(sum(v)-x)/(v.length-1))
 return {runs,seed:1616,summaries,earlyHeat:map(['adjA','adjB'],field=>H.summarize(H.match(a.slice(0,2160),field))),
  special:{n:campaign.length,cold:campaign.filter(t=>t.tier==='cold').length,onlySix:mean(campaign.map(t=>t.low.net+t.low.sixth)),
   adjusted:mean(v),raw:mean(campaign.map(t=>t.low.raw+t.low.rawBonus)),
   omitMin:Math.min(...omitted),omitMax:Math.max(...omitted),
   highFu:a.filter(t=>t.high&&t.dates[50].fu).length,highPromo:campaign.filter(t=>t.high).length}}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 const file=__dirname+'/heat-random.json'
 const body=JSON.stringify(simulate(run().days),(_,v)=>typeof v==='number'?+v.toFixed(12):v,2)+'\n'
 if(args.length)fs.writeFileSync(file,body,{flag:'wx'})
 else assert.equal(body,fs.readFileSync(file,'utf8'))
 console.log('V16.16 · 同段同次数 10000 份日历、剔除末段与活动敏感性复算通过')
}
module.exports={simulate,moments}
