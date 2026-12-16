'use strict'
// One possible replacement, preserving all five original blues and at least four red groups.
function repair12(old,forecast){
 const v=forecast.panels[0].model.v
 const mass=t=>Math.exp(t.slice(0,6).reduce((s,x)=>s+v[x-1],0))
 let gain=1e-12,best=old,slot=-1
 for(let j=0;j<5;j++){
  const rest=old.filter((_,i)=>i!==j)
  const dp=Array(7*16).fill(null)
  dp[0]={s:0,r:[]}
  for(const ball of forecast.reds){
   const mask=rest.reduce((m,t,i)=>m|(t.slice(0,6).includes(ball)?1<<i:0),0)
   for(let idx=95;idx>=0;idx--){
    const state=dp[idx]
    if(!state||(mask&idx))continue
    const key=(idx+16)|mask,s=state.s+v[ball-1]
    if(!dp[key]||s>dp[key].s)dp[key]={s,r:state.r.concat(ball)}
   }
  }
  for(let k=96;k<112;k++)if(dp[k]){
   const g=Math.exp(dp[k].s)-mass(old[j])
   if(g>gain+1e-12){
    slot=j;gain=g
    best=old.slice();best[j]=dp[k].r.slice().sort((x,y)=>x-y).concat(old[j][6])
   }
  }
 }
 return {slot,tickets:best}
}
if(typeof module!=='undefined')module.exports=repair12
