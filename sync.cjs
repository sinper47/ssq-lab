const fs=require('node:fs'),assert=require('node:assert/strict')
const html=fs.readFileSync('index.html','utf8')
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
 if(+now<Date.parse(expected+'T20:00:00+08:00')&&!db.entries.some(e=>e.target===target)){
 let f=cycle(rows)
 db.entries.push({version:7,source:last.code,target,expected,time:now.toISOString(),models:f.models,sets:f.sets,wr:f.wr,wb:f.wb})
 }else{
 let old=db.entries.find(x=>x.target===target)
 if(old&&!old.sets&&+now<Date.parse(expected+'T20:00:00+08:00')){
 let f=cycle(rows)
 old.sets=f.sets;old.setTime=now.toISOString();old.wr=f.wr;old.wb=f.wb
 }
 }
 for(let e of db.entries){
 let a=known.get(e.target)
 if(a&&e.sets&&!e.excluded&&!e.recap&&Date.parse(e.setTime||e.time)<Date.parse(a.date+'T20:00:00+08:00'))e.recap=e.sets.map(q=>measure(q,a))
 }
}
async function run(){
 let a=[]
 for(let y=+rows.at(-1).code.slice(0,4);y<=+today().slice(0,4);y++){
 let res=await fetch('https://raw.githubusercontent.com/wangdaodao/DoubleColorBall/main/data/'+y+'.json',{signal:AbortSignal.timeout(25000)})
 if(res.status===404&&y>+rows.at(-1).code.slice(0,4))continue
 assert(res.ok,'HTTP '+res.status)
 let j=await res.json();assert(Array.isArray(j.data)&&j.data.length>0);a.push(...j.data)
 }
 update(a,new Date())
 console.log(rows.at(-1).code,db.entries.length,'records',db.entries.filter(e=>e.results).length,'scored')
 fs.writeFileSync('cloud.json',JSON.stringify(db,null,1)+'\n')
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
function cycle(all){
 rows=all;states={}
 let ema=Array(12).fill(0),make=()=>Array.from({length:11},()=>[0,0]),R=make(),B=make(),history=[],prev=null
 for(let t=120;t<=all.length;t++){
 let models=forecast(ema,t),wr=weights(R),wb=weights(B),base=models.slice(1,12)
 let rr=mix(base.map(v=>v.p.slice(0,33)),wr),bb=mix(base.map(v=>v.p.slice(33)),wb)
 let reds=pick(rr,33,t),blues=pick(bb,16,t+91),rand=randomStream((+all[t-1].code)^0x73ae931)
 let sets=[disjoint(reds,blues),randomSet(rand,true),randomSet(rand),...[3,11,13].map(i=>rotated(pick(models[i].p.slice(0,33),33,t),pick(models[i].p.slice(33),16,t+91)))]
 models.push({...sets[0][0],p:rr.concat(bb)})
 if(t===all.length)return {history,sets,models,wr,wb,prev,...upcoming(all.at(-1))}
 const draw=all[t],stats=sets.map(v=>measure(v,draw)),one=models.map(v=>{let {r,b,level}=match(v,draw);return {r,b,level,loss:loss(v,draw)}})
 history.push({draw,stats,sets,one});prev={wr,wb}
 ema=ema.map((v,i)=>.97*v+.03*one[i].loss)
 learn(R,models,draw,true);learn(B,models,draw,false)
 }
}
