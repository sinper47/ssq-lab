'use strict'
const fs=require('node:fs'), assert=require('node:assert/strict'), crypto=require('node:crypto')
const S=require('../records.js'), W=require('./width.cjs'), stat=require('./time-stat.cjs')
const P=require('./time-plan.json'), lock=require('./width-lock.json')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const csv=f=>read(f+'.csv').trim().split('\n').slice(1).map(s=>s.split(','))
const names=[...P.base,'T0','T2','T6','H6','L7','D10','D16','D25','D50','C50','U50','T50']
const sum=a=>a.reduce((s,x)=>s+x,0)
const seq=n=>Array.from({length:n},(_,i)=>i)

function national(){
  assert.equal(hash(read('tier-counts.json')),P.derivedCountsSHA256)
  const more=require('./tier-counts.json'), market=require('./joint-market.json'), price=require('./prices.json')
  const draws=S.merge(require('../research/data/draws.json'),require('../research/direction/早期样本.json'),require('../cloud.json').draws).reverse().filter(d=>d.code<=P.national[1])
  assert.deepEqual([draws.length,more.length,market.length,price.length],[3542,3542,3542,3542])
  assert.deepEqual([draws[0].code,draws.at(-1).code],P.national)
  return draws.map((d,i)=>{
    const [id,sales,c1,c2]=market[i], [issue,...rest]=more[i], [ref,p1m,p2m]=price[i]
    assert.ok(+d.code===id&&id===issue&&id===ref&&sales>0&&rest.length===4)
    const counts=[c1,c2,...rest]
    assert.ok(counts.every(v=>Number.isSafeInteger(v)&&v>=0))
    return {...d,sales,counts,price:{p1m,p2m},x:counts.map(c=>Math.log((c+.5)*2e6/sales))}
  })
}

function panels(draws){
  const [f,u,j,c,p]=['focus','upgrade','joint','history','../v13/results'].map(csv)
  const a=draws.filter(d=>P.replay[0]<=d.code&&d.code<=P.replay[1])
  assert.equal(a.length,P.warmup+P.blocks*P.size)
  for(const table of [f,u,j,c,p]) assert.equal(table.length,a.length)
  return a.map((d,i)=>{
    assert.ok([f,u,j,c,p].every(t=>t[i][0]===d.code))
    assert.equal(c[i][1],W.pack(d))
    const groups=[...f[i].slice(1,4),f[i][5],u[i][1],j[i][1],c[i][2],p[i][7]].map(S.unpack)
    for(const q of groups){
      assert.equal(new Set(q.map(t=>t.blue)).size,5)
      assert.ok(q.every((v,h)=>q.slice(0,h).every(t=>v.red.filter(n=>t.red.includes(n)).length<=1)))
    }
    return {d,groups}
  })
}

function settle(q,d){
  const counts=[0,0,0,0,0,0],levels=[]
  let gross=0,five=0,top=0,bonus=0
  const special=d.code>='2026014'&&d.code<='2026075'
  for(const t of q){
    const {level,red,blue}=S.score(t,d)
    levels.push(level)
    if(red>=5)five=1
    if(special && red===3 && !blue)bonus++
    if(!level)continue
    const amount=S.unit(level,d.price)
    assert.ok(amount>0,'缺少当期奖金 '+d.code)
    gross+=amount;counts[level-1]++
    if(!top||level<top)top=level
  }
  return {counts,levels:levels.join(''),gross,top,five,bonus,hit:+!!top,points:top?13-top:0,cost:q.length*2}
}

// Match the pre-draw feature vector at i to previous starts only.
function neighbors(features,i,lag=1,k=6){
  const n=P.history, v=features[i-lag]
  const columns=seq(k)
  const scale=columns.map(j=>{
    let a=0,b=0
    for(let h=i-n;h<i;h++){const t=features[h-lag][j];a+=t;b+=t*t}
    return Math.max(1e-12,(b-a*a/n)/n)
  })
  const ranked=seq(n).map(j=>{
    const h=i-n+j,x=features[h-lag]
    let dist=0
    for(let c=0;c<k;c++)dist+=(v[c]-x[c])**2/scale[c]
    return [h,dist]
  })
  return ranked.sort((a,b)=>a[1]-b[1]||b[0]-a[0]).slice(0,P.neighbors).map(x=>x[0])
}
function choose(features,prior){
  const i=prior.length, nearest=neighbors(features,i)
  const best=(idx,metric='points')=>{
    const scores=P.base.map((_,j)=>sum(idx.map(h=>prior[h][j][metric])))
    return scores.indexOf(Math.max(...scores))
  }
  return [best(seq(180).map(j=>i-180+j)),best(neighbors(features,i,1,2)),
    best(nearest),best(nearest,'hit'),best(neighbors(features,i,8))]
}

function simulate(a){
  const features=a.map(r=>r.d.x), prior=[], ledger=[]
  for(const {d,groups} of a){
    const picks=prior.length>=P.warmup?choose(features,prior):null
    let wide,alternate
    if(picks){
      wide=W.expand(d.code,groups[0])
      alternate=W.expand(d.code,groups[picks[2]])
    }
    const base=groups.map(q=>settle(q,d))
    if(picks){
      const extra=[...W.sizes.slice(1).map(n=>wide.slice(0,n)),W.fiveBlue(wide),W.independent(d.code),alternate]
      const results=[...base,...picks.map(i=>base[i]),...extra.map(q=>settle(q,d))]
      assert.equal(results.length,names.length)
      ledger.push({code:d.code,picks,r:Object.fromEntries(names.map((name,i)=>[name,results[i]]))})
    }
    prior.push(base)
  }
  return ledger
}

function report(ledger){
  const summary={start:ledger[0].code,end:ledger.at(-1).code,n:ledger.length,data:{}}
  for(const name of names){
    const a=ledger.map(row=>row.r[name])
    const count=test=>a.filter(test).length
    const cost=sum(a.map(t=>t.cost)),gross=sum(a.map(t=>t.gross))
    summary.data[name]={hit:count(t=>t.hit),five:count(t=>t.five),top4:count(t=>t.top&&t.top<=4),
      top3:count(t=>t.top&&t.top<=3),paid:count(t=>t.gross>=t.cost),profit:count(t=>t.gross>t.cost),
      cost,gross,net:gross-cost,prizes:seq(6).map(j=>sum(a.map(t=>t.counts[j]))),
      bonus:sum(a.map(t=>t.bonus)),added:count(t=>t.bonus&&!t.hit)}
  }
  return summary
}

function paired(ledger,blocks,name){
  const diff=ledger.map(t=>t.r.T6.hit-t.r[name].hit)
  const deltas=blocks.map(b=>b.data.T6.hit-b.data[name].hit)
  const observed=Math.abs(sum(deltas))
  let extreme=0
  for(let mask=0;mask<2**blocks.length;mask++){
    let delta=0
    for(let j=0;j<blocks.length;j++)delta+=(mask>>j&1)?deltas[j]:-deltas[j]
    extreme+=+(Math.abs(delta)>=observed)
  }
  return {name,more:diff.filter(v=>v===1).length,less:diff.filter(v=>v===-1).length,delta:sum(diff),
    wins:deltas.filter(x=>x>0).length,losses:deltas.filter(x=>x<0).length,p:extreme/2**blocks.length}
}

async function frozen(){
  const db=require('../cloud.json')
  const state=await S.verify(db,...['study','c2'].map(k=>JSON.parse(read(k+'.js').split('=')[1]).lock))
  const main=state.checked.get(lock.target)
  assert.equal(main.hash,lock.parent)
  assert.equal(main.version,lock.base)
  assert.equal(lock.model,hash(read('width.cjs')))
  assert.equal(lock.expected,main.expected)
  assert.equal(lock.source,main.source)
  assert.ok(Date.parse(lock.time)>=Date.parse(main.time)&&Date.parse(lock.time)<Date.parse(main.expected+'T19:55:00+08:00'))
  const q=W.expand(lock.target,main.tickets)
  assert.deepEqual(q.map(W.pack),lock.groups)
  return W.enumerate(q)
}

async function generate(){
  const nationalRows=national(),a=panels(nationalRows)
  const ledger=simulate(a),all=report(ledger)
  const blocks=seq(P.blocks).map(i=>report(ledger.slice(i*P.size,(i+1)*P.size)))
  const contrasts=['V9.4','J3','R1','T0','T2'].map(name=>paired(ledger,blocks,name))
  const choices=P.base.map((name,j)=>[name,ledger.filter(t=>t.picks[2]===j).length])
  const recent=report(ledger.slice(-360)),bonus=report(ledger.filter(t=>t.code>='2026014'&&t.code<='2026075'))
  const rows=ledger.map(t=>[t.code,...t.picks.map(i=>P.base[i]),...['T6','V9.4','D10','D16','D25','D50','C50','U50','T50'].flatMap(name=>{
    const r=t.r[name];return ['L'+r.levels,r.gross,r.bonus]
  })])
  const header=['期号','T0','T2','T6','H6','L7',...['T6','V9.4','D10','D16','D25','D50','C50','U50','T50'].flatMap(name=>[name+'逐注奖级',name+'常规奖金',name+'福运奖注数'])]
  const audit='\ufeff'+[header,...rows].map(a=>a.join(',')).join('\n')+'\n'
  const result={all,recent,bonus,blocks,contrasts,choices,market:stat.markets(nationalRows),scan:stat.scanOrder(nationalRows),
    forecasts:stat.scoreWindows(nationalRows),exact:await frozen(),target:lock.target,sha:hash(audit)}
  return {audit,result}
}

if(require.main===module)generate().then(({audit,result})=>{
  const out='const SSQTime='+JSON.stringify(result)+'\n'
  if(process.argv.includes('--write')){
    fs.writeFileSync(__dirname+'/time-results.js',out)
    fs.writeFileSync(__dirname+'/time-ledger.csv',audit)
  }else{
    assert.ok(read('time-results.js')===out,'time-results.js mismatch')
    assert.ok(read('time-ledger.csv')===audit,'time-ledger.csv mismatch')
  }
  console.log('Verified',result.all.n,'draws,',result.blocks.length,'blocks, 1999 permutations, all 17721088 outcomes')
}).catch(e=>{console.error(e);process.exitCode=1})
module.exports={national,panels,choose,settle,simulate,report,generate}
