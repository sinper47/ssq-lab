'use strict'
const assert=require('node:assert/strict')
const {space}=require('./joint-model.cjs'),{mean,sum}=require('./value-model.cjs')
const six=1043640
const markets=['salesLow','salesMid','salesHigh','poolRest','poolHigh','other','fu','promo']
function describe(red,prev){
 const count=red.filter(v=>v%2).length
 return {over31:red.some(x=>x>31),adjacent:red.filter((x,j)=>j&&x===red[j-1]+1).length>=2,
  repeat:red.some(x=>prev.includes(x)),sameTail:new Set(red.map(x=>x%10)).size<6,
  zones:new Set(red.map(x=>Math.floor((x-1)/11))).size===3,parity:Math.abs(count-3)>=2}
}
function sales(past){
 assert.ok(past.length>=181)
 const prior=past.at(-1),a=past.slice(-181,-1).sort((x,y)=>x-y)
 return {prior,lo:a[44],hi:a[134],market:prior<=a[44]?'salesLow':prior>a[134]?'salesHigh':'salesMid'}
}
function stability(rows){
 if(!rows.length)return null
 const sums=Array.from({length:13},()=>({amount:0,n:0}))
 for(const r of rows){
  const x=sums[r.segment]
  x.amount+=r.effect;x.n++
 }
 const active=sums.filter(t=>t.n),total=sum(active.map(t=>t.amount)),n=rows.length
 const used=active.length,positive=active.filter(t=>t.amount>0).length
 const worst=used<2?null:Math.min(...active.map(t=>(total-t.amount)/(n-t.n)))
 const latest=rows.filter(t=>t.segment>=11)
 const raw=mean(rows.map(t=>t.raw))
 let extreme=0
 for(let m=0;m<2**used;m++){
  const v=sum(active.map((x,j)=>m&(1<<j)?x.amount:-x.amount))
  if(Math.abs(v)+1e-10>=Math.abs(total))extreme++
 }
 const p8=Math.min(1,markets.length*extreme/(2**used))
 return {n,used,positive,effect:total/n,raw,latest:latest.length?mean(latest.map(t=>t.effect)):null,
  worst,p8,byBlock:sums.map(t=>t.n?t.amount/t.n:null),
  stable:used>=10&&positive>=used*.75&&total>0&&raw>0&&worst>0&&p8<.05}
}
function threshold(net,{q=1,fee=0,B=0,L=0}={}){
 assert.ok(Number.isFinite(net)&&q>=0&&q<=1&&Number.isFinite(fee)&&fee>=0)
 for(const x of [B,L])assert.ok(Number.isSafeInteger(x)&&x>=0)
 const value=(b,l)=>net-fee+q*(12*b+six*l)/space
 function minimum(weight,other){
  if(net-fee+q*other/space>0)return 0
  if(!q)return null
  return Math.max(0,Math.floor(((fee-net)*space/q-other)/weight)+1)
 }
 return {q,fee,B,L,net:value(B,L),needB:minimum(12,six*L),needL:minimum(six,12*B)}
}
function funds(c,b,h,needB){
 const room=Math.max(0,7e7-(c+1)*b),budget=Math.min(2e7,room)
 return {room,budget,shared:Math.min(5e6,Math.floor(budget/(h+1))),required:(h+1)*needB,
  maxIncludingUs:needB===0?null:needB>5e6?0:Math.floor(budget/needB),withinCap:needB<=5e6&&(h+1)*needB<=room}
}
module.exports={markets,describe,sales,stability,threshold,funds}
