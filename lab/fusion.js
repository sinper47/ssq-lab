'use strict'
// Pure functions shared by the historical study and the signed-input forward view.
const Fusion=(()=>{
 const seq=n=>Array.from({length:n},(_,i)=>i)
 const ids=['V9.4','V9.5','P1','C1','B1','uniform']
 const check=x=>{if(!x)throw Error('融合模型输入未通过核验')}
 const sum=a=>a.reduce((p,x)=>p+x,0)
 function groupsOk(groups){
  check(groups.length===5)
  for(const q of groups)check(q.length===5&&new Set(q.map(t=>t.blue)).size===5&&q.every(t=>
   Number.isInteger(t.blue)&&t.blue>=1&&t.blue<=16&&t.red.length===6&&new Set(t.red).size===6&&
    t.red.every(v=>Number.isInteger(v)&&v>=1&&v<=33)))
 }
 const initial=()=>[60,180].map(()=>ids.map(()=>1))
 function mix(banks){
  check(banks.length===2&&banks.every(a=>a.length===6&&a.every(x=>Number.isSafeInteger(x)&&x>0)))
  return ids.map((_,i)=>banks.reduce((p,a)=>p+Math.round(1e9*a[i]/sum(a)),0))
 }
 // Likelihood relative to the uniform draw. Mean red overlap = 30*6/33.
 function ratio(q,d){
  const red=sum(q.map(t=>t.red.filter(v=>d.red.includes(v)).length))
  const blue=+q.some(t=>t.blue===d.blue)
  return (0.8+0.2*red*33/180)*(0.8+0.2*blue*16/5)
 }
 function update(banks,groups,d){
  groupsOk(groups)
  const evidence=groups.map(q=>ratio(q,d)).concat(1)
  const w=mix(banks)
  const score=a=>Math.log(sum(a.map((x,i)=>x*evidence[i]))/sum(a))
  const next=banks.map((a,j)=>{
   const rate=1/[60,180][j]
   const post=a.map((x,i)=>x*evidence[i]),z=sum(post)
   return post.map(p=>Math.round(1e9*((1-rate)*p/z+rate/6)))
  })
  return {next,log:score(w),equal:score(ids.map(()=>1))}
 }
 function labels(code,n,salt){
  check(/^\d{7}$/.test(code))
  const a=seq(n).map(i=>i+1)
  let seed=(Number(code)^salt)>>>0
  for(let i=n-1;i>0;i--){
   seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
   const j=Math.floor((seed>>>0)/4294967296*(i+1))
   ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
 }
 function rank(code,groups,banks){
  groupsOk(groups)
  const w=mix(banks),red=Array(34).fill(0),blue=Array(17).fill(0)
  groups.forEach((q,i)=>q.forEach(t=>{
   blue[t.blue]+=w[i]
   for(const v of t.red)red[v]+=w[i]
  }))
  return {red:labels(code,33,0x312eee63).sort((a,b)=>red[b]-red[a]),
   blue:labels(code,16,0x51a09fb2).sort((a,b)=>blue[b]-blue[a])}
 }
 const profiles={
  5:{even:[1,1,1,1,1],pair:[2,1,1,1],cover:[2,2,1],triple:[3,1,1],surplus:[3,2],four:[4,1],single:[5]},
  50:{even:[4,4,...Array(14).fill(3)],floor10:[20,...Array(15).fill(2)],floor5:[20,16,...Array(14).fill(1)],
   cover:[20,20,...Array(10).fill(1)],surplus:[21,21,...Array(8).fill(1)]}
 }
 const primary=n=>n===5?'cover':'floor10'
 function shape(n,key=primary(n)){
  const counts=profiles[n]?.[key]
  check(counts&&sum(counts)===n)
  const used=[0,0],q=[]
  counts.forEach((count,i)=>{
   const side=Number(used[0]>used[1])
   for(let k=0;k<count;k++){
    const shift=used[side]++
    const red=n===5?seq(6).map(j=>q.length*6+j+1):
     [0,1,3,8,12,18].map(x=>(shift+(side?-x:x)+31)%31+1).sort((a,b)=>a-b)
    q.push({red,blue:i+1})
   }
  })
  return q
 }
 function layout(order,n,key){
  return shape(n,key).map(t=>({red:t.red.map(x=>order.red[x-1]).sort((a,b)=>a-b),blue:order.blue[t.blue-1]}))
 }
 function current(db,i,S){
  const l=db.release13.locks[i],extra=db.release13.extras[i]
  check(extra?.target===l.target&&extra.parent===l.hash)
  return [...l.groups.slice(0,4),extra.groups[0]].map(S.unpack)
 }
 return {ids,initial,mix,ratio,update,rank,profiles,primary,shape,layout,current}
})()
if(typeof module!=='undefined')module.exports=Fusion
