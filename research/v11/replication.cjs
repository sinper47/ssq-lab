'use strict'
// R1 uses no issue on or after the original evaluation start (2016147).
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {createHash} = require('node:crypto')
process.chdir(__dirname)
const src = fs.readFileSync('../reference/monitor.cjs','utf8')
assert.equal(createHash('sha256').update(src).digest('hex'),'1f40c56fb86ec8e387b1477b2f2006830ea226efc715db3567ca6aae493dd6a8')
assert.equal(src.match(/yr>=2017/g).length,2)
const adapted = src.replaceAll('yr>=2017','yr>=2009')
const v94replay = Function('require','module',adapted+'\nreturn v94replay')(require,{})
const all = require('../direction/早期样本.json').concat(require('../data/draws.json'))
const prior = all.filter(d=>d.code<'2016147')
const events = require('./events.json').slice(0,prior.length)
assert.equal(prior.length,2045)
const warm = prior.slice(0,120)
const original = v94replay(warm,prior.slice(120),[]).output.filter(r=>r.hit!==null)
const records = new Map(original.map(r=>[r.code,r]))
const model = require('./engine.js')()
const sum = (a,key)=>a.reduce((s,x)=>s+x[key],0)
const test = (strict)=>{
 const engine=model.factory(strict), queue=[], rows=[]
 for(const [code,order,b,flag] of events){
  const ref=records.get(code)
  if(queue.length||code!==events[0][0]){
   const q=engine.predict(code)
   if(ref){
    assert.equal(queue.length,360)
    const threshold=queue.slice().sort((a,b)=>a-b)[269]
    const high=+(q.strength>threshold)
    const tickets=model.layout(code,q)
    const v95=ref.alternative.map(t=>[t.red,t.blue])
    const chosen=high?tickets:v95
    const result=model.measure(chosen,order,b)
    const base=model.measure(v95,order,b)
    assert.equal(base.hit,ref.rec95[0])
    assert.equal(new Set(chosen.map(t=>t[1])).size,5)
    assert.ok(chosen.every(([a],j)=>chosen.slice(0,j).every(([r])=>r.filter(x=>a.includes(x)).length<=1)))
    const c1=+(q.b.slice(0,5).includes(b)&&order.every(t=>q.r.slice(0,12).includes(t)))
    const yr=Number(ref.date.slice(0,4))+Number(ref.date.slice(5)>'12-13')
    const encode=ts=>ts.map(([r,b])=>r.concat(b).map(x=>String(x).padStart(2,'0')).join('')).join(' / ')
    rows.push({code,yr,high,base:base.hit,o1:model.measure(tickets,order,b).hit,x:result.hit,
      gain:+(result.hit&&!base.hit),loss:+(base.hit&&!result.hit),
      full:model.pool(q,order,b).keep,c1,jack:result.jack,refJack:base.jack,
      score:q.strength,threshold,red:q.r.slice(0,12).join(' '),blue:q.b.slice(0,5).join(' '),
      old:encode(v95),new:encode(chosen)})
   }
   queue.push(q.strength)
   if(queue.length>360)queue.shift()
  }
  engine.update(order,b,flag)
 }
 assert.equal(rows.length,original.length)
 return rows
}
const normal=test(false),masked=test(true)
function stats(rows){
 const out={from:rows[0].code,to:rows.at(-1).code,n:rows.length}
 for(const k of ['high','base','o1','x','gain','loss','full','c1','jack','refJack'])out[k]=sum(rows,k)
 out.delta=out.gain-out.loss
 assert.equal(out.x-out.base,out.delta)
 return out
}
const years=Array.from(new Set(normal.map(d=>d.yr)))
const results={id:'V11-R1',normal:stats(normal),masked:stats(masked),
 years:years.map(y=>({year:y,...stats(normal.filter(x=>x.yr===y))})),
 matches:normal.filter(x=>x.c1).map(x=>x.code)}
assert.equal(normal.at(-1).code,'2016146')
assert.equal(normal[0].yr,2009)
assert.equal(normal[0].code,prior.at(-normal.length).code)
const header='期号,研究年度,高分,V9.5常规奖,O1常规奖,X1常规奖,新增,损失,24红8蓝完整,12红5蓝完整,X1一等奖,V9.5一等奖,强度,门槛,前12红,前5蓝,V9.5五注,X1五注,屏蔽分歧后X1常规奖,屏蔽分歧后12红5蓝完整'
fs.writeFileSync('replication.csv','\ufeff'+header+'\n'+normal.map((v,i)=>[...Object.values(v),masked[i].x,masked[i].c1].join(',')).join('\n')+'\n')
fs.writeFileSync('replication.json',JSON.stringify(results,null,2)+'\n')
console.table([results.normal,results.masked]);console.table(results.years)
