'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const B=require('./margin-shape.cjs'),J=require('./joint-model.cjs'),A=require('./margin-study.cjs')
const D=require('./fusion-data.cjs'),P=require('./margin-policy.cjs')
const {sum,mean}=P
function account(q,win,blue,fu){
 let cash=-q.length*2,all=cash*16
 for(const t of q){
  let red=0
  for(const r of t.red)red+=win[r]
  const same=t.blue===blue
  if(red<3){cash+=same?5:0;all+=5}
  if(red===3){cash+=same?10:fu;all+=10+15*fu}
  if(red===4){cash+=same?200:10;all+=350}
  if(red===5){cash+=same?3000:200;all+=6000}
 }
 return {net:cash,average:all/16}
}
function influence(values,codes){
 const blocks=Array.from({length:13},(_,i)=>sum(values.slice(180*i,180*i+180)))
 const diff=sum(values),max=Math.max(...values)
 let count=0
 for(let mask=0;mask<8192;mask++){
  let total=0
  for(const [i,x] of blocks.entries())total+=(mask&(1<<i))?x:-x
  count+=+(Math.abs(total)>=Math.abs(diff))
 }
 return {blocks,diff,win:blocks.filter(x=>x>0).length,peak:codes[values.indexOf(max)],omitDay:diff-max,
  omitBlock:diff-Math.max(...blocks),last360:sum(blocks.slice(-2)),flip:count/8192}
}
function describe(values){
 const v=values.slice().sort((a,b)=>a-b)
 assert.equal(v.length,64)
 return {mean:mean(v),median:(v[31]+v[32])/2,positive:v.filter(x=>x>0).length,min:v[0],max:v[63]}
}
function build(){
 const d=D.read('repack-history.csv').trim().split('\n').slice(1).map(v=>v.split(','))
 const batches=[0,...Array.from({length:64},(_,i)=>i+3)]
 const crowd=J.crowd(),results={5:[],50:[]},obs={5:[],50:[]}
 const field=['control','selected','control16','selected16']
 for(const n of [5,50])results[n]=batches.map(seed=>({seed,control:0,selected:0,control16:0,selected16:0}))
 for(const [i,row] of A.rows().slice(0,3541).entries()){
  if(i>=1201){
   const [code,balls]=row,win=new Uint8Array(34)
   for(const r of balls.slice(0,6))win[r]=1
   assert.equal(code,d[i-1201][0])
   for(const n of [5,50])for(const record of results[n]){
    const q=B.choose(code,n,crowd,record.seed)
    const calc=t=>account(t,win,balls[6],P.active(code)?5:0)
    const a=calc(q.control),b=calc(q.selected)
    record.control+=a.net;record.selected+=b.net
    record.control16+=a.average;record.selected16+=b.average
    if(!record.seed)obs[n].push({vsControl:b.net-a.net,vsD:b.net-Number(d[i-1201][n===5?6:18])+2*n})
   }
  }
  crowd.observe(row)
 }
 const summary={},r=require('./margin-shape.json'),base=require('./repack-results.json').stats
 let log=['注数','随机流',...field].join(',')+'\n'
 for(const n of [5,50]){
  const [original,...alt]=results[n],ref=base[n===5?'five':'live']
  for(const k of ['control','selected'])assert.equal(original[k],r[n][k].fixedNet)
  const diag=k=>influence(obs[n].map(x=>x[k]),d.map(x=>x[0]))
  summary[n]={vsControl:diag('vsControl'),vsD:diag('vsD'),original,
   paired:describe(alt.map(t=>t.selected-t.control)),vsLive:describe(alt.map(t=>t.selected-ref.fixedNet)),
   bluePaired:describe(alt.map(t=>t.selected16-t.control16)),blueLive:describe(alt.map(t=>t.selected16-ref.blueMeanNet)),
   fixedNet:describe(alt.map(t=>t.selected))}
  assert.equal(summary[n].vsD.diff,original.selected-ref.fixedNet)
  for(const t of results[n])log+=[n,t.seed,...field.map(k=>t[k])].join(',')+'\n'
 }
 return {'margin-robust.csv':log,'margin-robust.json':JSON.stringify(summary,null,2)+'\n'}
}
if(require.main===module){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--write')
 for(const [file,body] of Object.entries(build())){
  if(args.length)fs.writeFileSync(__dirname+'/'+file,body,{flag:'wx'})
  else assert.equal(D.digest(D.read(file)),D.digest(body),file)
 }
 console.log('V16.13 · 64 份额外随机对照及 16 蓝均值核验通过')
}
module.exports={account,influence,describe}
