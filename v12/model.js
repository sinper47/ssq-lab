'use strict'
// Zero-based arrays inside the model. The public draw and ticket format is [six sorted reds, blue].
function v12Model(){
 const seq=n=>Array.from({length:n},(_,i)=>i)
 const red=seq(33),blue=seq(16),sizes=[33,16],counts=[6,1]
 const N=1107568, universe=N*16, rates={hit:5836380/universe,r6:5/N,first:5/universe,second:75/universe,keep:38760/N,joint:38760*5/universe}
 const roles=['均匀','60 期正向','60 期反向','360 期正向','360 期反向','间隔正向','间隔反向','转移正向','转移反向']
 const blank=n=>Array(n).fill(0),sum=a=>a.reduce((s,x)=>s+x,0)
 function normalize(v){
  const avg=sum(v)/v.length,sd=Math.sqrt(sum(v.map(x=>(x-avg)**2))/v.length)||1
  return v.map(x=>(x-avg)/sd)
 }
 function dist(v,k){
  // e_k(exp(v)) is the normalizer of the product-weight distribution on k-subsets.
  const dp=blank(k+1);dp[0]=1
  for(const x of v){const w=Math.exp(x);for(let j=k;j>0;j--)dp[j]+=w*dp[j-1]}
  return {v,logZ:Math.log(dp[k]),base:Math.log(k===6?N:16)}
 }
 function ll(d,actual){return sum(actual.map(x=>d.v[x]))-d.logZ+d.base}
 function features(history,c){
  const n=sizes[c],recent=blank(n),full=blank(n),gaps=Array(n).fill(360),after=blank(n)
  const prior=history[359][c]
  for(let t=0;t<360;t++){
   const group=history[t][c]
   for(const x of group){
    full[x]++;if(t>=300)recent[x]++;gaps[x]=359-t
   }
   if(t===359)continue
   const weight=group.reduce((v,x)=>v+Number(prior.includes(x)),0)
   if(weight)for(const x of history[t+1][c])after[x]+=weight
  }
  return [recent,full,gaps.map(x=>Math.log1p(x)),after]
 }
 function panel(history,c,queue){
  const n=sizes[c],k=counts[c],experts=[dist(blank(n),k)]
  for(const values of features(history,c)){
   const z=normalize(values)
   for(const direction of [.1,-.1])experts.push(dist(z.map(x=>x*direction),k))
  }
  const scores=experts.map((_,j)=>queue.reduce((v,row)=>v+row[j],0)*.5)
  const mx=Math.max(...scores),w=scores.map(x=>Math.exp(x-mx)),total=sum(w),weights=w.map(x=>x/total)
  const model=dist(seq(n).map(i=>sum(experts.map((d,j)=>weights[j]*d.v[i]))),k)
  const rank=seq(n).sort((a,b)=>model.v[b]-model.v[a]||a-b).map(x=>x+1)
  return {model,rank,experts,weights}
 }
 function place(r,b,v){
  const groups=seq(5).map(()=>[]);let p=0
  for(let j=0;j<5;j++){
   for(let i=j+1;i<5;i++){groups[i].push(r[p]);groups[j].push(r[p++])}
   groups[j].push(r[p++],r[p++])
   groups[j].sort((x,y)=>x-y)
  }
  const strength=g=>sum(g.map(x=>v[x-1]))
  groups.sort((a,b)=>strength(b)-strength(a))
  return groups.map((g,i)=>[...g,b[i]])
 }
 function valid(ticket){
  return Array.isArray(ticket)&&ticket.length===7&&ticket.every((x,i)=>Number.isInteger(x)&&x>0&&x<=(i===6?16:33)&&(i===0||i===6||ticket[i-1]<x))
 }
 function score(tickets,actual){
  const nums=actual.slice(0,6),hits=tickets.map(t=>t.slice(0,6).filter(x=>nums.includes(x)).length)
  const blue=tickets.findIndex(t=>t[6]===actual[6]),m=Math.max(...hits),same=blue<0?-1:hits[blue]
  return {hit:+(blue>=0||m>=4),blue:+(blue>=0),r4:+(m>=4),r5:+(m>=5),r6:+(m===6),p4:+(same>=4),p5:+(same>=5),first:+(same===6),second:+(m===6&&same!==6)}
 }
 function machine(){
  const history=[],queues=[[],[]];let pred=null
  function forecast(){
   if(history.length<360)return null
   if(pred)return pred
   const [r,b]=[0,1].map(i=>panel(history,i,queues[i]))
   const reds=r.rank.slice(0,20),blues=b.rank.slice(0,5)
   pred={reds,blues,tickets:place(reds,blues,r.model.v),panels:[r,b]}
   return pred
  }
  function update(t){
   if(!valid(t))throw Error('开奖号码格式错误')
   const actual=[t.slice(0,6).map(x=>x-1),[t[6]-1]],q=forecast()
   let extra=null
   if(q){
    const keep=+t.slice(0,6).every(x=>q.reds.includes(x))
    const [rl,bl]=q.panels.map(({model,experts},c)=>{
     queues[c].push(experts.map(e=>ll(e,actual[c])))
     if(queues[c].length>180)queues[c].shift()
     return ll(model,actual[c])
    })
    extra={keep,joint:+(keep&&q.blues.includes(t[6])),rl,bl}
   }
   history.push(actual);if(history.length>360)history.shift()
   pred=null;return extra
  }
  return {forecast,update}
 }
 function ticketString(t){return t.map(x=>String(x).padStart(2,'0')).join('')}
 function pack(q){return q.map(ticketString).join(' / ')}
 function unpack(s){return s.split(' / ').map(v=>v.match(/../g).map(Number))}
 function publish(q){return {reds:q.reds,blues:q.blues,tickets:q.tickets}}
 return {machine,score,dist,ll,roles,valid,rates,pack,unpack,publish,N}
}
if(typeof module!=='undefined')module.exports=v12Model
