const fs=require('node:fs'),assert=require('node:assert/strict')
const html=fs.readFileSync('classic.html','utf8')
const seed=JSON.parse(html.split('const seed=')[1].split('.map(([code,date')[0])
const db=fs.existsSync('cloud.json')?JSON.parse(fs.readFileSync('cloud.json')):{draws:[],entries:[]}
let rows=seed.map(([code,date,...v])=>({code,date,red:v.slice(0,6),blue:v[6]})).concat(db.draws)
function score(v,a){
 return v.p.reduce((s,p,i)=>s+(p-Number(i<33?a.red.includes(i+1):a.blue===i-32))**2,0)/49
}
function update(source,now){
 const today=new Date(+now+28800000).toISOString().slice(0,10)
 const known=new Map(rows.map(x=>[x.code,x]))
 for(let x of source.sort((a,b)=>String(a.code).localeCompare(String(b.code)))){
 let {date,red,blue}=x,code=String(x.code)
 assert(/^\d{7}$/.test(code)&&/^\d{4}-\d\d-\d\d$/.test(date)&&date<=today&&new Date(date).toISOString().slice(0,10)===date&&date.startsWith(code.slice(0,4)))
 assert(Array.isArray(red)&&red.length===6&&new Set(red).size===6&&red.every(v=>Number.isInteger(v)&&v>=1&&v<=33)&&Number.isInteger(blue)&&blue>=1&&blue<=16)
 let draw={code,date,red:red.slice().sort((a,b)=>a-b),blue}
 if(known.has(code)){assert.deepEqual(draw,known.get(code));continue}
 let last=rows.at(-1)
 assert(date>last.date&&(code.slice(0,4)===last.code.slice(0,4)?+code===+last.code+1:+code===1000*(+last.code.slice(0,4)+1)+1),'Missing or out-of-order issue')
 rows.push(draw);known.set(code,draw);db.draws.push(draw)
 }
 for(let e of db.entries){
 let a=known.get(e.target)
 if(!a||e.results||e.excluded)continue
 if(rows[rows.indexOf(a)-1]?.code!==e.source||Date.parse(e.time)>=Date.parse(a.date+'T20:00:00+08:00')){e.excluded=true;continue}
 e.results=e.models.map(v=>({red:v.red.filter(n=>a.red.includes(n)).length,blue:v.blue===a.blue,delta:score(e.models[0],a)-score(v,a)}))
 }
 let last=rows.at(-1),d=new Date(last.date)
 do{d.setUTCDate(d.getUTCDate()+1)}while(![0,2,4].includes(d.getUTCDay()))
 let expected=d.toISOString().slice(0,10),target=expected.slice(0,4)===last.code.slice(0,4)?String(+last.code+1):expected.slice(0,4)+'001'
 let result
 const next=()=>result??=cycle(rows)
 if(+now<Date.parse(expected+'T20:00:00+08:00')&&!db.entries.some(e=>e.target===target)){
 let f=next()
 db.entries.push({version:7,source:last.code,target,expected,time:now.toISOString(),models:f.models,sets:f.sets,wr:f.wr,wb:f.wb})
 }else{
 let old=db.entries.find(x=>x.target===target)
 if(old&&!old.sets&&+now<Date.parse(expected+'T20:00:00+08:00')){
 let f=next()
 old.sets=f.sets;old.setTime=now.toISOString();old.wr=f.wr;old.wb=f.wb
 }
 }
 const entry=db.entries.find(e=>e.target===target)
 if(entry&&!entry.trial&&target>cutIssue&&entry.source===last.code&&+now<Date.parse(expected+'T19:55:00+08:00')){
   const pred=next()
   assert.deepEqual(entry.sets[0],pred.sets[0],'Original strategy differs from its archive')
   entry.trial={id:protocol,time:now.toISOString(),q:pred.challenger}
 }
 for(let e of db.entries){
 let a=known.get(e.target)
 if(a&&e.sets&&!e.excluded&&!e.recap&&Date.parse(e.setTime||e.time)<Date.parse(a.date+'T20:00:00+08:00'))e.recap=e.sets.map(q=>measure(q,a))
 }
}
async function run(){
 const {follow,predict}=require('./monitor.cjs')
 const {finalize94}=require('./records.js')
 const year=+rows.at(-1).code.slice(0,4)
 const load=async url=>{
  const res=await fetch(url,{signal:AbortSignal.timeout(26000)})
  if(res.status===404)return null
  assert(res.ok,'HTTP '+res.status)
  return res.json()
 }
 const feeds=[],meta=new Map(),a=[],start='2026143'
 const sources=await Promise.allSettled([
  (async()=>{
   const collected=[]
   for(let y=year;y<=+today().slice(0,4);y++){
    const j=await load('https://raw.githubusercontent.com/wangdaodao/DoubleColorBall/main/data/'+y+'.json')
    if(!j&&y>year)continue
    assert(j&&Array.isArray(j.data)&&j.data.length>0)
    collected.push(...j.data)
   }
   return collected
  })(),
  (async()=>{
   const j=await load('https://raw.githubusercontent.com/GuofengZ/lotto-trend/main/data/ssq.json')
   assert(j&&Array.isArray(j.rows)&&j.rows.length>0)
   return j.rows.filter(v=>String(v.code)>=start).map(v=>{
    const code=String(v.code),red=[...v.reds].sort((a,b)=>a-b)
    assert(v.blues?.length===1)
    meta.set(code,{...v,code,reds:red})
    return {code,date:v.date,red,blue:v.blues[0]}
   })
  })()
 ])
 const now=new Date()
 for(const [i,r] of sources.entries()){
  const name=['年度库','走势库'][i]
  if(r.status!=='fulfilled'){
   if(i===1)meta.clear()
   console.warn(name,String(r.reason));feeds.push({name,ok:false,through:null});continue
  }
  const usable=r.value.filter(d=>Date.parse(d.date+'T21:00:00+08:00')<=+now)
  const through=usable.map(x=>String(x.code)).sort().at(-1)||null
  feeds.push({name,ok:!!through,through})
  a.push(...usable.filter(x=>String(x.code)>=start))
 }
 // All overlaps must agree, including the previous archive. update() rejects gaps.
 update(a,now)
 const tracking=follow(db,rows,new Date(),{feeds,meta,live:true},history=>{
  const draft=predict(history)
  // Rebuild and compare before the original archive is signed.
  const main=finalize94(draft)
  return {...draft,groups:[main,...draft.groups.slice(1)]}
 })
 const release13=await require('./lab/release.cjs').safe({...db,tracking},meta,new Date())
 console.log('SSQ-A1',release13.status,release13.active,release13.next)
 // The signed draw ledger remains authoritative if publishing a derived report fails.
 let forward=null,performance=db.performance??[],demand=db.demand??[]
 if(release13.joint){
  const S=require('./records.js'),snapshot={...db,tracking,release13}
  try{
   const locks=['study.js','c2.js'].map(file=>JSON.parse(fs.readFileSync('lab/'+file,'utf8').split('=')[1]).lock)
   forward=S.paired(snapshot,await S.verify(snapshot,...locks))
   console.log('J3 / R1',forward)
   try{
    performance=require('./lab/performance-publish.cjs').update(snapshot,new Date().toISOString())
   }catch(error){
    console.warn('::warning::绩优研究留档未更新，保留原档。',error.message)
   }
   try{
    demand=require('./lab/demand-publish.cjs').update(snapshot,new Date().toISOString())
   }catch(error){
    console.warn('::warning::低需求组同步失败，保留原档。',error.message)
   }
   if(process.env.GITHUB_STEP_SUMMARY){
    const f=forward
    const table=f.sides.map(t=>[t.name,t.hit,t.five,t.first,t.second,t.amount??'待核实'].join(' | ')).join('\n')
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
     '## 双色球研究台 · 开奖前留档',
     '已核验至第 '+release13.through+' 期，正式方案 '+release13.active+'。'+(release13.next?'第 '+release13.next+' 期已锁定。':release13.status),
     '自第 '+f.start+' 期起，J3 与 R1 共核对 '+f.n+' 期。J3 独中 '+f.onlyJ3+' 期，R1 独中 '+f.onlyR1+' 期。同中 '+f.both+' 期，同未中 '+f.neither+' 期。',
     '方案 | 命中期 | 同注至少五红 | 一等奖 | 二等奖 | 常规奖金（元）\n--- | ---: | ---: | ---: | ---: | ---:\n'+table,
     '[正式跟踪](https://sinper47.github.io/ssq-lab/#research) · [研究论文](https://sinper47.github.io/ssq-lab/lab/paper.html)\n'
    ].join('\n\n'))
   }
  }catch{console.warn('::warning::无法生成或写入前瞻对比，请检查留档与运行摘要。')}
 }
 const {report}=study(db.entries,rows)
 const {draws,entries,frozen}=db
 console.log('Sync',tracking.summary,'S8.1',report)
 const json=JSON.stringify
 fs.writeFileSync('cloud.json','{\n"stability":'+json(report)+',\n"tracking":{\n'+Object.entries(tracking).map(([k,v])=>json(k)+':'+json(v)).join(',\n')+'\n},\n"draws":'+json(draws)+',\n"frozen":'+json(frozen)+',\n"entries":'+json(entries)+',\n"forward":'+json(forward)+',\n"release13":'+json(release13)+(performance.length?',\n"performance":'+json(performance):'')+(demand.length?',\n"demand":'+json(demand):'')+'\n}\n')
}
if(require.main===module)Promise.resolve().then(run).catch(e=>{console.error(e);process.exitCode=1})
const names=['均匀基准','长期贝叶斯','窗口20','窗口60','窗口120','窗口240','指数15','指数60','指数120','遗漏假设','条件转移','冷号60','固定融合','动态融合','动态融合+收缩','在线择优'];
let states={},trail=[]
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
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
function forecast(ema,t=rows.length){
 let rr=probs(t,true),bb=probs(t,false),w=ema.map(v=>Math.exp(-1000*(v-Math.min(...ema)))),best=ema.indexOf(Math.min(...ema))
 for(let a of [rr,bb]){
 let fixed=mix(a,Array(12).fill(1)),dynamic=mix(a,w)
 a.push(fixed,dynamic,dynamic.map((v,j)=>(v+a[0][j])/2),a[best])
 }
 return names.map((_,i)=>({red:pick(rr[i],6,t).sort((a,b)=>a-b),blue:pick(bb[i],1,t+91)[0],p:rr[i].concat(bb[i])}))
}
const singleRate=1/16+15/16*5428/1107568,independentRate=1-(1-singleRate)**5,spreadRate=5/16+11/16*5*5428/1107568
const strategies=['自适应分散','随机分散','独立随机','近期热号','低频反转','原动态融合']
const prize=['未中奖','一等奖','二等奖','三等奖','四等奖','五等奖','六等奖']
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
const sortR=a=>a.slice().sort((x,y)=>x-y)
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
// S8.1. Neither the model nor the stopping rule is tuned on the prospective stream.
const protocol='S8.1',cutIssue='2026143',blockSize=60,threshold=60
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
function isSpread(q){
 return fiveValid(q)&&new Set(q.flatMap(v=>v.red)).size===30&&new Set(q.map(v=>v.blue)).size===5
}
// Mixture of four Bernoulli likelihood ratios. Under the uniform-draw null,
// each arm has conditional hit probability at most spreadRate, even with online updates.
function evidence(k,n){
 const p=spreadRate
 return [.02,.05,.10,.15].reduce((s,d)=>s+Math.exp(Math.min(690,k*Math.log1p(d/p)+(n-k)*Math.log1p(-d/(1-p)))),0)/4
}
function evaluateArm(seq){
 const blocks=[],hits=seq.reduce((s,v)=>s+v,0),n=seq.length
 for(let j=n-3*blockSize;j<n;j+=blockSize)if(j>=0)blocks.push(seq.slice(j,j+blockSize).reduce((s,x)=>s+x,0))
 const e=evidence(hits,n),rate=n?hits/n:null
 const pass=n>=180&&blocks.every(k=>k>blockSize*spreadRate)&&rate>=spreadRate+.02&&e>=threshold
 return {n,hits,rate,e,blocks,pass}
}
function study(entries,draws){
 const seen=new Set(),ledger=[],byIssue=new Map(draws.map((x,i)=>[x.code,i]))
 let pending=null,excluded=0
 const eligible=entries.filter(v=>v?.trial?.id===protocol).sort((a,b)=>String(a.target).localeCompare(String(b.target)))
 const dup=new Set()
 for(const x of eligible){if(seen.has(x.target))dup.add(x.target);seen.add(x.target)}
 for(const x of eligible){
   const {source,target,trial}=x,i=byIssue.get(source),d=draws[i],a=draws[i+1],lock=Date.parse(trial.time)
   const pair=[x.sets?.[0],trial.q,x.sets?.[5]]
   if(!d||typeof target!=='string'||!/^\d{7}$/.test(target)||target<=cutIssue||x.excluded||dup.has(target)||upcoming(d).target!==target||!pair.slice(0,2).every(isSpread)||!fiveValid(pair[2])||!Number.isFinite(lock)||lock<Date.parse(d.date+'T20:00:00+08:00')||lock>=Date.parse(upcoming(d).expected+'T19:55:00+08:00')||!(Date.parse(x.setTime||x.time)<=lock)){
     excluded++;continue
   }
   if(!a){pending=x;continue}
   if(a.code!==target||lock>=Date.parse(a.date+'T20:00:00+08:00')){excluded++;continue}
   ledger.push({target,time:trial.time,results:pair.map(q=>measure(q,a)),entry:x,draw:a})
 }
 const [original,feedback5,fusion]=[0,1,2].map(i=>evaluateArm(ledger.map(x=>x.results[i].hit)))
 const missing=draws.filter(d=>d.code>cutIssue&&!seen.has(d.code)).length
 const report={protocol,missing,through:draws.at(-1).code,baseline:spreadRate,eligible:ledger.length,excluded,pending:pending?.target||null,original,feedback5,fusion,signal:original.pass||feedback5.pass||fusion.pass}
 return {report,pending,ledger}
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
