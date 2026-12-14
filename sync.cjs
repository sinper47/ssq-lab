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
 states={}
 let ema=Array(12).fill(0)
 for(let t=120;t<rows.length;t++){
 let r=probs(t,true),b=probs(t,false)
 ema=ema.map((v,i)=>.97*v+.03*score({p:r[i].concat(b[i])},rows[t]))
 }
 db.entries.push({source:last.code,target,expected,time:now.toISOString(),models:forecast(ema)})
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
function forecast(ema){
 let t=rows.length,rr=probs(t,true),bb=probs(t,false),w=ema.map(v=>Math.exp(-1000*(v-Math.min(...ema)))),best=ema.indexOf(Math.min(...ema))
 for(let a of [rr,bb]){
 let fixed=mix(a,Array(12).fill(1)),dynamic=mix(a,w)
 a.push(fixed,dynamic,dynamic.map((v,j)=>(v+a[0][j])/2),a[best])
 }
 return names.map((_,i)=>({red:pick(rr[i],6,t).sort((a,b)=>a-b),blue:pick(bb[i],1,t+91)[0],p:rr[i].concat(bb[i])}))
}
