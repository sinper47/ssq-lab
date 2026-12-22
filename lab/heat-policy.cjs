'use strict'
const assert=require('node:assert/strict')
const V=require('./value-model.cjs'),J=require('./joint-model.cjs')
const {mean,sum}=V
const tier=rank=>rank<=4?'cold':rank<=12?'middle':'hot'
const poolClass=x=>x<1e8?'small':x<15e8?'normal':'large'
const dayTypes=['union','high','policy','onlyHigh','both','fu','promo']
function plan(history,forecast,n){
 assert.ok(history.length>=181&&[5,50].includes(n))
 const prior=history.at(-1)
 assert.ok(prior.code===forecast.prior&&prior.pool===forecast.pool&&prior.code<forecast.code)
 const threshold=V.quantile(history.slice(-181,-1).map(t=>t.pool),.75)
 const high=prior.pool>threshold,fu=forecast.kind==='fu',promo=n===50&&forecast.promo?.left>0
 const policy=fu||promo
 return {threshold,high,fu,promo,policy,union:high||policy,onlyHigh:high&&!policy,both:high&&policy}
}
const after=x=>x-V.tax(x)
const share=(v,c)=>Math.floor((v||0)*c/(c+1))
function additional(row){
 const {b,c2,promo}=row
 if(!promo?.h)return 0
 const room=Math.max(0,Math.min(2e7,7e7-(c2+1)*b))
 const plus=Math.min(5e6,Math.floor(room/(promo.h+1)))
 const basic=share(b,c2)
 return (after(basic+plus)-after(basic))*15/J.space
}
function extra(forecast,known){
 if(!forecast.promo?.left)return 0
 if(!forecast.promo.bonus)return V.six/J.space
 return known.length?V.six/J.space+mean(known):null
}
function match(rows,field,partition='poolGroup'){
 const strata=new Map()
 for(const t of rows){
  if(t.tier==='middle'||t[field]==null)continue
  const key=[t.segment,t[partition],t.regime].join('/')
  if(!strata.has(key))strata.set(key,{segment:t.segment,cold:[],hot:[]})
  strata.get(key)[t.tier].push(t[field])
 }
 const out=Array.from({length:13},()=>({mass:0,total:0,cold:0,hot:0}))
 for(const {segment,cold,hot} of strata.values()){
  const c=cold.length,h=hot.length
  if(!c||!h)continue
  const w=c*h/(c+h),t=out[segment]
  t.mass+=w;t.total+=w*(mean(cold)-mean(hot));t.cold+=c;t.hot+=h
 }
 return out
}
function summarize(parts){
 const valid=parts.filter(t=>t.mass>0)
 if(!valid.length)return null
 const total=sum(valid.map(t=>t.total)),mass=sum(valid.map(t=>t.mass))
 const omitted=valid.length>1?valid.map(t=>(total-t.total)/(mass-t.mass)):[]
 const recent=parts.slice(-2),recentMass=sum(recent.map(t=>t.mass))
 return {n:mass,estimate:total/mass,positive:valid.filter(t=>t.total>0).length,
  used:valid.length,byBlock:parts.map(t=>t.mass?t.total/t.mass:null),
  latest:recentMass?sum(recent.map(t=>t.total))/recentMass:null,
  omitMin:omitted.length?Math.min(...omitted):null,omitMax:omitted.length?Math.max(...omitted):null}
}
function contrast(parts){
 const result=summarize(parts)
 if(!result)return null
 const a=parts.filter(t=>t.mass).map(t=>t.total),den=2**a.length
 let hits=0
 for(let mask=0;mask<den;mask++){
  const v=sum(a.map((x,i)=>mask&(1<<i)?x:-x))
  if(Math.abs(v)>=Math.abs(sum(a))-1e-7)hits++
 }
 const adjusted=Math.min(1,2*hits/den)
 return {...result,cold:sum(parts.map(t=>t.cold)),hot:sum(parts.map(t=>t.hot)),
  hits,den,adjusted,stable:result.estimate>0&&result.positive>=10&&result.latest>0&&result.omitMin>0&&adjusted<.05}
}
module.exports={plan,dayTypes,additional,extra,share,after,tier,poolClass,match,summarize,contrast}
