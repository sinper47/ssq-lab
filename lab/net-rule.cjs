'use strict'
const F=require('./fusion.js'),Z=require('./frontier.cjs'),W=require('./width.cjs')
const sizes=[5,50],windows=[30,60,120,180,360],arms=['A','B','C','D','E','U']
const sum=a=>a.reduce((p,v)=>p+v,0)
const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]))
const ids=F.ids.map((_,i)=>i)
function likelihood(groups,d){
 return [
  groups.map(q=>.8+.2*sum(q.map(t=>t.red.filter(x=>d.red.includes(x)).length))*33/180).concat(1),
  groups.map(q=>.8+.2*Number(q.some(t=>t.blue===d.blue))*16/5).concat(1)
 ]
}
function create(){
 return {banks:F.initial(),blue:[],sums:[[ids.map(()=>0)],[ids.map(()=>0)]]}
}
function weights(prefix){
 const end=prefix.length-1
 const splits=windows.map(w=>{
  const logs=prefix[end].map((x,i)=>x-prefix[Math.max(0,end-w)][i])
  const peak=Math.max(...logs),raw=logs.map(x=>Math.exp(x-peak)),den=sum(raw)
  return raw.map(x=>x/den)
 })
 return {splits,mean:ids.map(i=>sum(splits.map(p=>p[i]))/windows.length)}
}
function gate(series){
 return series.length>=180&&[0,60,120].every(i=>sum(series.slice(series.length-i-60,series.length-i))>0)
}
function pick(state,code,groups){
 const [red,blue]=state.sums.map(weights)
 const labels=Z.relabel(Array.from({length:33},(_,i)=>({red:[i+1],blue:1+i%16})),code)
 const neutral=labels.slice(0,16).map(t=>t.blue)
 function rank(w,k){
  const counts=Array(34).fill(0)
  groups.forEach((q,i)=>q.forEach(t=>{for(const x of (k==='r'?t.red:[t.blue]))counts[x]+=Math.round(1e9*w[i])}))
  return (k==='r'?labels.map(t=>t.red[0]):neutral.slice()).sort((i,j)=>counts[j]-counts[i])
 }
 const up=gate(state.blue)
 const r=rank(red.mean,'r'),b=rank(blue.mean,'b')
 const orders={B:{red:r,blue:neutral},C:{red:r,blue:up?b:neutral},D:F.rank(code,groups,F.initial()),
  E:F.rank(code,groups,state.banks),U:{red:r,blue:b}}
 windows.forEach((w,i)=>{orders['B'+w]={red:rank(red.splits[i],'r'),blue:neutral}})
 return {up,red,blue,orders,groups,code}
}
function baskets(choice,n){
 const {orders,groups,code}=choice
 return {A:n===5?groups[0]:W.expand(code,groups[0]),
  ...Object.fromEntries(Object.entries(orders).map(([k,order])=>[k,F.layout(order,n)]))}
}
function settleState(state,choice,draw){
 const obs=likelihood(choice.groups,draw)
 const scores=[choice.red,choice.blue].map((v,j)=>Math.log(dot(v.mean,obs[j])))
 state.blue.push(scores[1])
 for(const [j,a] of state.sums.entries())a.push(a.at(-1).map((x,i)=>x+Math.log(obs[j][i])))
 state.banks=F.update(state.banks,choice.groups,draw).next
 return scores
}
function select(history,n){
 if(history.length!==180)throw Error('需要 180 期先前记录')
 const net=k=>sum(history.map(t=>t[n][k].gross))-360*n
 const winner=arms.reduce((p,q)=>net(q)>net(p)?q:p)
 const before=net(winner),stress=before-Math.max(...history.map(t=>t[n][winner].gross))
 return {winner,before,stress,active:stress>0}
}
module.exports={sizes,windows,arms,sum,create,gate,pick,baskets,settleState,select,likelihood}
