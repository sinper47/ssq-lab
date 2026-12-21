'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const D=require('./fusion-data.cjs'),L=require('./tie-track.cjs')
const initial=require('./value-forward.json')
const {ids}=require('./share-model.cjs')
const {sizes,objects}=require('./tie-policy.cjs')
const report=require('./share-results.json')
const {search:risk,trials}=require('./value-results.json')
const replay=require('./tie-cross.json')
const keys=['reference',...ids]
function publish(){
 const arms=objects(sizes,n=>{
  const rows=keys.map(id=>{
   const {periods,cost,hit,paid,profit,five,prizes,regular,fu,net,after,fixedNet,won,withoutMax}=report[n].all[id]
   return {id,periods,cost,hit,paid,profit,five,first:prizes[0],second:prizes[1],regular,fu,net,after,fixedNet,won,withoutMax}
  })
  const best=rows.reduce((a,b)=>a.fixedNet>=b.fixedNet?a:b)
  assert.equal(best.id,'D')
  const variant=n===5?'base':'test'
  const {hit,paid,profit,first,second,top4}=risk[n].stats[n===5?'base':'two']
  const original=trials[n].base.always
  assert.equal(original.periods,best.periods)
  assert.equal(original.cost,best.cost)
  assert.deepEqual(original.prizes.slice(0,2),[0,0])
  const {paths,positive,withoutMax}=replay[n][variant]
  const {net}=report.next.perTicket[n].D
  return {rows,variant,originalNet:original.net,prob:{hit,paid,profit,first,second,top4},shuffle:{paths,positive,withoutMax},net}
 })
 const {red,redWins,unique,bins,shareWins,next}=report
 assert.equal(next.code,initial.target)
 const data={arms,initial,redWins,unique,bins,shareWins,red}
 return "'use strict'\nconst PerformanceData="+JSON.stringify(data)+"\nif(typeof module!=='undefined')module.exports=PerformanceData\n"
}
// The signed official ledger is authoritative. This auxiliary stream only adds pending records.
function update(data,time){
 const locks=L.load(data),records=L.check(data,initial,locks)
 const {next}=data.release13
 if(!next||records.length>=initial.limit||records.at(-1).target===next)return locks
 const expected=data.frozen.locks.find(t=>t.target===next)?.expected
 if(!(Date.parse(time)<Date.parse(expected+'T19:55:00+08:00')))return locks
 return locks.concat(L.append(data,records,time))
}
if(require.main===module){
 const content=publish()
 if(process.argv[2]==='--build')fs.writeFileSync(__dirname+'/performance-data.js',content)
 else assert.equal(D.read('performance-data.js'),content)
}
module.exports={publish,update}
