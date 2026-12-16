'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(__dirname)
const M=require('./model.js')(),data=require('../research/v11/events.json')
const plan=require('./plan.json'),repair=require('./repair.js')
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const csv=file=>fs.readFileSync(file,'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','))
const base=new Map()
for(const s of csv('../v11/replication.csv'))base.set(s[0],[M.unpack(s[16]),+s[3]])
for(const s of csv('../v11/replay.csv'))if(s[2].startsWith('V9.5'))base.set(s[0],[M.unpack(s.at(-1)),+s[3]])
assert.equal(base.size,2724);assert.equal(data.at(-1)[0],plan.cutoff)
const names=['V12 双通道','V9.5 对照','V12 红＋旧蓝','旧红＋V12 蓝','V12 反向配蓝','D2 仅换一组红球']
function valid5(t){
 assert.equal(t.length,5);assert.equal(new Set(t.map(x=>x[6])).size,5)
 for(const [i,x] of t.entries()){
  assert.ok(M.valid(x))
  for(const y of t.slice(0,i))assert.ok(x.slice(0,6).filter(n=>y.slice(0,6).includes(n)).length<=1)
 }
}
const pair=(q,t)=>q.map((a,i)=>a.slice(0,6).concat(t[i][6]))
const draw=d=>d[1].slice().sort((x,y)=>x-y).concat(d[2])
const engine=M.machine(),hist=[],rows=['期号,开奖编码,20红排序,5蓝排序,V12五注,V9.5五注,常规奖,中蓝,至少四红,至少五红,六红,同注至少四红加蓝,同注至少五红加蓝,一等奖,二等奖,20红保留六红,20红5蓝保留全部,红球对数得分差,蓝球对数得分差,V9.5常规奖,新红旧蓝常规奖,旧红新蓝常规奖,反向蓝一等奖,反向蓝二等奖,替换位置,D2五注,D2常规奖,D2一等奖,D2二等奖,池内均匀重排常规奖期望']
const labels=['hit','blue','r4','r5','r6','p4','p5','first','second']
for(const e of data){
 const code=e[0],q=engine.forecast()
 const next=draw(e),more=engine.update(next)
 if(!base.has(code))continue
 const [old,known]=base.get(code),t=q.tickets
 const patch=repair(old,q)
 const alternatives=[t,old,pair(t,old),pair(old,t),pair(t,t.slice().reverse()),patch.tickets]
 const h=next.slice(0,6).filter(x=>q.reds.includes(x)).length
 const red4=[0,0,0,0,120,5*105+15,15*91+6*14+1][h]*5/38760
 const W=q.blues.includes(next[6])?1:red4
 const scores=alternatives.map(a=>{valid5(a);return M.score(a,next)})
 assert.equal(scores[1].hit,known)
 assert.equal(new Set(t.flatMap(x=>x.slice(0,6))).size,20)
 assert.equal(scores[0].hit,scores[4].hit);assert.equal(scores[0].r6,scores[4].r6)
 hist.push({code,scores,...more,W,red4,change:+(patch.slot>=0)})
 rows.push([code,next.map(x=>String(x).padStart(2,'0')).join(''),q.reds.join(' '),q.blues.join(' '),M.pack(t),M.pack(old),...labels.map(k=>scores[0][k]),more.keep,more.joint,more.rl,more.bl,scores[1].hit,scores[2].hit,scores[3].hit,scores[4].first,scores[4].second,patch.slot+1,M.pack(patch.tickets),scores[5].hit,scores[5].first,scores[5].second,W].join(','))
}
assert.equal(hist.length,2724)
const sums=(a,f)=>a.reduce((z,x)=>z+f(x),0)
function summary(a){
 const arms=names.map((name,i)=>Object.fromEntries(labels.map(k=>[k,sums(a,z=>z.scores[i][k])])))
 const gain=sums(a,t=>+(t.scores[0].hit&&!t.scores[1].hit)),loss=sums(a,t=>+(!t.scores[0].hit&&t.scores[1].hit))
 const extra=Object.fromEntries(['keep','joint','rl','bl'].map(k=>[k,sums(a,t=>t[k])]))
 const mix={W:sums(a,t=>t.W),red4:sums(a,t=>t.red4),change:sums(a,t=>t.change),first:extra.joint/38760,second:(5*extra.keep-extra.joint)/38760,added:sums(a,t=>+(t.scores[5].hit&&!t.scores[1].hit)),lost:sums(a,t=>+(!t.scores[5].hit&&t.scores[1].hit))}
 return {mix,n:a.length,start:a[0].code,end:a.at(-1).code,arms,gain,loss,...extra}
}
const segments={all:summary(hist),early:summary(hist.slice(0,1228)),late:summary(hist.slice(1228)),last:summary(hist.slice(-180))}
assert.equal(segments.late.arms[1].hit,522);assert.equal(segments.early.arms[1].hit,413)
function survival(n,p){
 // Start at the mode to avoid underflow in (1-p)^n on long runs.
 const mid=Math.floor((n+1)*p),tail=Array(n+1).fill(0)
 tail[mid]=1
 for(let i=mid+1;i<=n;i++)tail[i]=tail[i-1]*(n+1-i)/i*p/(1-p)
 for(let i=mid;i>0;i--)tail[i-1]=tail[i]*i/(n-i+1)*(1-p)/p
 const total=tail.reduce((a,b)=>a+b,0)
 for(let i=0;i<=n;i++)tail[i]/=total
 for(let i=n-1;i>=0;i--)tail[i]+=tail[i+1]
 return tail
}
const tests=['hit','keep','joint'].map(k=>{
 const n=hist.length,v=segments.all.arms[0][k]??segments.all[k],p=M.rates[k]
 const s=survival(n,p),cutoff=a=>a.findIndex(v=>v<=.05/3)
 return {k,v,expected:n*p,p:s[v],adjusted:Math.min(1,3*s[v]),cut:cutoff(s),forwardCut:cutoff(survival(180,p))}
})
const years=Array.from(new Set(hist.map(t=>t.code.slice(0,4)))).map(year=>{const a=summary(hist.filter(t=>t.code.startsWith(year)));return [year,a.n,a.arms[0].hit,a.arms[1].hit,a.keep,a.joint,a.arms[0].first,a.arms[0].second]})
const q=engine.forecast(),lock={protocol:plan.protocol,cutoff:plan.cutoff,target:plan.first,hashes:Object.fromEntries(['model.js','plan.json','../research/v11/events.json'].map(f=>[f,sha(f)])),...M.publish(q)}
const alt=require('../v11/x1.json')
assert.equal(alt.target,lock.target)
const patch=repair(M.unpack(alt.V95.match(/.{14}/g).join(' / ')),q)
lock.exploratory={id:'V12-D2',...patch,sha256:sha('repair.js'),spec:sha('extension.json')}
const warm=data.slice(-540).map(draw)
const replay=M.machine();warm.forEach(t=>replay.update(t));assert.deepEqual(M.publish(replay.forecast()),M.publish(q))
const report={names,segments,tests,years,rates:M.rates,lock,warm}
fs.writeFileSync('study.js','const STUDY12='+JSON.stringify(report)+'\n')
fs.writeFileSync('lock.json',JSON.stringify(lock,null,2)+'\n')
fs.writeFileSync('results.csv','\ufeff'+rows.join('\n')+'\n')
console.log('n | hits per arm | six | joint | added | lost | red log | blue log')
for(const a of Object.values(segments))console.log(a.n,a.arms.map(t=>t.hit),a.keep,a.joint,a.gain,a.loss,a.rl.toFixed(3),a.bl.toFixed(3))
console.log(segments.all.arms[5],segments.all.mix)
