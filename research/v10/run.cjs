'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
process.chdir(__dirname)
const model=require('./model.js'),engine=model(), {names}=engine
const read=f=>fs.readFileSync(f,'utf8'),sha=x=>crypto.createHash('sha256').update(x).digest('hex')
const src=read('../reference/monitor.cjs'),cloud=JSON.parse(read('../reference/cloud.json'))
assert.equal(sha(src),'1f40c56fb86ec8e387b1477b2f2006830ea226efc715db3567ca6aae493dd6a8')
const data=JSON.parse(read('../data/draws.json')).map(({special,...d})=>d)
const isolated={}
new Function('require','module',src.replace('if(i===input.length)archive=', 'archive=').replace('output.push({rec95,','output.push({panels:archive.groups.map(pack),rec95,')+';module.exports={warm96,v94replay,pack,unpack,sha}')(require,isolated)
const {warm96,v94replay,pack,unpack}=isolated.exports
const rows=v94replay(warm96,data,[]).output
assert.equal(rows.length,1497)
const db=new Map(data.map(d=>[d.code,d]))
const seed=data.filter(d=>d.code<rows[0].code)
seed.forEach(engine.update)
const sums=[],csv=['期号,分段,方案,常规奖,蓝球,至少四红,至少五红,六红,同注至少三红中蓝,同注至少四红中蓝,同注至少五红中蓝,一等奖,随机重配期望,五注编码']
let forecast
for(const r of rows){
 const lock=cloud.frozen.locks.find(x=>x.target===r.code)
 if(lock){const {hash,...body}=lock;assert.equal(isolated.exports.sha(body),hash);assert.deepEqual(r.panels,lock.groups)}
 const p=engine.predict(r.panels.map(unpack))
 const groups=p.arms.map(pack)
 const draw=db.get(r.code)
 if(!draw){
   assert.equal(r.code,'2026145')
   forecast={protocol:'F10-1',source:lock.source,target:r.code,originalHash:lock.hash,modelHash:sha(read('model.js')),names,groups}
   break
 }
 const {metrics,ll}=engine.evaluate(p,draw)
 assert.equal(metrics[0].h,metrics[4].h);assert.equal(metrics[3].h,metrics[5].h)
 const phase=sums.length<741?'前段':'后段'
 sums.push({code:r.code,metrics,ll,unique:p.unique})
 metrics.forEach((m,i)=>csv.push([r.code,phase,names[i],...Object.values(m),groups[i].match(/.{14}/g).join(' / ')].join(',')))
 engine.update(draw)
}
function tail(n,k,p){
 let x=(1-p)**n,t=0
 for(let j=0;j<=n;j++){if(j>=k)t+=x;x*=(n-j)/(j+1)*p/(1-p)}
 return t
}
function report(a){
 const sum=f=>a.reduce((z,t)=>z+f(t),0)
 const stats=names.map((name,i)=>{
   const o={name}
   for(const key of Object.keys(a[0].metrics[i]))o[key]=sum(v=>v.metrics[i][key])
   o.more=sum(v=>+(v.metrics[i].h&&!v.metrics[0].h));o.less=sum(v=>+(!v.metrics[i].h&&v.metrics[0].h))
   o.p=tail(a.length,o.h,5836380/17721088)
   return o
 })
 return {n:a.length,from:a[0].code,to:a.at(-1).code,ll:sum(v=>v.ll),unique:sum(v=>v.unique)/a.length,stats}
}
const result={all:report(sums),early:report(sums.slice(0,741)),late:report(sums.slice(741)),recent:report(sums.slice(-453)),last:report(sums.slice(-180))}
assert.equal(result.all.stats[0].h,510);assert.equal(result.all.stats[1].h,522)
fs.writeFileSync('逐期验证.csv','\ufeff'+csv.join('\n')+'\n')
fs.writeFileSync('前瞻记录.json',JSON.stringify(forecast,null,2))
fs.writeFileSync('results.json',JSON.stringify(result,null,2))
fs.writeFileSync('trace.json',JSON.stringify(sums))
console.log(result.all.ll,result.late.ll,sha(read('前瞻记录.json')))
console.table(result.all.stats);console.table(result.late.stats)
