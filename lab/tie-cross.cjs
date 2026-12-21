'use strict'
// Post-hoc precision check. Keep the original 1,000 paths untouched.
// Use a separate sfc32 stream and sample actual labels by partial Fisher-Yates.
const fs=require('node:fs'),assert=require('node:assert/strict')
const P=require('./tie-policy.cjs'),D=require('./fusion-data.cjs'),S=require('./tie-study.cjs')
function stream(){
 let a=1709,b=271828182,c=314159265,d=1
 function next(){
  const t=(a+b+d)|0
  d=(d+1)|0;a=b^(b>>>9);b=(c+(c<<3))|0
  c=(((c<<21)|(c>>>11))+t)|0
  return t>>>0
 }
 for(let i=0;i<32;i++)next()
 return n=>{
  const limit=4294967296-4294967296%n
  let x=next()
  while(x>=limit)x=next()
  return x%n
 }
}
function draw(bins,blueBin,red,next){
 red.fill(0)
 for(const {pos,wins} of bins){
  for(let j=0;j<wins;j++){
   const k=j+next(pos.length-j)
   const v=pos[k];pos[k]=pos[j];pos[j]=v
   red[v]=1
  }
 }
 return blueBin[next(blueBin.length)]
}
const paths=10000
function account(){
 const series=()=>new Float64Array(paths)
 return {net:series(),fixed:series(),high:series(),tax:series(),first:series(),second:series()}
}
function add(a,j,t,cost){
 const gross=t.regular+t.fu
 a.net[j]+=gross-cost
 a.fixed[j]+=t.fixed+t.fu-cost
 a.high[j]=Math.max(a.high[j],gross)
 a.tax[j]+=gross>10000?gross/5:0
 a.first[j]+=t.first;a.second[j]+=t.second
}
function build(){
 const next=stream(),red=new Uint8Array(34)
 const tracks=P.objects(P.sizes,()=>P.objects(P.arms,account))
 const history=P.history()
 for(const [i,{groups,d}] of D.panels().entries()){
  const setup=P.prepare(d.code,groups),policy=i<384?null:history.choose()
  const {obs}=history.settle(setup,d)
  if(!policy)continue
  const bins=obs.bins.filter(b=>b.wins).map(b=>({...b,pos:Int32Array.from(b.pos)}))
  for(let j=0;j<paths;j++){
   const blue=draw(bins,obs.blueBin,red,next)
   for(const n of P.sizes){
    const a=S.score(P.forms[n].base,red,blue,d,obs.special)
    const b=S.score(P.forms[n].test,red,blue,d,obs.special)
    add(tracks[n].base,j,a,n*2);add(tracks[n].test,j,b,n*2)
    add(tracks[n].dynamic,j,policy[n].arm==='test'?b:a,n*2)
   }
  }
 }
 return P.objects(P.sizes,n=>P.objects(P.arms,k=>{
  const t=tracks[n][k],count=f=>t.net.filter(f).length
  return {paths,positive:count(x=>x>0),afterTax:count((x,i)=>x>t.tax[i]),withoutMax:count((x,i)=>x>t.high[i]),
   fixedPositive:t.fixed.filter(v=>v>0).length,first:t.first.reduce((a,b)=>a+b,0),second:t.second.reduce((a,b)=>a+b,0),
   net:S.quantiles(t.net),fixed:S.quantiles(t.fixed)}
 }))
}
if(require.main===module){
 const data=JSON.stringify(build(),null,2)+'\n'
 if(process.argv[2]==='--write')fs.writeFileSync(__dirname+'/tie-cross.json',data,{flag:'wx'})
 else assert.equal(data,D.read('tie-cross.json'))
 console.log('V16.10 · 另 10,000 条配对回放核验通过')
}
module.exports={draw,stream}
