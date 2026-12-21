'use strict'
// Search uses template ranks only. No issue, winning numbers or prize history.
const assert=require('node:assert/strict')
const Q=require('./value-shapes.cjs'),Z=require('./frontier.cjs')
const seq=n=>Array.from({length:n},(_,i)=>i)
const pop=x=>{let n=0;for(;x;x&=x-1)n++;return n}
const overlap=(u,v)=>u.red.filter(x=>v.red.includes(x)).length
const lex=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0}
function partitions(n,cap=n){
 if(!n)return [[]]
 const out=[]
 for(let i=Math.min(n,cap);i>0;i--)for(const rest of partitions(n-i,i))out.push([i,...rest])
 return out
}
function five(){
 const rows=partitions(5).map(widths=>{
  const labels=widths.flatMap((k,i)=>Array(k).fill(i+1))
  const q=Q.shapes(5).base.map((t,i)=>({...t,blue:labels[i]}))
  return {widths,...Z.exact(q)}
 })
 return rows.sort((a,b)=>b.paid-a.paid||b.profit-a.profit)
}
function sides(q){
 assert.equal(q.length,50)
 for(const [i,t] of q.entries()){
  assert.equal(t.blue,i<20?1:2+Math.floor((i-20)/2))
  for(const u of q.slice(0,i))assert.ok(overlap(t,u)<=(t.blue===u.blue?1:2))
 }
 const left=[],right=[]
 for(const i of seq(50)){
  const side=q.slice(0,20).every((t,j)=>i===j||overlap(t,q[i])<=1)?left:right
  assert.ok(side.every(j=>overlap(q[j],q[i])<=1))
  side.push(i)
 }
 assert.deepEqual([left.length,right.length],[26,24])
 return [left,right]
}
// Enumerate mixed independent sets by their smaller side. Once the opposite
// compatible pool falls below its minimum size, no extension can work.
function mixedSets(q,sides){
 const pairs=[]
 for(const s of [0,1]){
  const a=sides[s],b=sides[1-s],limit=10-s
  const ok=a.map(i=>b.reduce((m,j,k)=>overlap(q[i],q[j])<=1?m|(1<<k):m,0))
  function extend(start,mask,allowed){
   const size=pop(mask),need=20-size
   if(pop(allowed)<20-limit)return
   if(size&&pop(allowed)>=need){
    subsets(allowed,need,m=>pairs.push(s?[m,mask]:[mask,m]))
   }
   if(size===limit)return
   for(let i=start;i<a.length;i++)extend(i+1,mask|(1<<i),allowed&ok[i])
  }
  extend(0,0,(1<<b.length)-1)
 }
 return pairs
}
function subsets(pool,k,visit,mask=0){
 if(!k){visit(mask);return}
 while(pool){
  const bit=pool&-pool
  pool^=bit
  subsets(pool,k-1,visit,mask|bit)
 }
}
function assign(q,groups,keep){
 const picked=new Set(keep),open=[],blue=q.map((_,i)=>picked.has(i)?1:0)
 assert.equal(picked.size,20)
 for(let i=20;i<50;i+=2){
  if(!blue[i]&&!blue[i+1])blue[i]=blue[i+1]=q[i].blue
  else open.push(q[i].blue)
 }
 const [a,b]=groups.map(side=>side.filter(i=>!blue[i]))
 function pair(i,j){
  assert.ok(overlap(q[i],q[j])<=1)
  blue[i]=blue[j]=open.shift()
 }
 if(a.length%2){
  const i=a.findIndex(u=>b.some(v=>overlap(q[u],q[v])<=1))
  assert.ok(i>=0)
  const j=b.findIndex(v=>overlap(q[a[i]],q[v])<=1)
  pair(a.splice(i,1)[0],b.splice(j,1)[0])
 }
 for(const side of [a,b])for(let i=0;i<side.length;i+=2)pair(side[i],side[i+1])
 assert.equal(open.length,0)
 assert.deepEqual(seq(16).map(i=>blue.filter(b=>b===i+1).length),[20,...Array(15).fill(2)])
 return q.map(({red},i)=>({red,blue:blue[i]}))
}
// A tie can occur only on the heavy blue, with no four-red ticket and
// no three-red ticket in its group. Count the two sets of three-red hits.
function histogram(q,groups,mixed,onClean){
 const tables=[new Map(),new Map()],loss=mixed.map(()=>0)
 const masks=groups.flatMap(side=>side.map(i=>Uint8Array.from({length:34},(_,v)=>+q[i].red.includes(v))))
 let clean=0
 for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
 for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)next:for(let f=e+1;f<=33;f++){
  let u=0,v=0
  for(let i=0;i<50;i++){
   const m=masks[i],n=m[a]+m[b]+m[c]+m[d]+m[e]+m[f]
   if(n>=4)continue next
   if(n===3){if(i<26)u|=1<<i;else v|=1<<(i-26)}
  }
  clean++
  if(onClean)onClean(u,v,groups)
  tables[0].set(u,(tables[0].get(u)||0)+1)
  tables[1].set(v,(tables[1].get(v)||0)+1)
  for(let j=0;j<mixed.length;j++)if(!(mixed[j][0]&u)&&!(mixed[j][1]&v))loss[j]++
 }
 return {tables,loss,clean}
}
function search(q=Q.shapes(50).two,{onClean,onGroup}={}){
 const groups=sides(q),mixed=mixedSets(q,groups)
 const {tables,loss,clean}=histogram(q,groups,mixed,onClean)
 let best=Infinity,worst=0,winners=0,keep=null
 const counts=[0,0,mixed.length],ranges=[]
 function consider(ties,indices){
  if(onGroup)onGroup(ties,indices)
  worst=Math.max(worst,ties)
  if(ties>best)return
  const rows=indices().sort((a,b)=>a-b)
  if(ties<best){winners=0;best=ties;keep=rows}
  winners++
  if(lex(rows,keep)<0)keep=rows
 }
 for(const [s,side] of groups.entries()){
  let min=Infinity,max=0
  subsets((1<<side.length)-1,side.length-20,excluded=>{
   let ties=tables[s].get(0)||0
   // Every triple hit must lie inside the excluded four or six rows.
   for(let m=excluded;m;m=(m-1)&excluded)ties+=tables[s].get(m)||0
   counts[s]++
   min=Math.min(min,ties);max=Math.max(max,ties)
   consider(ties,()=>side.filter((_,j)=>!(excluded&(1<<j))))
  })
  ranges.push([min,max])
 }
 mixed.forEach((m,k)=>{
  const rows=groups.flatMap((side,s)=>side.filter((_,i)=>m[s]&(1<<i)))
  assign(q,groups,rows)
  consider(loss[k],()=>rows)
 })
 const template=assign(q,groups,keep)
 const ref=Z.exact(q),result=Z.exact(template)
 const paid=Q.total/16+50*163*15+30*5265
 assert.equal(ref.paid,paid)
 for(const k of ['floor','first','second','top4','paid','hit'])assert.equal(ref[k],result[k])
 assert.equal(result.profit,paid-best)
 assert.ok(result.profit>=ref.profit)
 return {template,counts,ranges,mixedTies:loss,clean,best,worst,winners,keep,ref,result}
}
module.exports={five,sides,mixedSets,search,assign,partitions}
