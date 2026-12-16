// F10-1 • derived solely from the 28 original F96-1 panels and earlier draws.
function model10(){
 const names=['V9.4 主方案','V9.5 去重投票','随机分散','V10 A · 蓝球降重','V10 B · 仅重配','V10 C · 降重与重配','V10 D · 联合搜索']
 const seq=n=>Array.from({length:n},(_,i)=>i)
 const sum=a=>a.reduce((s,x)=>s+x,0),dot=(a,b)=>sum(a.map((v,i)=>v*b[i]))
 const all=x=>x.length===0?[[]]:x.flatMap((j,i)=>all(x.filter(n=>n!==j)).map(t=>[j,...t]))
 const perms=all(seq(5)),rlabels=seq(33).map(x=>x+1),blabels=seq(16).map(x=>x+1)
 const matrix=seq(34).map(()=>Array(17).fill(0))
 let n=0
 function update(d){
  const y=blabels.map(b=>Number(b===d.blue)-1/16)
  for(const r of rlabels){
   const x=Number(d.red.includes(r))-6/33
   for(const b of blabels)matrix[r][b]+=x*y[b-1]
  }
  n++
 }
 const prob=(r,prior)=>{
  const v=blabels.map((b,i)=>Math.exp(sum(r.map(x=>matrix[x][b]))/(170+n*.009)+prior[i]))
  const z=sum(v);return v.map(x=>x/z)
 }
 const cap=q=>q.length===5&&new Set(q.map(t=>t.blue)).size===5&&q.every((t,i)=>t.red.length===6&&new Set(t.red).size===6&&t.red.every(x=>rlabels.includes(x))&&blabels.includes(t.blue)&&q.slice(0,i).every(a=>a.red.filter(v=>t.red.includes(v)).length<=1))
 function pair(q,prior){
   const probs=q.map(t=>prob(t.red,prior))
   let best=-1,choice
   for(const perm of perms){
     let v=0
     for(let i=0;i<5;i++)v+=probs[i][q[perm[i]].blue-1]
     if(v>best){choice=perm;best=v}
   }
   return q.map((t,i)=>({red:t.red.slice(),blue:q[choice[i]].blue}))
 }
 function local(q,prior){
   const res=q.map(t=>({red:t.red.slice(),blue:t.blue}))
   for(let i=0;i<5;i++){
     const t=res[i],b=t.blue-1
     let best=prob(t.red,prior)[b],top=t.red
     const other=res.filter((_,k)=>i!==k)
     for(let j=0;j<6;j++){
       const rest=t.red.filter((_,h)=>j!==h)
       const blocked=new Set(other.filter(a=>a.red.some(x=>rest.includes(x))).flatMap(a=>a.red))
       for(const x of rlabels)if(!t.red.includes(x)&&!blocked.has(x)){
         const cand=rest.concat(x).sort((a,b)=>a-b),s=prob(cand,prior)[b]
         if(s>best){best=s;top=cand}
       }
     }
     t.red=top
   }
   return pair(res,prior)
 }
 function predict(panels){
   const base=panels[0],pool=panels.slice(2,24)
   const unique=new Map()
   for(const a of pool){
     const s=a.map(t=>t.blue).sort((a,b)=>a-b)
     if(new Set(s).size!==5)throw Error('蓝球集合不合法')
     unique.set(s.join('-'),blabels.map(b=>+s.includes(b)))
   }
   const rows=[...unique.values()]
   // Distinct votes get lower weight when they overlap heavily with other votes.
   const w=rows.map(x=>1/sum(rows.map(y=>(dot(x,y)/5)**2)))
   const score=blabels.map((b,j)=>dot(w,rows.map(x=>x[j]))/sum(w))
   const blues=base.map(t=>t.blue)
   const ranking=blabels.slice().sort((a,b)=>score[b-1]-score[a-1]||(+blues.includes(b))-(+blues.includes(a))||a-b)
   const take=ranking.slice(0,5),fresh=take.filter(v=>!blues.includes(v))
   const prior=score.map(z=>.12*(z-5/16))
   const alt=base.map(t=>({red:t.red.slice(),blue:take.includes(t.blue)?t.blue:fresh.shift()}))
   const both=pair(alt,prior)
   const arms=[base,panels[1],panels[27],alt,pair(base,Array(16).fill(0)),both,local(both,prior)]
   if(!arms.every(cap))throw Error('五注覆盖约束不满足')
   return {arms,prior,unique:unique.size}
 }
 function evaluate(pred,d){
   const ll=Math.log(prob(d.red,pred.prior)[d.blue-1]*16)
   const metrics=pred.arms.map(g=>{
    const hits=g.map(t=>t.red.filter(x=>d.red.includes(x)).length),idx=g.findIndex(t=>t.blue===d.blue)
    const max=Math.max(...hits),b=+(idx!==-1),m=b?hits[idx]:-1
    return {h:+(!!b||max>=4),b,r4:+(max>=4),r5:+(max>=5),r6:+(max===6),p3:+(m>=3),p4:+(m>=4),p5:+(m>=5),j:+(m===6),ref:b*hits.filter(x=>x>=3).length/5}
   })
   return {metrics,ll}
 }
 return {names,update,predict,evaluate,cap,prob}
}
if(typeof module!=='undefined')module.exports=model10
