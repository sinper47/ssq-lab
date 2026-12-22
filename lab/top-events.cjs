'use strict'
// Recheck every six-red match without enumerating nonwinning tickets.
const D=require('./fusion-data.cjs'),M=require('./top-policy.cjs'),J=require('./joint-model.cjs')
const {generator}=require('./tie-policy.cjs'),P=require('./margin-policy.cjs')
const assert=require('node:assert/strict'),fs=require('node:fs')
function events(){
 const rows=require('./top-source.cjs').rows()
 const log=D.read('top-ranks.csv').trim().split('\n').slice(1)
 const prev=rows.slice(481,1201).map(M.encode)
 const matches=[]
 for(let i=1201;i<=3540;i++){
  const row=rows[i],code=row[0],id=J.rank(row[1]),wanted=id%P.bins
  const [cid,,,rank]=log[(i-1201)*8].split(',')
  assert.equal(cid,code)
  if(+rank<=4)for(let j=0;j<=64;j++){
   const seed=(Number(code)^1614^Math.imul(j,0x9e3779b9))>>>0
   const rng=generator(seed^0xa5f32419),buckets=new Set()
   while(buckets.size<50)buckets.add(rng(P.bins))
   if(!buckets.has(wanted))continue
   const idx=[...buckets].indexOf(wanted)
   let pos=0
   for(let z=0;z<=idx;z++)pos=rng(16)%4
   if(pos+1!==+rank)continue
   const rand=generator(seed),blues=Array.from({length:16},(_,k)=>k+1)
   for(let h=15;h>0;h--){
    const x=rand(h+1)
    ;[blues[x],blues[h]]=[blues[h],blues[x]]
   }
   const counts=M.frequencies(prev).blues
   blues.sort((u,v)=>counts[v]-counts[u])
   for(const n of [5,50])if(idx<n){
    const chosen=blues[n===5?Math.floor(idx/2):Math.max(0,Math.floor((idx-18)/2))]
    const grade=chosen===row[1][6]?1:2,unit=row[4+grade],count=row[2+grade]
    matches.push([code,n,j,idx+1,grade,chosen,row[1][6],count,unit,Math.floor(unit*count/(count+1))])
   }
  }
  prev.shift();prev.push(M.encode(row))
 }
 return matches
}
function audit(){
 const hits=events(),log=D.read('top-runs.csv').trim().split('\n').slice(1)
 assert.equal(log.length,130)
 for(const line of log){
  const a=line.split(',').map(Number)
  const selected=hits.filter(t=>t[1]===a[0]&&t[2]===a[1])
  assert.equal(selected.filter(t=>t[4]===1).length,a[9])
  assert.equal(selected.filter(t=>t[4]===2).length,a[10])
  assert.equal(P.sum(selected.map(t=>t[8])),a[2]-a[3])
 }
 const csv='期号,注数,回放编号,票序,等级,票蓝,开奖蓝,同奖注数,单价,增一注分摊情景\n'+hits.map(t=>t.join(',')).join('\n')+'\n'
 return csv
}
if(require.main===module){
 const value=audit()
 if(process.argv[2]==='--write')fs.writeFileSync(__dirname+'/top-events.csv',value,{flag:'wx'})
 else assert.equal(D.read('top-events.csv'),value)
 console.log('独立按桶位及同分排序核实 65 批两档全部六红事件')
}
module.exports={audit}
