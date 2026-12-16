const fs=require('node:fs'),assert=require('node:assert/strict')
process.chdir(__dirname)
const spec=require('./layout.json'),main=require('./raw.json').main,ans=require('./events.json').slice(2045),model=require('./engine.js')(),lock=require('./lock.json').forecast
function rng(key){return ()=>{key=(key+0x6D2B79F5)|0;let z=Math.imul(key^(key>>>15),1|key);z=(z+Math.imul(z^(z>>>7),61|z))^z;return ((z^(z>>>14))>>>0)/4294967296}}
function mix(a,rng){for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function build(q){
 const rand=rng(Number(q.code)^0xC110561),asc=(x,y)=>x-y
 const r=mix(q.r.slice(0,12).sort(asc),rand),b=mix(q.b.slice(0,5).sort(asc),rand)
 const rest=mix(Array.from({length:33},(_,i)=>i+1).filter(i=>!r.includes(i)),rand)
 const core=spec.rows.map((row,i)=>[row.map(j=>r[j]).sort(asc),b[i]])
 const hybrid=[r.slice(0,6),r.slice(6),rest.slice(0,6),rest.slice(6,12),rest.slice(12,18)].map((a,i)=>[a.sort(asc),b[i]])
 assert.equal(new Set(hybrid.flatMap(t=>t[0])).size,30)
 assert.equal(new Set(core.flatMap(t=>t[0])).size,12)
 return {core,hybrid}
}
const totals={},pack=t=>t.map(([r,b])=>r.concat(b).map(v=>('0'+v).slice(-2)).join('')).join(' / ')
for(const seg of ['all','early','late','pick','last','skip','first','later'])totals[seg]={core:{},hybrid:{}}
let csv=['期号,高分,集中五注,集中常规奖,集中至少四红,集中一等奖,混合五注,混合常规奖,混合至少四红,混合一等奖']
let selected=0
for(const [i,x] of main.entries()){
 if(x.take)selected++
 const t=build(x),row=[x.code,+x.take],d=ans[i];assert.equal(d[0],x.code)
 for(const k in t){
  const a=model.measure(t[k],d[1],d[2])
  row.push(pack(t[k]),a.hit,a.r4,a.jack)
  for(const seg of ['all',i>=741?'late':'early',...(x.take?['pick',selected<=180?'first':'later']:['skip']),...(i>=1316?['last']:[])]){
   const s=totals[seg][k];for(const key in a)s[key]=(s[key]||0)+a[key]
  }
 }
 csv.push(row.join(','))
}
fs.writeFileSync('布局复核.csv','\ufeff'+csv.join('\n')+'\n')
fs.writeFileSync('layout-result.json',JSON.stringify({spec,totals,frozen:{code:lock.code,...build(lock)}}))
console.log(totals)
