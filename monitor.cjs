'use strict'
// Frozen prospective engine. Only draw inputs change. No retroactive archive.
let rows=[],states={};const sortR=a=>a.slice().sort((x,y)=>x-y),names=["均匀基准","长期贝叶斯","窗口20","窗口60","窗口120","窗口240","指数15","指数60","指数120","遗漏假设","条件转移","冷号60","固定融合","动态融合","动态融合+收缩","在线择优"],opNames=["原动态融合","仅改红球","多窗投票 4+1","多窗投票 3+2","短期变化 4+1","短期变化 3+2","条件转移 4+1","条件转移 3+2","间隔校准 4+1","间隔校准 3+2"],spreadRate=0.32934659542348643,m4prior=[0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.18181818181818182,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625,0.0625];
function probs(t,red){
 let n=red?33:16,k=red?6:1,p=k/n,ws=[20,60,120,240],dec=[15,60,120].map(w=>Math.exp(-1/w))
 let st=states[n]??={i:0,a:Array.from({length:n},()=>({v:[],all:0,ew:[0,0,0],w:[0,0,0,0],gap:0,c:[0,0],d:[0,0]}))}
 for(;st.i<t;st.i++){
 let i=st.i
 st.a.forEach((s,j)=>{
 let h=+(red?rows[i].red.includes(j+1):rows[i].blue===j+1)
 if(i){let prev=s.v[i-1];s.c[prev]+=h;s.d[prev]++}
 s.v.push(h);s.all+=h;s.gap=h?0:s.gap+1
 ws.forEach((w,z)=>s.w[z]+=h-(s.v[i-w]||0))
 dec.forEach((q,z)=>s.ew[z]=s.ew[z]*q+h-(s.v[i-600]||0)*q**600)
 })
 }
 let a=st.a.map(s=>{
 let w=s.w.map((v,z)=>(v+40*p)/(Math.min(t,ws[z])+40)),u=s.v[t-1]
 return [p,(s.all+100*p)/(t+100),...w,...s.ew.map((v,z)=>(v+40*p)/((1-dec[z]**Math.min(t,600))/(1-dec[z])+40)),p*(.8+.2*Math.min(2,s.gap*p)),(s.c[u]+100*p)/(s.d[u]+100),Math.max(.001,2*p-w[1])]
 })
 return Array.from({length:12},(_,m)=>normalize(a.map(x=>x[m]),k))
}
function normalize(a,k){let s=a.reduce((x,y)=>x+y);return a.map(x=>x*k/s)}
function mix(a,w){return a[0].map((_,j)=>a.reduce((s,v,i)=>s+v[j]*w[i],0)/w.reduce((s,v)=>s+v,0))}
function pick(a,k,t){return a.map((v,i)=>({v,i,h:Math.imul((i+1)^(t*1237),2654435761)>>>0})).sort((a,b)=>b.v-a.v||a.h-b.h).slice(0,k).map(x=>x.i+1)}
function forecast(ema,t=rows.length){
 let rr=probs(t,true),bb=probs(t,false),w=ema.map(v=>Math.exp(-1000*(v-Math.min(...ema)))),best=ema.indexOf(Math.min(...ema))
 for(let a of [rr,bb]){
 let fixed=mix(a,Array(12).fill(1)),dynamic=mix(a,w)
 a.push(fixed,dynamic,dynamic.map((v,j)=>(v+a[0][j])/2),a[best])
 }
 return names.map((_,i)=>({red:pick(rr[i],6,t).sort((a,b)=>a-b),blue:pick(bb[i],1,t+91)[0],p:rr[i].concat(bb[i])}))
}
function match(v,a){
 const r=v.red.reduce((s,h)=>s+a.red.includes(h),0),b=+(v.blue===a.blue)
 const level=(b?[6,6,6,5,4,3,1]:[0,0,0,0,5,4,2])[r]
 return {r,b,level,amount:[0,null,null,3000,200,10,5][level]}
}
function measure(set,a){
 let q=set.map(v=>match(v,a)),wins=q.filter(x=>x.level).length
 return {wins,hit:+!!wins,red:q.reduce((s,x)=>s+x.r,0),blue:q.reduce((s,x)=>s+x.b,0),best:Math.max(...q.map(x=>x.r)),fixed:q.reduce((s,x)=>s+(x.amount||0),0),unpriced:q.filter(x=>x.amount===null).length,levels:q.map(x=>x.level)}
}
function upcoming(last){
 let d=new Date(last.date)
 do{d.setUTCDate(d.getUTCDate()+1)}while(![0,2,4].includes(d.getUTCDay()))
 let expected=d.toISOString().slice(0,10),target=expected.slice(0,4)===last.code.slice(0,4)?String(+last.code+1):expected.slice(0,4)+'001'
 return {expected,target,source:last.code}
}
function randomStream(key){
 let s=key>>>0
 return ()=>{s=(s+0x6D2B79F5)|0;let z=Math.imul(s^(s>>>15),1|s);z=(z+Math.imul(z^(z>>>7),61|z))^z;return ((z^(z>>>14))>>>0)/4294967296}
}
function shuffle(n,rand){
 let a=Array.from({length:n},(_,i)=>i+1)
 for(let i=n-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function disjoint(r,b){
 return Array.from({length:5},(_,i)=>({red:sortR(r.slice(i*6,i*6+6)),blue:b[i]}))
}
function randomSet(rand,spread=false){
 return spread?disjoint(shuffle(33,rand),shuffle(16,rand)):Array.from({length:5},()=>({red:sortR(shuffle(33,rand).slice(0,6)),blue:1+Math.floor(rand()*16)}))
}
function rotated(r,b){
 return Array.from({length:5},(_,i)=>({red:sortR(r.slice(3*i,3*i+6)),blue:b[i]}))
}
function loss(v,a){return v.p.reduce((s,p,i)=>s+(p-Number(i<33?a.red.includes(i+1):a.blue===i-32))**2,0)/49}
function weights(bank){
 const raw=bank.map(a=>Math.exp(Math.max(-1.4,Math.min(1.4,.4*a[0]+.6*a[1])))),sum=raw.reduce((a,b)=>a+b)
 return raw.map(v=>.4/raw.length+.6*v/sum)
}
function learn(bank,models,a,red){
 const base=red?36/33:1/16,sd=red?Math.sqrt(6*6/33*27/33*27/32):Math.sqrt(15/256)
 bank.forEach((v,i)=>{
 let q=match(models[i+1],a),s=((red?q.r:q.b)-base)/sd
 ;[30,120].forEach((w,k)=>{let decay=Math.exp(-1/w);v[k]=decay*v[k]+Math.sqrt(1-decay*decay)*s})
 })
}
function feedback(models,scores,t){
 const raw=scores.map(x=>Math.exp(.13*(x-Math.max(...scores)))),s=raw.reduce((a,b)=>a+b)
 const w=raw.map(x=>.2/raw.length+.8*x/s),red=Array(33).fill(0),blue=Array(16).fill(0)
 const ballots=models.map(({p},i)=>{
   const r=pick(p.slice(0,33),33,t),b=pick(p.slice(33),5,t+91)
   r.forEach((x,j)=>red[x-1]+=w[i]*(33-j))
   b.forEach(x=>blue[x-1]+=w[i])
   return disjoint(r,b)
 })
 return {q:disjoint(pick(red,33,t),pick(blue,5,t+91)),w,ballots}
}
function updateFeedback(scores,ballots,a){
 for(let i=0;i<scores.length;i++){
   const hit=ballots[i].some(q=>q.blue===a.blue||q.red.filter(n=>a.red.includes(n)).length>=4)
   scores[i]=Math.exp(-1/120)*scores[i]+Number(hit)-spreadRate
 }
}
function fiveValid(q){
 return Array.isArray(q)&&q.length===5&&q.every(v=>Array.isArray(v?.red)&&v.red.length===6&&v.red.every(n=>Number.isInteger(n)&&n>=1&&n<=33)&&Number.isInteger(v.blue)&&v.blue>=1&&v.blue<=16)
}
function cycle(all){
 let feedbackScores=Array(11).fill(0)
 rows=all;states={}
 let ema=Array(12).fill(0),make=()=>Array.from({length:11},()=>[0,0]),R=make(),B=make(),history=[],prev=null
 for(let t=120;t<=all.length;t++){
 let models=forecast(ema,t),wr=weights(R),wb=weights(B),base=models.slice(1,12)
 let candidate=feedback(base,feedbackScores,t)
 let rr=mix(base.map(v=>v.p.slice(0,33)),wr),bb=mix(base.map(v=>v.p.slice(33)),wb)
 let reds=pick(rr,33,t),blues=pick(bb,16,t+91),rand=randomStream((+all[t-1].code)^0x73ae931)
 let sets=[disjoint(reds,blues),randomSet(rand,true),randomSet(rand),...[3,11,13].map(i=>rotated(pick(models[i].p.slice(0,33),33,t),pick(models[i].p.slice(33),16,t+91)))]
 models.push({...sets[0][0],p:rr.concat(bb)})
 if(t===all.length)return {history,sets,models,wr,wb,prev,challenger:candidate.q,votes:candidate.w,...upcoming(all.at(-1))}
 const draw=all[t],stats=sets.map(v=>measure(v,draw)),one=models.map(v=>{let {r,b,level}=match(v,draw);return {r,b,level,loss:loss(v,draw)}})
 history.push({draw,stats,sets,one,challenger:candidate.q,trialStats:measure(candidate.q,draw)});
 updateFeedback(feedbackScores,candidate.ballots,draw);prev={wr,wb}
 ema=ema.map((v,i)=>.97*v+.03*one[i].loss)
 learn(R,models,draw,true);learn(B,models,draw,false)
 }
}
function opFrame(){
 const band=k=>[1,3,7,15,31,63].filter(t=>k>=t).length
 const gaps=Array(16).fill(0),bands=Array.from({length:7},()=>[0,0])
 const counts=Array(16).fill(0),recent=counts.slice(),slow=counts.slice(),past=[]
 const pairs=Array.from({length:16},()=>Array(16).fill(0))
 const windows=[30,90,180,365],freq=windows.map(()=>Array(16).fill(0))
 function update(ball){
   const j=ball-1
   if(past.length)pairs[past.at(-1)][j]++
   for(let i=0;i<16;i++){
     const y=+(i===j),v=bands[band(gaps[i])]
     v[0]+=y;v[1]++;gaps[i]=y?0:gaps[i]+1
     recent[i]=recent[i]*Math.exp(-1/12)+y
     slow[i]=slow[i]*Math.exp(-1/96)+y
   }
   counts[j]++
   windows.forEach((w,h)=>{freq[h][j]++;if(past.length>=w)freq[h][past.at(-w)]--})
   past.push(j)
 }
 function rank(b){
   const idx=Array(16)
   b.forEach((x,i)=>idx[x-1]=i)
   const votes=counts.map((_,i)=>freq.reduce((s,v)=>s+v.reduce((n,x)=>n+(x<v[i]?1:x===v[i]?.5:0),0),0))
   const shift=recent.map((x,i)=>x*(1-Math.exp(-1/12))-slow[i]*(1-Math.exp(-1/96)))
   const pair=counts.map((v,i)=>[1,2,3].reduce((s,d)=>{
     const row=pairs[past.at(-d)],p=(v+8)/(past.length+128)
     return s+(row[i]-row.reduce((x,y)=>x+y,0)*p)/(d*(counts[past.at(-d)]+32))
   },0))
   const gap=gaps.map(k=>{const [a,n]=bands[band(k)];return (a+16)/(n+256)})
   return [votes,shift,pair,gap].map(signals=>b.slice(0,10).sort((x,y)=>signals[y-1]-signals[x-1]||idx[x-1]-idx[y-1]))
 }
 return {update,rank}
}
function opTickets(model,t,frame){
 const red=pick(model.p.slice(0,33),33,t),b=pick(model.p.slice(33),16,t+91)
 const stride=blue=>blue.slice(0,5).map((ball,i)=>({blue:ball,red:sortR(red.slice(5*i,5*i+6))}))
 const original=rotated(red,b),control=stride(b)
 const candidates=frame.rank(b).flatMap(r=>[4,3].map(k=>{
   const keep=b.slice(0,k)
   return stride(keep.concat(r.filter(x=>!keep.includes(x))))
 }))
 return [original,control,...candidates]
}
function opRoll(input,warm=yWarm){
 const savedRows=rows,savedState=states
 try{
   rows=warm.concat(input);states={}
   const frame=opFrame(),out=[]
   warm.forEach(v=>frame.update(v.blue))
   let ema=Array(12).fill(0)
   for(let t=120;t<rows.length;t++){
     const models=forecast(ema,t),sets=opTickets(models[13],t,frame)
     const draw=rows[t],obs=sets.map(q=>measure(q,draw))
     out.push({draw,sets,obs})
     frame.update(draw.blue)
     ema=ema.map((v,i)=>.97*v+.03*loss(models[i],draw))
   }
   return out
 }finally{rows=savedRows;states=savedState}
}
function gSelect(history){
 const bank=opNames.map(()=>[0,0])
 return history.map(x=>{
   const scores=bank.map(([a,b])=>.4*a+.6*b)
   const chosen=scores.indexOf(Math.max(...scores))
   const result=x.obs[chosen]
   const limit=+x.obs.some(q=>q.hit)
   x.obs.forEach((q,i)=>{
     for(let j=0;j<2;j++){
       const decay=Math.exp(-1/[30,120][j])
       bank[i][j]=decay*bank[i][j]+(1-decay)*q.hit
     }
   })
   return {draw:x.draw,chosen,result,limit,ref:x.obs[0],scores}
 })
}
function gIndependent(input,warm=yWarm){
 const blank=()=>Array(16).fill(0)
 const contexts=Array.from({length:19},blank)
 const individual=Array(33).fill(0),pairs=Array.from({length:33},()=>Array(33).fill(0))
 let prev=null,seen=0
 function keys(x){return [x.blue-1,16+Math.max(0,Math.min(2,x.red.filter(n=>n%2).length-2))]}
 function learnDraw(d){
   if(prev)for(const k of keys(prev))contexts[k][d.blue-1]++
   for(const a of d.red){
     individual[a-1]++
     for(const b of d.red)if(a!==b)pairs[a-1][b-1]++
   }
   seen++;prev=d
 }
 warm.forEach(learnDraw)
 return input.map((draw,t)=>{
   const cond=keys(prev).map(k=>contexts[k])
   const dens=cond.map(v=>{const total=v.reduce((s,h)=>s+h,0);return v.map(h=>(h+8)/(total+128))})
   const b=pick(dens[0].map((v,i)=>v+dens[1][i]),5,t+91)
   const pool=pick(individual,33,t).map(v=>v-1)
   const groups=b.map(blue=>{
     const reds=[pool.shift()]
     while(reds.length<6){
       let pos=0,best=-Infinity
       for(let k=0;k<pool.length;k++){
         const x=pool[k]
         let s=0
         for(const a of reds)s+=(pairs[x][a]+4)/(individual[x]*individual[a]/seen+4)
         if(s>best){best=s;pos=k}
       }
       reds.push(pool.splice(pos,1)[0])
     }
     return {red:sortR(reds.map(h=>h+1)),blue}
   })
   const result=measure(groups,draw)
   learnDraw(draw)
   return {draw,groups,result}
 })
}
function m4obs(d){
 const a=Array(49).fill(0)
 for(const x of d.red)a[x-1]=1
 a[d.blue+32]=1
 return a
}
function m4normal(a){
 const b=a.map(v=>Math.max(.001,Math.min(.8,v)))
 return normalize(b.slice(0,33),6).concat(normalize(b.slice(33),1))
}
function m4ridge(){
 const d=49*3,P=new Float64Array(d*d),W=new Float64Array(d*49)
 for(let i=0;i<d;i++)P[i*d+i]=1/512
 return hist=>{
  const x=new Float64Array(d)
  for(let i=0;i<d;i++)x[i]=hist.at(-1-Math.floor(i/49)).v[i%49]-m4prior[i%49]
  const z=new Float64Array(d),raw=m4prior.slice()
  let den=1
  for(let i=0;i<d;i++){
    let a=0
    for(let j=0;j<d;j++)a+=P[i*d+j]*x[j]
    z[i]=a;den+=a*x[i]
    for(let j=0;j<49;j++)raw[j]+=W[i*49+j]*x[i]
  }
  return {pred:m4normal(raw),learn(y){
    for(let i=0;i<d;i++){
      const gain=z[i]/den
      for(let j=0;j<d;j++)P[i*d+j]-=gain*z[j]
      for(let j=0;j<49;j++)W[i*49+j]+=gain*(y[j]-raw[j])
    }
  }}
 }
}
function m4kernel(hist){
 const v=m4prior.map(p=>p*256)
 const sim=(a,b)=>a.v[b.red[0]]+a.v[b.red[1]]+a.v[b.red[2]]+a.v[b.red[3]]+a.v[b.red[4]]+a.v[b.red[5]]+1.5*a.v[b.blue]
 const now=hist.at(-1),last=hist.at(-2)
 for(let j=2;j<hist.length;j++){
   const w=Math.exp(.65*(sim(now,hist[j-1])-1.2)+.32*(sim(last,hist[j-2])-1.2))
   const label=hist[j]
   for(let k=0;k<6;k++)v[label.red[k]]+=w
   v[label.blue]+=w
 }
 return normalize(v.slice(0,33),6).concat(normalize(v.slice(33),1))
}
function m4loss(p,y,k){
 let s=0
 for(let j=k?33:0;j<(k?49:33);j++)s+=(y[j]-p[j])**2
 return s
}
function m4blend(scores,A){
 const weights=scores.map(row=>{
   const best=Math.min(...row)
   return normalize(row.map(v=>Math.exp(-2*(v-best))),1)
 })
 return {p:m4prior.map((_,i)=>A.reduce((s,p,j)=>s+weights[+(i>=33)][j]*p[i],0)),weights}
}
function m4es(a){
 const c=[1,0,0,0,0,0,0]
 for(let i=0;i<a.length;i++)for(let j=Math.min(i+1,6);j>0;j--)c[j]+=a[i]*c[j-1]
 return c
}
function m4sets(p,t){
 const r=pick(p.slice(0,33),33,t),b=pick(p.slice(33),5,t+91)
 const odds=p.slice(0,33).map(v=>v/(1-v))
 const denom=m4es(odds)[6]
 const layouts=[0,1,2].map(layout=>b.map((blue,i)=>{
   const start=layout===1?5*i:6*i
   const red=layout===2?[0,1,2,3,4,5].map(j=>r[i+5*j]):r.slice(start,start+6)
   return {red:sortR(red),blue}
 }))
 let best=-1,chosen=0
 layouts.forEach((q,j)=>{
    let score=0
    for(const v of q){
      const inside=m4es(v.red.map(k=>odds[k-1]))
      let s=0,s2=0
      for(let i=0;i<33;i++)if(!v.red.includes(i+1)){s2+=s*odds[i];s+=odds[i]}
      score+=inside[4]*s2+inside[5]*s+inside[6]
    }
    if(score>best){best=score;chosen=j}
 })
 const blueMass=b.reduce((s,k)=>s+p[32+k],0)
 return {q:layouts[chosen],layout:chosen,bMass:blueMass,rMass:best/denom}
}
function m4run(warm,data){
 const hist=[],ridge=m4ridge(),records=[],scores=[[0,0,0],[0,0,0]]
 function step(draw,test){
   if(hist.length<3){hist.push({v:m4obs(draw),red:draw.red.map(k=>k-1),blue:32+draw.blue});return}
   const a=ridge(hist),b=m4kernel(hist),sources=[a.pred,b,m4prior]
   const blend=m4blend(scores,sources),preds=[a.pred,b,blend.p]
   const predictions=test?preds.map(p=>m4sets(p,hist.length)):null
   const obs=m4obs(draw)
   if(test){
     const obsStats=predictions.map(({q})=>measure(q,draw))
     records.push({draw,source:hist.at(-1).code,obs:obsStats,predictions,weights:blend.weights,
       probs:preds.map(p=>p.slice(33)),brier:preds.map(p=>m4loss(p,obs,1))})
   }
   for(let k=0;k<2;k++)for(let j=0;j<sources.length;j++)scores[k][j]+=m4loss(sources[j],obs,k)
   a.learn(obs)
   hist.push({code:draw.code,v:obs,red:draw.red.map(k=>k-1),blue:32+draw.blue})
 }
 warm.forEach(d=>step(d,false))
 data.forEach(d=>step(d,true))
 return records
}
function rGroups(r,b){
 const g=Array.from({length:5},(_,i)=>[r[10+i],r[19-i]])
 let k=0
 for(let j=0;j<5;j++)for(const d of [1,2]){
   g[(j+d)%5].push(r[k]);g[(j+5-d)%5].push(r[k++])
 }
 return g.map((red,i)=>({red:sortR(red),blue:b[i]}))
}
function rRank(m,t){
 return pick(m.p.slice(33),16,t+91)
}
function rPlan(){
 const beta=Array(11).fill(0),memory=Array.from({length:12},()=>[0])
 return function predict(m,t){
   const r=pick(m[13].p.slice(0,33),33,t)
   const ranks=[m[13],...m.slice(1,12)].map(v=>rRank(v,t))
   const n=memory[0].length-1
   const scores=memory.map(hist=>{
     if(n<180)return 0
     const c=[0,60,120].map(j=>hist[n-j]-hist[n-j-60])
     return 3*Math.min(...c)+hist[n]-hist[n-180]
   })
   const id=scores.indexOf(Math.max(...scores))
   const x=Array.from({length:16},(_,j)=>ranks.slice(1).map(list=>(7.5-list.indexOf(j+1))/7.5))
   const z=x.map(vec=>vec.reduce((s,v,i)=>s+v*beta[i],0))
   const exp=z.map(q=>Math.exp(q-Math.max(...z))),s=exp.reduce((a,b)=>a+b)
   const learned=n<60?ranks[0]:pick(z,5,t+91)
   const sets=[ranks[0],ranks[id],learned].map(b=>rGroups(r,b))
   return {sets,afterDraw(blue){
     memory.forEach((hist,i)=>hist.push(hist.at(-1)+Number(ranks[i].slice(0,5).includes(blue))))
     for(let i=0;i<beta.length;i++){
       const avg=exp.reduce((q,e,j)=>q+e*x[j][i]/s,0)
       beta[i]=.995*beta[i]+.04*(x[blue-1][i]-avg)
     }
   }}
 }
}
function rDataset(data,existing){
 const oldRows=rows,oldStates=states
 try{
   const history=existing||cycle(data).history
   rows=data;states={}
   const predict=rPlan()
   let ema=Array(12).fill(0)
   return history.slice(0,data.length-120).map((h,i)=>{
     const t=i+120,m=forecast(ema,t),choice=predict(m,t)
     const q=[h.sets[5],...choice.sets,h.sets[0],h.challenger,h.sets[1]]
     const draw=data[t],obs=q.map(set=>measure(set,draw))
     choice.afterDraw(draw.blue)
     ema=ema.map((v,k)=>.97*v+.03*h.one[k].loss)
     return {draw,q,obs}
   })
 }finally{rows=oldRows;states=oldStates}
}
function blue95(all,sets){
 const unique=new Set(),votes=Array(17).fill(0)
 for(const family of all){
  const group=family.map(t=>t.blue).sort((a,b)=>a-b)
  if(new Set(group).size!==5)throw Error('蓝球校验失败')
  const key=group.join('-')
  if(unique.has(key))continue
  unique.add(key)
  for(const x of group)votes[x]++
 }
 const original=sets.map(t=>t.blue)
 const low=original.slice().sort((a,b)=>votes[a]-votes[b]||b-a)[0]
 const high=Array.from({length:16},(_,i)=>i+1).filter(i=>!original.includes(i)).sort((a,b)=>votes[b]-votes[a]||a-b)[0]
 const gap=votes[high]-votes[low]
 const next=sets.map(t=>({red:t.red.slice(),blue:gap>=2&&t.blue===low?high:t.blue}))
 return {next,gap,unique:unique.size}
}
function v94replay(warm,input,refs,dummy=[1,2,3,4,5,6]){
 const next=upcoming(input.at(-1))
 const data=input.concat({date:next.expected,code:next.target,red:dummy,blue:dummy[0]})
 const full=warm.concat(data),h=cycle(full).history,one=rDataset(full,h),two=opRoll(data,warm)
 const sel=gSelect(two),ind=gIndependent(data,warm),four=m4run(warm,data)
 let archive;const hits=[],total=Array(22).fill(0),output=[]
 let prevYear=0,chosen=0,yearly=null
 function reduceOverlap(base,all){
  const count=Array(34).fill(0)
  for(const set of all)for(const t of set)for(const b of t.red)count[b]++
  const sets=base.map(t=>({red:t.red.slice(),blue:t.blue}))
  let edits=0
  for(;;){
   const bad=[]
   sets.forEach(({red},i)=>{
    for(const x of red){
     const n=sets.filter(t=>t.red.includes(x)&&t.red.filter(v=>red.includes(v)).length>=2).length
     if(n>1)bad.push({i,x,n})
    }
   })
   if(!bad.length)break
   const {i,x}=bad.sort((a,b)=>b.n-a.n||count[a.x]-count[b.x]||a.i-b.i||a.x-b.x)[0]
   const v=Array.from({length:33},(_,j)=>j+1).filter(y=>sets.every(t=>!t.red.includes(y))).sort((a,b)=>count[b]-count[a]||a-b)[0]
   sets[i].red=sortR(sets[i].red.filter(t=>t!==x).concat(v))
   if(++edits>30)throw Error('组合检查异常')
  }
  return {sets,edits}
 }
 for(let i=0;i<h.length;i++){
  const p=h[i],draw=data[i],yr=+draw.date.slice(0,4)+Number(draw.date.slice(5)>'12-13')
  const all=[...four[i].predictions.map(t=>t.q),two[i].sets[sel[i].chosen],ind[i].groups,p.sets[0],p.challenger,p.sets[5],p.sets[3],p.sets[4],...one[i].q.slice(1,4),...two[i].sets.slice(1)]
  if(all.length!==22)throw Error('候选数不符')
  if(yr!==prevYear){
   if(yr>=2017){
    chosen=total.indexOf(Math.max(...total))
    const best=chosen,a=hits.at(-1),b=hits.at(-2)
    for(let k=0;k<22;k++)if(a[k]>a[best]&&b[k]>b[best]&&a[k]+b[k]>a[chosen]+b[chosen])chosen=k
   }
   prevYear=yr;yearly=Array(22).fill(0);hits.push(yearly)
  }
  if(yr>=2017){
   const {sets,edits}=reduceOverlap(all[chosen],all)
   if(i===input.length)archive={chosen,groups:[sets,blue95(all,sets).next,...all,all[chosen],sets.map((t,k)=>({...t,blue:all[11][k].blue})),sets.map((t,k)=>({...t,blue:all[18][k].blue})),p.sets[1]]};const done=i<input.length,result=done?measure(sets,draw):null,ref=refs[output.length]
   if(ref&&(!done||ref[0]!==draw.code||ref[1]!==chosen||ref[2]!==result.hit||ref[3]!==edits||ref[4]!==+(result.best>=4)||ref[5]!==result.blue))throw Error('历史校验未通过 '+draw.code)
   const alt=blue95(all,sets)
   const blueHit=q=>done?+q.some(t=>t.blue===draw.blue):null
   const b95=blueHit(alt.next),h95=done?+(b95||result.best>=4):null
   const withRed=k=>done?+(blueHit(all[k])||result.best>=4):null
   const rec95=[h95,b95,alt.gap,alt.unique,withRed(18),withRed(11)]
   if(ref?.[6]&&ref[6].some((v,k)=>v!==rec95[k]))throw Error('新方案逐期核验失败 '+draw.code)
   output.push({rec95,alternative:alt.next,code:draw.code,date:draw.date,chosen,sets,edits,hit:result?.hit??null,blue:result?.blue??null,best:result?.best??null})
  }
  if(i<input.length)all.forEach((q,j)=>{let v=measure(q,draw).hit;yearly[j]+=v;total[j]+=v})
 }
 if(output.length<=refs.length)throw Error('历史数据不完整')
 return {next,output,archive}
}

const warm96=[{"code":"2011027","date":"2011-03-10","red":[13,18,21,22,25,26],"blue":1},{"code":"2011028","date":"2011-03-13","red":[1,4,5,14,16,17],"blue":1},{"code":"2011029","date":"2011-03-15","red":[1,4,9,10,20,31],"blue":7},{"code":"2011030","date":"2011-03-17","red":[2,9,19,24,25,33],"blue":10},{"code":"2011031","date":"2011-03-20","red":[16,17,24,28,29,32],"blue":12},{"code":"2011032","date":"2011-03-22","red":[3,5,7,13,14,15],"blue":15},{"code":"2011033","date":"2011-03-24","red":[2,8,12,13,19,29],"blue":4},{"code":"2011034","date":"2011-03-27","red":[13,14,17,19,24,31],"blue":8},{"code":"2011035","date":"2011-03-29","red":[13,14,18,20,27,31],"blue":2},{"code":"2011036","date":"2011-03-31","red":[2,11,20,22,24,31],"blue":5},{"code":"2011037","date":"2011-04-03","red":[1,3,4,6,17,25],"blue":11},{"code":"2011038","date":"2011-04-05","red":[2,14,15,19,23,24],"blue":12},{"code":"2011039","date":"2011-04-07","red":[3,7,10,16,24,29],"blue":13},{"code":"2011040","date":"2011-04-10","red":[5,11,14,24,26,28],"blue":13},{"code":"2011041","date":"2011-04-12","red":[4,10,12,13,30,32],"blue":13},{"code":"2011042","date":"2011-04-14","red":[5,13,15,17,19,21],"blue":15},{"code":"2011043","date":"2011-04-17","red":[4,13,14,17,25,31],"blue":4},{"code":"2011044","date":"2011-04-19","red":[3,14,16,26,27,31],"blue":9},{"code":"2011045","date":"2011-04-21","red":[2,16,17,20,26,32],"blue":8},{"code":"2011046","date":"2011-04-24","red":[9,17,18,26,29,30],"blue":8},{"code":"2011047","date":"2011-04-26","red":[4,13,23,25,27,33],"blue":14},{"code":"2011048","date":"2011-04-28","red":[10,14,18,25,26,27],"blue":15},{"code":"2011049","date":"2011-05-01","red":[1,11,17,18,27,31],"blue":14},{"code":"2011050","date":"2011-05-03","red":[4,5,19,22,28,29],"blue":15},{"code":"2011051","date":"2011-05-05","red":[1,7,11,14,15,16],"blue":14},{"code":"2011052","date":"2011-05-08","red":[4,5,8,19,27,28],"blue":8},{"code":"2011053","date":"2011-05-10","red":[3,6,10,12,22,30],"blue":15},{"code":"2011054","date":"2011-05-12","red":[8,11,16,17,22,33],"blue":8},{"code":"2011055","date":"2011-05-15","red":[8,13,16,17,29,32],"blue":16},{"code":"2011056","date":"2011-05-17","red":[13,16,19,20,23,25],"blue":10},{"code":"2011057","date":"2011-05-19","red":[4,6,20,21,26,33],"blue":2},{"code":"2011058","date":"2011-05-22","red":[7,18,22,30,32,33],"blue":6},{"code":"2011059","date":"2011-05-24","red":[24,26,27,29,31,33],"blue":16},{"code":"2011060","date":"2011-05-26","red":[10,11,13,21,27,31],"blue":1},{"code":"2011061","date":"2011-05-29","red":[2,3,8,13,19,21],"blue":3},{"code":"2011062","date":"2011-05-31","red":[4,8,9,10,29,30],"blue":3},{"code":"2011063","date":"2011-06-02","red":[4,6,13,15,18,19],"blue":5},{"code":"2011064","date":"2011-06-05","red":[3,6,7,29,30,33],"blue":2},{"code":"2011065","date":"2011-06-07","red":[4,16,23,25,27,29],"blue":3},{"code":"2011066","date":"2011-06-09","red":[4,6,14,17,30,32],"blue":12},{"code":"2011067","date":"2011-06-12","red":[17,19,20,24,25,27],"blue":12},{"code":"2011068","date":"2011-06-14","red":[3,7,10,15,19,24],"blue":10},{"code":"2011069","date":"2011-06-16","red":[2,13,16,18,24,30],"blue":12},{"code":"2011070","date":"2011-06-19","red":[1,3,5,12,21,28],"blue":12},{"code":"2011071","date":"2011-06-21","red":[1,2,15,22,28,30],"blue":2},{"code":"2011072","date":"2011-06-23","red":[1,6,10,11,18,27],"blue":12},{"code":"2011073","date":"2011-06-26","red":[3,4,5,12,17,21],"blue":14},{"code":"2011074","date":"2011-06-28","red":[2,21,26,28,29,32],"blue":1},{"code":"2011075","date":"2011-06-30","red":[7,9,10,12,31,32],"blue":13},{"code":"2011076","date":"2011-07-03","red":[6,19,21,26,32,33],"blue":13},{"code":"2011077","date":"2011-07-05","red":[1,7,8,15,26,29],"blue":10},{"code":"2011078","date":"2011-07-07","red":[3,5,13,20,22,29],"blue":9},{"code":"2011079","date":"2011-07-10","red":[3,14,15,16,24,29],"blue":5},{"code":"2011080","date":"2011-07-12","red":[2,7,9,25,31,32],"blue":9},{"code":"2011081","date":"2011-07-14","red":[6,14,19,23,25,32],"blue":12},{"code":"2011082","date":"2011-07-17","red":[7,16,17,20,25,26],"blue":4},{"code":"2011083","date":"2011-07-19","red":[7,16,18,24,28,29],"blue":6},{"code":"2011084","date":"2011-07-21","red":[9,10,12,16,18,32],"blue":15},{"code":"2011085","date":"2011-07-24","red":[3,6,11,21,24,31],"blue":10},{"code":"2011086","date":"2011-07-26","red":[6,7,9,12,17,24],"blue":9},{"code":"2011087","date":"2011-07-28","red":[2,3,4,5,18,28],"blue":1},{"code":"2011088","date":"2011-07-31","red":[3,9,17,20,21,29],"blue":4},{"code":"2011089","date":"2011-08-02","red":[1,2,11,24,29,30],"blue":12},{"code":"2011090","date":"2011-08-04","red":[2,5,14,18,21,25],"blue":16},{"code":"2011091","date":"2011-08-07","red":[9,15,21,23,28,30],"blue":3},{"code":"2011092","date":"2011-08-09","red":[5,10,17,26,31,32],"blue":4},{"code":"2011093","date":"2011-08-11","red":[4,7,11,13,23,30],"blue":9},{"code":"2011094","date":"2011-08-14","red":[9,11,12,17,18,19],"blue":5},{"code":"2011095","date":"2011-08-16","red":[3,7,8,10,23,24],"blue":5},{"code":"2011096","date":"2011-08-18","red":[1,4,7,13,14,19],"blue":15},{"code":"2011097","date":"2011-08-21","red":[9,17,19,20,21,26],"blue":16},{"code":"2011098","date":"2011-08-23","red":[3,7,20,21,22,32],"blue":5},{"code":"2011099","date":"2011-08-25","red":[10,12,13,21,26,27],"blue":14},{"code":"2011100","date":"2011-08-28","red":[7,11,21,23,31,32],"blue":5},{"code":"2011101","date":"2011-08-30","red":[6,10,19,23,29,31],"blue":6},{"code":"2011102","date":"2011-09-01","red":[1,5,13,21,27,31],"blue":11},{"code":"2011103","date":"2011-09-04","red":[4,5,10,13,15,16],"blue":12},{"code":"2011104","date":"2011-09-06","red":[9,10,16,20,25,29],"blue":9},{"code":"2011105","date":"2011-09-08","red":[4,6,23,25,27,28],"blue":1},{"code":"2011106","date":"2011-09-11","red":[2,11,12,14,24,32],"blue":14},{"code":"2011107","date":"2011-09-13","red":[4,9,16,17,22,29],"blue":15},{"code":"2011108","date":"2011-09-15","red":[2,17,22,26,29,33],"blue":10},{"code":"2011109","date":"2011-09-18","red":[1,3,9,15,16,33],"blue":15},{"code":"2011110","date":"2011-09-20","red":[12,14,21,26,28,33],"blue":12},{"code":"2011111","date":"2011-09-22","red":[1,3,5,20,25,27],"blue":4},{"code":"2011112","date":"2011-09-25","red":[3,5,16,18,23,24],"blue":15},{"code":"2011113","date":"2011-09-27","red":[6,10,11,25,32,33],"blue":5},{"code":"2011114","date":"2011-09-29","red":[1,14,15,16,30,32],"blue":9},{"code":"2011115","date":"2011-10-02","red":[7,8,9,12,17,33],"blue":16},{"code":"2011116","date":"2011-10-04","red":[1,7,11,12,17,27],"blue":5},{"code":"2011117","date":"2011-10-06","red":[8,10,19,26,28,30],"blue":4},{"code":"2011118","date":"2011-10-09","red":[5,6,11,14,20,21],"blue":10},{"code":"2011119","date":"2011-10-11","red":[9,12,14,19,28,32],"blue":1},{"code":"2011120","date":"2011-10-13","red":[4,14,17,28,30,33],"blue":7},{"code":"2011121","date":"2011-10-16","red":[4,14,22,25,32,33],"blue":2},{"code":"2011122","date":"2011-10-18","red":[10,12,18,26,27,31],"blue":3},{"code":"2011123","date":"2011-10-20","red":[1,4,5,14,19,28],"blue":16},{"code":"2011124","date":"2011-10-23","red":[9,18,19,26,31,32],"blue":16},{"code":"2011125","date":"2011-10-25","red":[3,10,15,24,27,32],"blue":8},{"code":"2011126","date":"2011-10-27","red":[3,7,13,18,23,26],"blue":16},{"code":"2011127","date":"2011-10-30","red":[16,19,22,23,27,29],"blue":11},{"code":"2011128","date":"2011-11-01","red":[9,11,14,17,19,23],"blue":12},{"code":"2011129","date":"2011-11-03","red":[7,10,11,21,23,26],"blue":6},{"code":"2011130","date":"2011-11-06","red":[7,14,18,23,25,32],"blue":15},{"code":"2011131","date":"2011-11-08","red":[2,7,9,17,21,25],"blue":1},{"code":"2011132","date":"2011-11-10","red":[2,5,12,13,25,33],"blue":7},{"code":"2011133","date":"2011-11-13","red":[12,14,20,21,25,31],"blue":16},{"code":"2011134","date":"2011-11-15","red":[1,2,6,7,30,31],"blue":10},{"code":"2011135","date":"2011-11-17","red":[12,13,17,20,25,26],"blue":12},{"code":"2011136","date":"2011-11-20","red":[2,4,6,20,22,31],"blue":7},{"code":"2011137","date":"2011-11-22","red":[2,11,18,23,30,33],"blue":13},{"code":"2011138","date":"2011-11-24","red":[1,5,15,24,28,32],"blue":7},{"code":"2011139","date":"2011-11-27","red":[8,20,24,27,30,31],"blue":3},{"code":"2011140","date":"2011-11-29","red":[4,18,20,22,27,29],"blue":6},{"code":"2011141","date":"2011-12-01","red":[2,4,6,19,24,29],"blue":11},{"code":"2011142","date":"2011-12-04","red":[12,15,16,26,29,31],"blue":2},{"code":"2011143","date":"2011-12-06","red":[7,8,12,14,15,30],"blue":16},{"code":"2011144","date":"2011-12-08","red":[1,2,9,10,16,24],"blue":3},{"code":"2011145","date":"2011-12-11","red":[2,4,14,15,26,30],"blue":4},{"code":"2011146","date":"2011-12-13","red":[11,23,26,28,32,33],"blue":10}]
const labels=["V9.4 主方案","V9.5 去重投票","递归岭回归","相似期加权","在线组合","自动切换","条件频率组合","自适应分散","五组反馈","原动态融合","近期热号","低频反转","单交叉分组","分段稳选","在线校准","仅改红球","多窗投票 4+1","多窗投票 3+2","短期变化 4+1","短期变化 3+2","条件转移 4+1","条件转移 3+2","间隔校准 4+1","间隔校准 3+2","V9.2 连续领先","覆盖红＋稳选蓝","覆盖红＋转移蓝","随机分散对照"]
const assert=require('node:assert/strict'),{createHash}=require('node:crypto')
const protocol96='F96-1',cut='2026143'
function sha(x){return createHash('sha256').update(JSON.stringify(x)).digest('hex')}
function pack(group){return group.map(t=>t.red.concat(t.blue).map(n=>('0'+n).slice(-2)).join('')).join('')}
function unpack(s){
 assert(/^\d{70}$/.test(s))
 const q=s.match(/.{14}/g).map(t=>({red:t.slice(0,12).match(/../g).map(Number),blue:+t.slice(12)}))
 assert(q.every(t=>new Set(t.red).size===6&&t.red.every(n=>n>=1&&n<=33)&&t.blue>=1&&t.blue<=16))
 return q
}
function predict(draws){
 const {archive,next,output}=v94replay(warm96,draws,[])
 assert(output.length>=1496)
 const hist=output.slice(0,1495)
 assert.equal(hist.filter(v=>v.hit).length,509)
 assert.equal(hist.filter(v=>v.rec95[0]).length,521)
 const groups=archive.groups.map(pack)
 assert.equal(groups.length,labels.length)
 groups.forEach(unpack)
 return {next,groups,chosen:archive.chosen}
}
function summarize(series,index,missing){
 let gap=0,longest=0,income=0,unknown=0,hits=0,blue=0,levels=Array(7).fill(0)
 const seq=series.map(v=>{
  const [hit,b,amt,u,lv]=v.scores[index]
  hits+=hit;blue+=b;income+=amt;unknown+=u
  for(const l of lv)levels[+l]++
  gap=hit?0:gap+1;longest=Math.max(longest,gap)
  return hit
 })
 const n=seq.length,rate=n?hits/n:null,base=spreadRate,blocks=[]
 for(let k=n-180;k<n;k+=60)if(k>=0)blocks.push(seq.slice(k,k+60).reduce((a,b)=>a+b,0))
 const e=[.02,.05,.10,.15].reduce((s,d)=>s+Math.exp(Math.min(690,hits*Math.log1p(d/base)+(n-hits)*Math.log1p(-d/(1-base)))),0)/4
 const threshold=index===0?60:60*(labels.length-1)
 const pass=!missing&&n>=180&&hits*5>=n*3&&blocks.every(x=>x>=20)&&e>=threshold
 const recent=seq.slice(-60).reduce((a,b)=>a+b,0),prior=seq.slice(-120,-60).reduce((a,b)=>a+b,0)
 const stake=n*10,net=unknown||!n?null:income-stake
 return {index,n,hits,rate,blue,levels,gap,longest,recent,prior,blocks,e,threshold,pass,stake,income,unknown,net,roi:net==null?null:net/stake}
}
const ms=(date,t)=>Date.parse(date+'T'+t+':00+08:00')
function matchRow(draw,lock,extra){
 const verified=extra&&extra.code===draw.code&&extra.date===draw.date&&extra.blues?.[0]===draw.blue&&JSON.stringify(extra.reds)===JSON.stringify(draw.red)
 const awards=[null,...[1,2].map(k=>verified&&Number.isSafeInteger(extra['p'+k+'m'])&&extra['p'+k+'m']>0?extra['p'+k+'m']:null),3000,200,10,5]
 const scores=lock.groups.map(s=>{
  const m=measure(unpack(s),draw)
  let amt=0,u=0
  for(const v of m.levels)if(v){if(awards[v]===null)u++;else amt+=awards[v]}
  return [m.hit,m.blue,amt,u,m.levels.join('')]
 })
 return {code:draw.code,scores,awards:awards.slice(1,3)}
}
function follow(db,draws,now,info={},forecast=predict){
 const ledger=db.frozen??={protocol:protocol96,locks:[],prices:{},pools:{}}
 assert.equal(ledger.protocol,protocol96)
 const last=draws.at(-1),next=upcoming(last),all=new Map(draws.map((d,i)=>[d.code,i]))
 const cutoff=ms(next.expected,'19:55'),exists=ledger.locks.find(x=>x.target===next.target)
 if(!exists&&last.code>=cut&&+now>=ms(last.date,'20:00')&&+now<cutoff){
  const pred=forecast(draws)
  assert.deepEqual(pred.next,next)
  if(info.live)now=new Date()
  const body={...next,time:now.toISOString(),chosen:pred.chosen,groups:pred.groups}
  if(+now<cutoff)ledger.locks.push({...body,hash:sha(body)})
 }
 const byTarget=new Map(),series=[],bad=[]
 for(const v of ledger.locks)byTarget.set(v.target,(byTarget.get(v.target)||0)+1)
 let pending=null
 for(const x of ledger.locks.slice().sort((a,b)=>String(a.target).localeCompare(String(b.target)))){
  const {hash,...body}=x,i=all.get(x.source),prev=draws[i],draw=draws[i+1],time=Date.parse(x.time)
  try{
   assert(byTarget.get(x.target)===1&&prev&&x.target>cut&&hash===sha(body))
   const schedule=upcoming(prev)
   assert(x.target===schedule.target&&x.expected===schedule.expected&&Number.isFinite(time)&&time>=ms(prev.date,'20:00')&&time<ms(schedule.expected,'19:55'))
   assert(x.groups.length===labels.length&&Number.isInteger(x.chosen)&&x.chosen>=0&&x.chosen<22)
   x.groups.forEach(unpack)
   if(!draw){assert(next.target===x.target);pending=x.target;continue}
   assert(draw.code===x.target&&time<ms(draw.date,'19:55'))
  }catch{bad.push(x.target);continue}
  const ex=info.meta?.get(draw.code)
  if(ex&&draw.date===ex.date&&ex.blues?.[0]===draw.blue&&JSON.stringify(draw.red)===JSON.stringify(ex.reds)){
   if(Number.isSafeInteger(ex.pool)&&ex.pool>=0)ledger.pools[draw.code]=ex.pool
   const price=(count,money)=>(count===undefined||Number.isSafeInteger(count)&&count>0)&&Number.isSafeInteger(money)&&money>0?money:null
   const p1m=price(ex.p1c,ex.p1m),p2m=price(ex.p2c,ex.p2m)
   if(p1m||p2m)ledger.prices[draw.code]={p1m,p2m}
  }
  const row=matchRow(draw,x,{...ledger.prices[draw.code],code:draw.code,date:draw.date,reds:draw.red,blues:[draw.blue]})
  series.push(row)
 }
 for(const d of draws)if(d.code>cut){
  const ex=info.meta?.get(d.code)
  if(ex&&ex.date===d.date&&ex.blues?.[0]===d.blue&&JSON.stringify(ex.reds)===JSON.stringify(d.red)&&Number.isSafeInteger(ex.pool)&&ex.pool>=0)ledger.pools[d.code]=ex.pool
 }
 let special=false
 for(const d of draws)if(d.code>cut){
  const row=series.find(s=>s.code===d.code)
  if(row)row.special=special
  const pool=ledger.pools[d.code]
  if(pool==null)special=null
  else if(pool<300000000)special=false
  else if(pool>=1500000000)special=true
 }
 const missing=draws.filter(d=>d.code>cut&&!byTarget.has(d.code)).map(x=>x.code)
 const metrics=labels.map((_,i)=>summarize(series,i,missing.length+bad.length))
 const main=metrics[0],control=metrics.at(-1)
 const latest=series.at(-1)
 const summary={protocol:protocol96,through:last.code,pending,n:main.n,missing:missing.length,excluded:bad.length,checkedAt:now.toISOString(),feeds:info.feeds||[],main,controlHits:control.hits,signals:metrics.filter(x=>x.pass&&x.index!==control.index).map(x=>x.index),latest:latest?{code:latest.code,score:latest.scores[0]}:null}
 return {summary,labels,metrics,series,missing,bad}
}
module.exports={follow,predict,summarize,matchRow,unpack,labels,pack,sha}
