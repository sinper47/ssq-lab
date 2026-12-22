'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const X=require('./pairs-policy.cjs'),J=require('./joint-model.cjs'),P=require('./margin-policy.cjs')
const {map,encode}=require('./top-policy.cjs'),D=require('./fusion-data.cjs')
const results=require('./pairs-results.json'),notice=require('./pairs-notice.json')
const adjust=(v,c)=>{const t=Math.floor((v||0)*c/(c+1));return t-P.levy(t)}
// Partition outcomes into any large prize, or zero / one / multiple smaller prizes and no large one.
function bounds(days,threshold){
 let big=0,none=1,one=0,many=0
 for(const awards of days){
  let b=0,s=0
  for(const [prob,cash] of awards){
   assert.ok(prob>=0&&cash>=0)
   if(cash>=threshold)b+=prob
   else if(cash>0)s+=prob
  }
  assert.ok(b+s<=1)
  big+=(1-big)*b
  many=many*(1-b)+one*s
  one=one*(1-s-b)+none*s
  none*=1-b-s
 }
 assert.ok(Math.abs(big+none+one+many-1)<1e-10)
 return {lower:big,upper:big+many}
}
function incident(rows){
 const i=rows.findIndex(x=>x[0]===notice.code)
 const before=rows.slice(0,i),crowd=J.crowd()
 assert.equal(before.at(-1)[0],'2013035')
 before.forEach(row=>crowd.observe(row))
 const q=X.train(before.map(encode),crowd,notice.code).sample()[50].lower
 const row=rows[i],{sales,balls,counts,units}=notice
 assert.deepEqual(row.slice(1,7),[balls,sales,...counts.slice(0,2),...units.slice(0,2)])
 assert.deepEqual(require('./tier-counts.json')[i].slice(1),counts.slice(2))
 const t=require('./margin-study.cjs').settle(q,row)
 assert.equal(t.levels.indexOf('2'),40)
 assert.equal(t.gross,units[1]+10)
 const rest=results.trials[50].lower.withoutMax
 const split=Math.floor(units[1]*counts[1]/(counts[1]+1))+10
 return {code:notice.code,prefix:before.length,index:41,ticket:q[40],cash:t.gross,
  net:rest+t.gross,after:rest+t.gross-t.levy,splitNet:rest+split,splitAfter:rest+split-P.levy(split),
  withoutSecond:rest+10,withoutDraw:rest}
}
function study(){
 const rows=require('./top-source.cjs').rows()
 const actual=rows.slice(1201,3541)
 const weights=D.read('pairs-history.csv').trim().split('\n').slice(1).map((line,i)=>{
  const cells=line.split(',')
  assert.equal(cells[0],actual[i][0])
  return X.names.map((_,j)=>Number(cells[8+6*j]))
 })
 assert.equal(weights.length,actual.length)
 const budgets=map(X.sizes,n=>{
  const gap=n*P.sum(actual.map(t=>2-P.fixed-P.extra(t[0])))
  return {gap,...map(X.names,k=>{
   const j=X.names.indexOf(k)
   return map(['posted','adjusted'],mode=>bounds(actual.map((row,i)=>{
    const p=weights[i][j]*n/J.space
    const prize=d=>mode==='posted'?row[5+d]||0:adjust(row[5+d],row[3+d])
    return [[p,prize(0)],[p*15,prize(1)]]
   }),gap))
  })}
 })
 return {incident:incident(rows),budgets}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 const file=__dirname+'/pairs-gap.json',body=JSON.stringify(study(),(_,v)=>typeof v==='number'?+v.toFixed(12):v,2)+'\n'
 if(args.length)fs.writeFileSync(file,body,{flag:'wx'})
 else assert.equal(fs.readFileSync(file,'utf8'),body)
 console.log('V16.15 · 2013036 期第 41 注及两档浮动奖缺口复算通过')
}
module.exports={bounds,incident,study}
