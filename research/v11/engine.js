'use strict'
function orderResearch(){
 const start=2045, lookback=360, poolN=134596*8, whole=17721088
 const redAny=[0,0,0,0,5*190/134596,5*(5*171+19)/134596,5*(15*153+6*18+1)/134596]
 // For h winners in the pool, count tickets with at least four, out of C(24,6).
 const mask=[[1,5,6,7,8,9],[1,2,10,11,12,13],[2,3,6,14,15,16],[3,4,17,18,19,20],[4,5,21,22,23,24]]
 const reds=Array.from({length:33},(_,i)=>i+1),blues=reds.slice(0,16)
 function rng(key){return ()=>{key=(key+0x6D2B79F5)|0;let z=Math.imul(key^(key>>>15),1|key);z=(z+Math.imul(z^(z>>>7),61|z))^z;return ((z^(z>>>14))>>>0)/4294967296}}
 function shuffle(a,r){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));const x=a[j];a[j]=a[i];a[i]=x}return a}
 function norm(v,l,h){
  let avg=0,ss=0
  for(let j=l;j<h;j++)avg+=v[j]
  avg/=(h-l)
  for(let j=l;j<h;j++)ss+=(v[j]-avg)**2
  let sd=Math.sqrt(ss/(h-l))||1
  for(let j=l;j<h;j++)v[j]=(v[j]-avg)/sd
 }
 function factory(strict=false){
  const pos=Array.from({length:204},()=>new Int32Array(49)),un=Array.from({length:34},()=>new Int32Array(49))
  const x=new Float64Array(49),y=new Float64Array(49)
  let prev,usable=false
  function update(order,blue,conflict){
   if(prev){
    for(let i=0;i<6;i++){
      const u=un[prev[i]],v=pos[34*i+prev[i]]
      for(let k=0;k<7;k++){
        const j=k<6?order[k]-1:32+blue
        u[j]++
        if(usable){
         // Sum (6 * exact-position matches - number of common red balls).
         for(let l=0;l<6;l++)pos[34*l+prev[i]][j]--
         v[j]+=6
        }
      }
    }
   }
   prev=order;usable=!(strict&&conflict)
  }
  function predict(code,arm=0){
   x.fill(0);y.fill(0)
   for(let i=0;i<6;i++){
     const u=un[prev[i]],v=pos[34*i+prev[i]]
     for(let j=0;j<49;j++){x[j]+=u[j];if(usable)y[j]+=v[j]}
   }
   norm(x,0,33);norm(x,33,49);norm(y,0,33);norm(y,33,49)
   let v=arm===1?x:y
   if(!arm){for(let j=0;j<49;j++)y[j]=(x[j]+y[j])*.5}
   const tie=i=>Math.imul((i^Number(code)),2654435761)>>>0
   const r=reds.slice().sort((a,b)=>v[b-1]-v[a-1]||tie(a)-tie(b)).slice(0,24)
   const b=blues.slice().sort((a,b)=>v[32+b]-v[32+a]||tie(a+33)-tie(b+33)).slice(0,8)
   const strength=r.reduce((s,i)=>s+v[i-1],0)/24+b.reduce((s,i)=>s+v[i+32],0)/8
   return {r,b,strength}
  }
  return {predict,update}
 }
 function layout(code,q){
  const rnd=rng(Number(code)^0x1a23f957),r=shuffle(q.r.slice().sort((a,b)=>a-b),rnd),b=shuffle(q.b.slice().sort((a,b)=>a-b),rnd)
  return mask.map((idx,i)=>[idx.map(j=>r[j-1]).sort((a,b)=>a-b),b[i]])
 }
 function measure(tix,r,b){
   const n=tix.map(([a])=>a.filter(v=>r.includes(v)).length)
   const blue=tix.findIndex(t=>t[1]===b),match=blue<0?-1:n[blue],best=Math.max(...n)
   return {hit:+(blue>=0||best>=4),blue:+(blue>=0),r4:+(best>=4),r5:+(best>=5),r6:+(best===6),p3:+(match>=3),p4:+(match>=4),p5:+(match>=5),jack:+(match===6)}
 }
 function pool(q,red,blue){
   let h=0
   for(let j=0;j<6;j++)h+=q.r.includes(red[j])
   const b=+q.b.includes(blue)
   return {h,inBlue:b,keep:+(b&&h===6),mean:5*b/8+(1-5*b/8)*redAny[h]}
 }
 function run(data,arm=0,strict=false,permutation=0,next=null){
  const f=factory(strict),queue=[],result=[],rnd=rng(permutation)
  let keep=0,mean=0
  for(let t=0;t<data.length+(next?1:0);t++){
   const code=t===data.length?next:data[t][0]
   let q
   if(t>=(permutation?start:start-lookback)){
    q=f.predict(code,arm)
    if(!permutation){
      const threshold=queue.length===lookback?queue.slice().sort((a,b)=>a-b)[269]:null
      q.threshold=threshold;q.take=threshold!==null&&q.strength>threshold
      queue.push(q.strength);if(queue.length>lookback)queue.shift()
      if(t>=start)q.tickets=layout(code,q)
    }
   }
   if(t===data.length)return {result,forecast:{code,...q}}
   const [,order,b,flag]=data[t]
   if(t>=start){
     const a=pool(q,order,b)
     if(permutation){keep+=a.keep;mean+=a.mean}
     else result.push({code,...q,...a,...measure(q.tickets,order,b)})
   }
   f.update(permutation?shuffle(order.slice(),rnd):order,b,flag)
  }
  return permutation?[keep,mean/(data.length-start)]:{result}
 }
 return {run,pool,measure,layout,factory,redAny,start,mask,poolN,whole}
}
if(typeof module!=='undefined')module.exports=orderResearch
