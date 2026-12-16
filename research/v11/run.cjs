const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(__dirname)
const a=require('./engine.js')(),d=require('./events.json'),next='2026145'
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const raw={},project=x=>[x.code,x.r,x.b,x.strength,x.threshold,x.take,x.tickets]
let lock
for(const [tag,arm,mask] of [['main',0,false],['no',1,false],['pos',2,false],['masked',0,true]]){
 const {result:z,forecast}=a.run(d,arm,mask,0,next)
 raw[tag]=z
 assert.equal(z.length,1496)
 if(tag==='main')lock={protocol:'V11-O1',through:d.at(-1)[0],forecast,sha256:Object.fromEntries(['plan.json','events.json','engine.js','run.cjs'].map(f=>[f,hash(f)]))}
 for(const i of [0,15,179,740,741,1211,1495]){
   const view=d.slice(0,a.start+i)
   assert.deepEqual(project(a.run(view,arm,mask,0,z[i].code).forecast),project(z[i]))
 }
 for(const t of [z,z.filter(x=>x.take),z.filter(x=>x.take).slice(0,180),z.slice(741)])console.log(tag,t.length,...['hit','keep','blue','r5','jack','mean'].map(k=>+t.reduce((s,x)=>s+x[k],0).toFixed(3)))
}
fs.writeFileSync('raw.json',JSON.stringify(raw))
fs.writeFileSync('lock.json',JSON.stringify(lock,null,2)+'\n')
console.log(next,lock.forecast.take,hash('lock.json'))
