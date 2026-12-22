'use strict'
// Read the two existing seals without refreshing or replacing either one.
const assert=require('node:assert/strict')
const margin=require('./margin-forward.cjs'),rank=require('./top-forward.cjs')
const first=require('./margin-forward.json'),second=require('./top-forward.json')
const {power}=require('./pairs-study.cjs'),{tail}=require('./top-study.cjs')
const {map}=require('./top-policy.cjs')
function sensitivity(){
 const entries=power()
 return map(Object.keys(entries),k=>{
  const v=entries[k]
  let lo=0,hi=1
  for(let i=0;i<48;i++){
   const mid=(lo+hi)/2
   if(tail(v.n,v.need,mid)<.8)lo=mid
   else hi=mid
  }
  return {required:v.need,historicalRate:v.rate,powerIfRepeated:v.power,rateFor80:hi}
 })
}
function progress(data){
 assert.deepEqual(margin.snapshot(first.time),first)
 assert.deepEqual(rank.seal(second.time),second)
 const a=margin.inspect(data,require('./margin-study.cjs').rows()),b=rank.inspect(data)
 assert.equal(a.first,b.start)
 assert.equal(a.limit,b.limit)
 assert.equal(a.stake+b.stake,0)
 const status=(observed,blocked,pending)=>({observed,blocked,pending})
 return {start:a.first,limit:a.limit,stake:0,
  margin:{...status(a.n,a.blocked,a.pending),result:a.n===a.limit?{gain:a.gain,rawGain:a.rawGain,relative:a.relative}:null},
  rank:{...status(b.observed,b.blocked,b.pending),result:b.tests}}
}
async function main(){
 const db=require('../cloud.json')
 const {through,next,active,tickets}=await require('../verify.cjs').audit(db)
 const info=progress(db)
 console.log('已核至 '+through+'，正式 '+active+'，下期 '+next+'，留档 '+tickets+' 注')
 console.log('观察自 '+info.start+' 起，新增投入 '+info.stake+' 元')
 for(const [label,v] of [['V16.13 分奖',info.margin],['V16.14 排名',info.rank]]){
  console.log(label+' '+v.observed+'/'+info.limit+' · '+(v.blocked?'缺资料，停在 '+v.blocked:
   v.result?'本轮已满，详见下方':'待 '+(v.pending??'后续核验')))
  if(v.result)console.log(JSON.stringify(v.result,null,2))
 }
 console.log('以下仅为历史假设下的检验设计，不含观察期的中途显著性检验。')
 const pct=p=>(100*p).toFixed(2)+'%'
 const names={red:'前四',blue1:'前四且首蓝',blue3:'前四且前三蓝'}
 for(const [k,t] of Object.entries(sensitivity())){
  console.log(names[k]+'需 '+t.required+' 期 · 若频率维持 '+pct(t.historicalRate)+'，通过概率 '+pct(t.powerIfRepeated)+' · 通过概率达到 80% 需频率 '+pct(t.rateFor80))
 }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
module.exports={progress,sensitivity}
