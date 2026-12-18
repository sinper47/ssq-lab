'use strict'
const assert=require('node:assert/strict')
const reds=1107568,space=reds*16,zero=n=>Array(n).fill(0)
const choose=Array.from({length:34},()=>zero(7))
for(let n=0;n<=33;n++)for(let k=0;k<=Math.min(6,n);k++)
 choose[n][k]=!k?1:(choose[n-1][k-1]+choose[n-1][k])
assert.equal(choose[33][6],reds)
function rank(r){
 let n=0
 for(let j=0;j<6;j++)n+=choose[r[j]-1][j+1]
 return n
}
const bins=n=>[n%16,Math.floor(n/(reds/16))]
// Three categorical forecasts per projection. No tick from the target draw enters a forecast.
function channel(){
 const counts=Array.from({length:3},()=>Array.from({length:49},()=>new Float64Array(17)))
 let history=null
 function observe(h,b){
  const y=[h,b,(h+b)&15]
  if(history)for(let k=0;k<3;k++)for(const v of history){
   const row=counts[k][v];row[y[k]]++;row[16]++
  }
  history=[y[0],16+y[1],32+y[2],48]
 }
 function predict(){
  const [red,blue,cross]=counts.map(mat=>{
   const mass=zero(16)
   for(const j of history){
    const row=mat[j]
    for(let i=0;i<16;i++)mass[i]+=(row[i]+8)/(row[16]+128)/4
   }
   return mass
  })
  const joint=zero(256),rr=zero(16),bb=zero(16)
  let z=0
  for(let h=0;h<16;h++)for(let b=0;b<16;b++){
   const w=red[h]*blue[b]*cross[(h+b)&15]
   joint[h*16+b]=w;rr[h]+=w;bb[b]+=w;z+=w
  }
  // Ratios with respect to the exactly uniform red, blue and joint laws.
  return {joint:joint.map(w=>256*w/z),r:rr.map(w=>16*w/z),b:bb.map(w=>16*w/z)}
 }
 return {observe,predict}
}
function forecast(){
 const models=[channel(),channel()]
 return {
  observe(t){bins(rank(t)).forEach((h,i)=>models[i].observe(h,t[6]-1))},
  predict(){
   const [x,y]=models.map(m=>m.predict())
   const blue=x.b.map((v,j)=>(v+y.b[j])/2)
   const order=Array.from({length:16},(_,i)=>i).sort((a,b)=>blue[b]-blue[a]||a-b).slice(0,5)
   function red(n){return (x.r[n%16]+y.r[Math.floor(n/69223)])/2}
   function joint(n,b){return (x.joint[(n%16)*16+b]+y.joint[Math.floor(n/69223)*16+b])/2}
   return {order,blue,red,joint}
  }
 }
}
function random(id){
 let s=(Number(id)^0x4a313035)>>>0
 return n=>{s^=s<<13;s^=s>>>17;s^=s<<5;return Math.floor((s>>>0)/4294967296*n)}
}
function layout(next){
 const a=Array.from({length:33},(_,i)=>i+1)
 for(let i=0;i<30;i++){
  const j=i+next(33-i),v=a[j];a[j]=a[i];a[i]=v
 }
 const q=[]
 for(let j=0;j<30;j+=6)q.push(a.slice(j,j+6).sort((a,b)=>a-b))
 return q
}
// The log of observed six-red winning units relative to uniform ticket density.
function target(row){return Math.log((row[3]+row[4]+0.5)*2*reds/row[2])}
function features(r,prev){
 let odd=0,day=0,low=0,repeat=0,seven=0,adj=0,maxgap=0,seen=0,same=0,sum=0,tails=0
 for(let i=0;i<6;i++){
  const x=r[i],gap=i?x-r[i-1]:0
  sum+=x;odd+=x%2;day+=+(x>31);low+=+(x<=12)
  repeat+=+prev.includes(x);seven+=+(x===7||x===8)
  adj+=+(gap===1);maxgap=Math.max(maxgap,gap)
  seen|=1<<Math.floor((x-1)/11)
  const bit=1<<(x%10);same+=+!!(tails&bit);tails|=bit
 }
 const span=r[5]-r[0]
 return [1,(sum-102)/20,Math.abs(sum-102)/20,Math.abs(odd-3),day,low-2,repeat,+(repeat===0),seven,
   adj,+(adj>=2),maxgap/6,+(seen===7),same,(span-24)/6,+(r[0]===1),+(r[5]===33)]
}
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
function fit(XX,Xy){
 const n=Xy.length,mat=XX.map((r,i)=>r.concat(Xy[i]))
 for(let k=0;k<n;k++){
  const pivot=mat[k][k]
  assert.ok(pivot>0)
  for(let j=k;j<=n;j++)mat[k][j]/=pivot
  for(let i=0;i<n;i++)if(i!==k){
   const m=mat[i][k]
   for(let j=k;j<=n;j++)mat[i][j]-=m*mat[k][j]
  }
 }
 return mat.map(r=>r[n])
}
function crowd(){
 const N=17,xy=zero(N),xx=Array.from({length:N},(_,i)=>zero(N).map((v,j)=>i===j&&i?40:0))
 let coef=null,prev=[],count=0,total=0
 return {
  observe(row){
   const x=features(row[1],prev),y=target(row)
   prev=row[1].slice(0,6);total+=y;count++
   for(let i=0;i<N;i++){
    xy[i]+=x[i]*y
    for(let j=0;j<N;j++)xx[i][j]+=x[i]*x[j]
   }
   if(count>=817&&(count-817)%60===0)coef=fit(xx,xy)
  },
  estimate(r){return dot(coef,features(r,prev))},
  mean(){return total/count}
 }
}
const size=Array.from({length:32},(_,n)=>n.toString(2).replaceAll('0','').length)
function assign(ranks,m){
 const best=zero(32).fill(-Infinity),via=zero(32)
 best[0]=0
 for(let mask=1;mask<=31;mask++){
  const row=size[mask]-1
  for(let j=0;j<5;j++)if(mask&(1<<j)){
   const value=best[mask^(1<<j)]+m.joint(ranks[row],m.order[j])
   if(value>best[mask]){best[mask]=value;via[mask]=j}
  }
 }
 let mask=31
 const colors=zero(5)
 for(let i=4;i>=0;i--){colors[i]=m.order[via[mask]]+1;mask^=1<<via[mask]}
 return {colors,value:best[31]}
}
function pick(code,m,c){
 const next=random(code)
 const scores=[-Infinity,-Infinity],outputs=[]
 for(let step=0;step<128;step++){
  const q=layout(next),ranks=q.map(rank)
  const {colors,value}=assign(ranks,m)
  const p=(ranks.reduce((s,n)=>s+m.red(n),0)+value)/2
  const cost=c?q.reduce((s,t)=>s+c.estimate(t),0)*0.25:0
  const objectives=[p,p-cost]
  for(let j=0;j<2;j++)if(objectives[j]>scores[j]){
   scores[j]=objectives[j];outputs[j]=q.map((r,i)=>r.concat(colors[i]))
  }
  if(!step)outputs[2]=q.map((r,i)=>r.concat(m.order[i]+1))
 }
 return outputs
}
const pack=q=>q.map(t=>t.map(x=>String(x).padStart(2,'0')).join('')).join('')
const unpack=s=>s.match(/.{14}/g).map(t=>t.match(/../g).map(Number))
function swapColors(portfolio,blue,model){
 const {colors}=assign(portfolio.map(rank),{...model,order:blue.map(t=>t[6]-1)})
 return portfolio.map((r,j)=>r.slice(0,6).concat(colors[j]))
}
function tickets(code,forecastModel,b1){
 const model=forecastModel.predict()
 return swapColors(pick(code,model,null)[0],b1,model)
}
module.exports={reds,space,rank,bins,forecast,crowd,target,assign,layout,pick,pack,unpack,swapColors,tickets}
