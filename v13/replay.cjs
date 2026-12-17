'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict')
process.chdir(__dirname)
const mix=require('./neighbors.js')
const P=require('./engine.js')(),plan=require('./plan.json')
const read=f=>fs.readFileSync(f,'utf8'),hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const src=read('../monitor.cjs')
assert.equal(hash(src),'1f40c56fb86ec8e387b1477b2f2006830ea226efc715db3567ca6aae493dd6a8')
function lib(early){
 const text=(early?src.replaceAll('yr>=2017','yr>=2009'):src)
  .replace('if(i===input.length)archive=','archive=')
  .replace('output.push({rec95,','output.push({panels:archive.groups.map(pack),rec95,')
 return Function('require','module',text+'\nreturn {v94replay,warm96,labels}')(require,{})
}
const recent=require('../research/data/draws.json').map(({special,...t})=>t)
const early=require('../research/direction/早期样本.json').concat(recent).filter(t=>t.code<'2016147')
const {v94replay,warm96,labels}=lib(false)
const first=lib(true).v94replay(early.slice(0,120),early.slice(120),[]).output.slice(0,-1)
const second=v94replay(warm96,recent,[]).output
const pending=second.pop(),cases=first.concat(second)
assert.equal(first.length,1228);assert.equal(second.length,1496);assert.equal(pending.code,plan.first)
const frozen=require('../research/reference/cloud.json').frozen.locks.find(x=>x.target===plan.first)
assert.deepEqual(frozen.groups,pending.panels)
const actual=new Map(early.concat(recent).map(t=>[t.code,t.red.concat(t.blue)]))
const ref=read('../v12/results.csv').trim().split('\n').slice(1).map(x=>x.split(','))
const m=P.machine(),all=[]
const lines=['期号,开奖编码,触发编号,实际编号,相对新增,相对损失,配对改变,P1五注,V9.5五注,只切换五注,只配对五注,常规奖,中蓝,至少四红,至少五红,同注至少四红和蓝,同注至少五红和蓝,一等奖,二等奖,对照常规奖,任一候选常规奖,任一候选六红,任一候选一等奖,任一候选二等奖,逐方案常规奖,合格结构,Q2五注,Q2常规奖,Q2一等奖,Q2二等奖,不同原六红,新增邻域数,邻域含六红,回退,五组支持数']
for(const [j,r] of cases.entries()){
 const p=m.predict(r.panels),q=mix(p.pool,r.code),draw=actual.get(r.code)
 const {scores:s,any,six,one,two,wins}=m.add(p,draw)
 assert.ok(P.isSpread(q.tickets))
 s.push(P.score(q.tickets,draw))
 const covered=+q.contains(draw.slice(0,6))
 assert.ok(!covered||!six)
 assert.equal(ref[j][0],r.code);assert.equal(P.pack(p.arms[1]),ref[j][5].replaceAll(' / ',''))
 assert.equal(s[1].hit,+ref[j][19])
 for(const [a,b] of [[0,2],[1,3]]){
  assert.equal(s[a].hit,s[b].hit);assert.equal(s[a].first+s[a].second,s[b].first+s[b].second)
 }
 assert.ok(p.eligible[0]);const main94=P.score(p.pool[0],draw)
 all.push({code:r.code,main94,s,any,six,one,two,covered,count:q.count,old:q.old,back:+q.fallback,changed:+p.changed,selected:+(p.chosen!==1),eligible:p.eligible.filter(Boolean).length})
 lines.push([r.code,P.pack([draw]),p.trigger.i,p.chosen,p.trigger.plus||0,p.trigger.minus||0,+p.changed,...p.arms.map(P.pack),...Object.values(s[0]),s[1].hit,any,six,one,two,'W'+wins.join(''),'V'+p.eligible.map(Number).join(''),P.pack(q.tickets),s[4].hit,s[4].first,s[4].second,q.old,q.count,covered,+q.fallback,q.support.join(' ')].join(','))
}
function stats(a){
 const sum=f=>a.reduce((s,x)=>s+f(x),0)
 const arms=a[0].s.map((_,i)=>Object.fromEntries(Object.keys(a[0].s[i]).map(k=>[k,sum(t=>t.s[i][k])])))
 const more=sum(x=>+(x.s[0].hit&&!x.s[1].hit)),lost=sum(x=>+(!x.s[0].hit&&x.s[1].hit))
 const etc=Object.fromEntries(['any','six','one','two','selected','changed','eligible','old','count','covered','back'].map(k=>[k,sum(t=>t[k])]))
 let max={value:-1},targets=0
 for(let j=180;j<=a.length;j++){
  const v=a.slice(j-180,j).reduce((s,t)=>s+t.s[0].hit,0)
  if(v>max.value)max={value:v,start:a[j-180].code,end:a[j-1].code}
  if(v>=108)targets++
 }
 const v94=Object.fromEntries(Object.keys(a[0].main94).map(k=>[k,sum(t=>t.main94[k])]))
 return {v94,n:a.length,from:a[0].code,to:a.at(-1).code,arms,more,lost,...etc,max,targets}
}
const results={all:stats(all),early:stats(first.map((_,j)=>all[j])),late:stats(all.slice(first.length)),last:stats(all.slice(-180))}
const next=m.predict(pending.panels)
const lock={protocol:plan.id,source:plan.cutoff,target:plan.first,originalHash:frozen.hash,chosen:next.chosen,trigger:next.trigger,groups:next.arms.map(P.pack),model:hash(read('engine.js')),spec:hash(read('plan.json')),warmHash:hash(JSON.stringify(m.state))}
const ex=mix(next.pool,plan.first)
lock.q2={code:plan.first,groups:P.pack(ex.tickets),model:hash(read('neighbors.js')),spec:hash(read('q2.json'))}
const report={results,labels,lock,warm:m.state}
fs.writeFileSync('study.js','const V13='+JSON.stringify(report)+'\n')
fs.writeFileSync('lock.json',JSON.stringify(lock,null,2)+'\n')
fs.writeFileSync('results.csv','\ufeff'+lines.join('\n')+'\n')
for(const [k,x] of Object.entries(results))console.log(k,x.arms.map(a=>a.hit),x.more,x.lost,x.selected,x.changed,x.any,x.six,x.max)
console.log(results.all.arms,lock.chosen)
