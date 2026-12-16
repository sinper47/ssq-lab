'use strict'
// The published specification and model fix every forecast as a function of the prior 540 draws.
function v12Forward(M,study,db){
 const {lock,warm}=study
 if(lock.protocol!=='V12-D1'||lock.target!=='2026145'||lock.cutoff!=='2026144'||warm.length!==540)throw Error('封存数据不完整')
 const engine=M.machine()
 for(const t of warm)engine.update(t)
 const original=M.publish(engine.forecast())
 if(['reds','blues','tickets'].some(k=>JSON.stringify(original[k])!==JSON.stringify(lock[k])))throw Error('首期重算与封存不符')
 const metrics={hit:0,keep:0,joint:0,r6:0,first:0,second:0},entries=[]
 const stable=()=>({metrics,entries,done:entries.length===180})
 if(!db)return stable()
 const q=db.draws
 if(!Array.isArray(q)||db.tracking?.summary?.through!==q.at(-1)?.code)throw Error('开奖库与跟踪记录的末期不一致')
 const index=q.findIndex(d=>d.code===lock.cutoff)
 if(index<0||JSON.stringify(warm.at(-1))!==JSON.stringify(q[index].red.concat(q[index].blue)))throw Error('开奖起点不符')
 if(q.slice(0,index).some(d=>d.code>=lock.cutoff))throw Error('开奖库顺序异常')
 for(let i=index+1;i<q.length&&entries.length<180;i++){
  const d=q[i],last=q[i-1]
  const sameYear=last.code.slice(0,4)===d.code.slice(0,4)
  const boundary=+d.code.slice(0,4)===1+Number(last.code.slice(0,4))&&d.code.endsWith('001')&&db.frozen?.locks?.some(x=>x.source===last.code&&x.target===d.code)
  if(!/^\d{7}$/.test(d.code)||d.date<=last.date||!/^\d{4}-\d\d-\d\d$/.test(d.date)||d.date.slice(0,4)!==d.code.slice(0,4)||
     !(sameYear?+d.code===+last.code+1:boundary))throw Error('期次缺失、重复或跨年衔接未核实')
  const pred=engine.forecast(),actual=d.red.concat(d.blue)
  const extra=engine.update(actual)
  const result={...M.score(pred.tickets,actual),...extra}
  for(const key in metrics)metrics[key]+=result[key]
  entries.push({code:d.code,actual,forecast:M.publish(pred),result})
 }
 return stable()
}
if(typeof module!=='undefined')module.exports=v12Forward
