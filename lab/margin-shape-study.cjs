'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const A=require('./margin-study.cjs'),B=require('./margin-shape.cjs')
const J=require('./joint-model.cjs'),P=require('./margin-policy.cjs'),D=require('./fusion-data.cjs')
const round=x=>typeof x==='number'?+x.toFixed(12):x
const line=a=>a.map(round).join(',')+'\n'
function build(){
 const data=A.rows(),crowd=J.crowd(),rows={5:[],50:[]}
 let log=line(['期号','注数','选中序号','普通奖级','普通奖金','普通福运','普通至少五红','筛选奖级','筛选奖金','筛选福运','筛选至少五红',
  '第一批胜数','第二批胜数','第一批权重','第二批权重','居中税后','未居中税后','税前','乐观税前'])
 const past=[]
 for(const [i,row] of data.slice(0,3541).entries()){
  const code=row[0]
  if(i>=1201){
   const window=past.slice(-180)
   const center=Object.fromEntries(Object.keys(window[0]).map(k=>[k,P.mean(window.map(t=>t[k]))]))
   for(const n of [5,50]){
    const {pick,control,selected}=B.choose(code,n,crowd)
    const actual={control:A.settle(control,row),selected:A.settle(selected,row)}
    assert.equal(actual.control.pair+actual.selected.pair,0)
    const g=P.prices(row)
    const [x,y]=[1,2].map(b=>B.evaluateWeight(code,n,crowd,row[1].slice(0,6),b))
    const score=w=>P.score(code,g,center,w)
    const result=score((x.weight+y.weight)/2)
    const record={code,segment:Math.floor((i-1201)/180),c1:row[3],c2:row[4],unit:row[6],
     uniform:score(1),one:score(x.weight),two:score(y.weight),combined:result,[n]:actual}
    rows[n].push(record)
    const numbers=t=>['L'+t.levels,t.gross,t.fu,t.five]
    const pack=v=>'W'+v.counts.map(i=>i.toString(33)).join('')
    log+=line([code,n,pick+1,...numbers(actual.control),...numbers(actual.selected),
     pack(x),pack(y),x.weight,y.weight,result.net,result.raw,result.pre,result.optimistic])
   }
  }
  if(i>=1021)past.push(P.prices(row))
  crowd.observe(row)
 }
 const out={}
 for(const n of [5,50]){
  const a=rows[n]
  assert.equal(a.length,2340)
  const pick=k=>A.periodStats(a,n,k)
  const compare=k=>{
   const {matches,missingPrice,secondUnit,firstUnits,secondUnits,...metrics}=A.comparison(a,k)
   return metrics
  }
  out[n]={control:pick('control'),selected:pick('selected'),one:compare('one'),two:compare('two'),combined:compare('combined')}
 }
 return {'margin-shape.csv':log,'margin-shape.json':JSON.stringify(out,(_,v)=>round(v),2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.13 · 两档保留原覆盖的组合、八选一回放和两批独立条件抽样核验通过')
}
module.exports={build}
