'use strict'
const assert=require('node:assert/strict')
const D=require('./fusion-data.cjs'),T=require('./time-study.cjs'),db=require('../cloud.json')
const {total}=require('./value-shapes.cjs')
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length
const quantile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]
const windows=[30,60,120,180,360]
const fixed=162*3000+7695*200+137475*10+1043640*5
const fu=58500*15*5,six=1043640*5
const net=(a,b,extra=0)=>(a+15*b+fixed+extra)/total-2
const need=(a,extra=0)=>(2*total-fixed-extra-a)/15
const tax=cash=>cash>10000?cash*.2:0
function afterTax(q,a,b,extra,double=false){
 // When a ticket has all six reds, every other ticket has at most two.
 // Sum the entire group's payout on each of the 16 possible blue outcomes.
 const counts=Array(16).fill(0)
 for(const t of q)counts[t.blue-1]++
 let levy=0
 for(const k of counts){
  const unit=double?10:5
  if(k)levy+=k*tax(a+(k-1)*unit)
  levy+=(q.length-k)*tax(b+k*unit)
 }
 return net(a,b,extra)-levy/(total*q.length)
}
function csv(file,digest){
 const content=D.read(file)
 assert.equal(D.digest(content),digest)
 return content.trim().split('\n').slice(1).map(s=>s.split(','))
}
function series(){
 const pools=csv('value-pools.csv','fa0c1d1280c1694188e584485db9f627a4fdb842c6eaf52dd90577d2e8e8d629')
 const promo=csv('value-promo.csv','e603f48dc4060ae0716598ae62ee9a0cee9577b6a6512a526fa9e817844f3b19')
 const rows=T.national().filter(d=>d.code>=pools[0][0])
 const last=db.release13.locks.find(t=>t.source==='2026146')
 rows.push({...db.draws.find(t=>t.code===last.source),price:db.frozen.prices[last.source],counts:last.market.slice(2)})
 assert.equal(rows.length,pools.length)
 return rows.map((d,i)=>{
  const [code,pool]=pools[i]
  assert.equal(d.code,code)
  assert.ok(+pool>0&&d.price.p2m>0&&d.counts[1]>0)
  const row={code,date:d.date,pool:+pool,a:d.price.p1m,b:d.price.p2m,c1:d.counts[0],c2:d.counts[1]}
  if(code>='2026128'){
   const [id,c,b,s,h,u,k,v,url]=promo[+code-2026128]
   assert.deepEqual([id,+c,+b,+v,url],[code,row.c2,row.b,5,'https://www.gxcaipiao.com.cn/notice/detail/ssq/'+code+'.html'])
   if(d.counts.length>2)assert.equal(+s,d.counts[5])
   assert.ok(+h<=+c&&+k<=+s&&+c*b+h*u<=7e7)
   row.promo={h:+h,u:+u,k:+k}
  }
  return row
 })
}
function regime(code,pool,active){
 const special=code>='2026014'&&pool>=(active?3e8:15e8)
 return special?'fu':pool<1e8?'low':'ordinary'
}
function campaign(past){
 if(past.length>=19)assert.equal(past.at(-1).code,'2026146')
 let left=84e7,bonus=36e7
 const shares=[]
 for(const {promo:{h,u,k},b,c2} of past){
  assert.ok(left>0)
  if(bonus>0){
   // In the observed window the early-transfer condition was never met.
   assert.ok(bonus>=2e7&&h>0&&h*u<=2e7)
   const amount=Math.max(0,Math.min(2e7,7e7-(c2+1)*b))
   shares.push(Math.min(5e6,Math.floor(amount/(h+1))))
   bonus-=2e7
   left+=2e7-h*u
  }else assert.equal(h,0)
  left-=k*5
  if(bonus>0)assert.ok(left>k*5)
 }
 return {left,bonus,share:bonus===0?0:shares.length?mean(shares):null}
}
function makeModel(){
 const past=[],errors=[],promos=[]
 function predict(code){
  const last=past.at(-1)
  assert.ok(!last||code>last.code)
  const kind=regime(code,last?.pool,last?.kind==='fu')
  if(past.length<180)return {kind}
  const w=past.slice(-180),subset=w.filter(d=>d.kind===kind)
  const base=mean(w.map(d=>d.b))
  const b=(30*base+sum(subset.map(d=>d.b)))/(30+subset.length)
  const a=kind==='low'?5e6:1e7,extra=kind==='fu'?fu:0
  const recent=errors.slice(-180)
  const forecast={code,prior:last.code,pool:last.pool,kind,a,base,b,count:subset.length,
   low:recent.length?Math.max(0,b+quantile(recent,.05)):null,high:recent.length?b+quantile(recent,.95):null,
   regular:net(a,b),extra,withExtra:net(a,b,extra),required:need(a,extra),
   sensitivity:windows.map(n=>past.length<n?null:mean(past.slice(-n).map(d=>d.b))),
   firstStress:Math.min(a,quantile(w.map(d=>Math.floor(Math.min(1e8,(d.a||0)*d.c1)/(d.c1+1))),.05)),
   secondStress:quantile(w.map(d=>Math.floor(Math.min(7e7,d.b*d.c2)/(d.c2+1))),.05)}
  if(code>='2026128'){
   assert.equal(+code-2026128,promos.length)
   forecast.promo=campaign(promos)
  }
  return forecast
 }
 function observe(row,f){
  const {kind,b}=f
  if(b!=null){assert.equal(row.code,f.code);errors.push(row.b-b)}
  past.push({...row,kind})
  if(row.promo)promos.push(row)
 }
 return {predict,observe}
}
function economics(f,q){
 const active=q.length===50&&f.promo?.left>0,unit=active?f.promo.share:0
 const plus=f.extra+(active?six:0)
 const stressed=afterTax(q,f.firstStress,f.secondStress,f.extra)
 return {after:afterTax(q,f.a,f.b,f.extra),stressed,
  eligiblePre:unit==null?null:net(f.a,f.b+unit,plus),
  eligibleAfter:unit==null?null:afterTax(q,f.a,f.b+unit,plus,active)}
}
function decide(e,proof){
 const {announced,deadline,salesEnd,eligible,fee,credible}=proof
 if(![announced,deadline,salesEnd].every(t=>Number.isFinite(Date.parse(t)))||
    Date.parse(announced)>=Math.min(Date.parse(deadline),Date.parse(salesEnd))||
    !Number.isFinite(fee)||fee<0)return '资料缺失'
 if(eligible!==true||credible!==true||!Number.isFinite(e.stressed))return '条件不明'
 return e.stressed>fee?'模拟参与':'估值非正'
}
// These archived releases do not establish contemporaneous receipt or local closing times.
function conditions(f,date,templates){
 const deadline=date+'T19:55:00+08:00',out={deadline}
 for(const n of [5,50]){
  const e=economics(f,templates[n])
  out[n]={...e,reason:decide(e,{deadline})}
 }
 return out
}
module.exports={series,regime,makeModel,economics,conditions,decide,net,need,tax,afterTax,mean,sum,quantile,windows,fu,six}
