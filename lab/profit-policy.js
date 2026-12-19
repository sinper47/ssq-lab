'use strict'
// Pure walk-forward rules. The current draw is never an input to choose().
const ProfitPolicy=(()=>{
  const keys=['zero','cover','leader','positive','stress']
  function choose(past,cost) {
    if (past.length!==180) throw Error('需要 180 期完整训练数据')
    const arms=Object.keys(past[0])
    let leader=null, best=-Infinity, stress=null, safe=0
    for (const arm of arms) {
      const gross=past.map(day=>day[arm])
      if (!gross.every(v=>Number.isSafeInteger(v)&&v>=0)) throw Error('历史奖金待核实')
      const net=gross.reduce((a,b)=>a+b,0)-180*cost
      if(net>best) {best=net;leader=arm}
      const reduced=net-Math.max(...gross)
      if(reduced>safe) {safe=reduced;stress=arm}
    }
    return {zero:null,cover:'cover',leader,positive:best>0?leader:null,stress}
  }
  function empty() {
    return {active:0,hit:0,paid:0,profit:0,cost:0,gross:0,net:0,peak:0,drawdown:0,
      first:0,second:0,top3:0,top4:0,five:0}
  }
  function run(seed,days,n) {
    const past=seed.slice(), stats=Object.fromEntries(keys.map(k=>[k,empty()]))
    const trace=[]
    for(const day of days) {
      const picks=choose(past,2*n)
      const rewards={}
      for(const key of keys) {
        const t=stats[key], arm=picks[key]
        if(!arm) {rewards[key]=0;continue}
        const r=day[arm]
        if(!Number.isSafeInteger(r.gross)) throw Error('浮动奖待核实')
        rewards[key]=r.gross
        t.active++
        t.cost+=2*n
        t.gross+=r.gross
        t.hit+=Number(r.gross>0)
        t.paid+=Number(r.gross>=2*n)
        t.profit+=Number(r.gross>2*n)
        t.first+=Number(r.top===1)
        t.second+=Number(r.top===2)
        t.top3+=Number(r.top>0&&r.top<=3)
        t.top4+=Number(r.top>0&&r.top<=4)
        t.five+=Number(r.five)
        t.net=t.gross-t.cost
        t.peak=Math.max(t.peak,t.net)
        t.drawdown=Math.max(t.drawdown,t.peak-t.net)
      }
      trace.push({picks,rewards})
      past.shift()
      past.push(amounts(day))
    }
    return {stats,trace,next:choose(past,2*n)}
  }
  function amounts(day) {
    return Object.fromEntries(Object.entries(day).map(([k,v])=>[k,v.gross]))
  }
  function follow(lock,db,S) {
    const draws=db.draws.filter(d=>d.code>=lock.start).sort((x,y)=>x.code.localeCompare(y.code)).slice(0,180)
    const days={5:[],50:[]}
    let previous=lock.source
    for(const [i,d] of draws.entries()) {
      const y=+previous.slice(0,4)
      if(!S.valid(d)||!(+d.code===+previous+1||(+d.code===(y+1)*1000+1&&+previous.slice(4)>=140)))throw Error('开奖序列待核实')
      for(const n of [5,50]) {
        const results={}
        for(const [id,raw] of Object.entries(lock.series[i][n])) {
          const q=S.parse(raw.match(/.{14}/g).join('\n'))
          if(q.length!==n) throw Error('模拟注数不符')
          const award=S.award({tickets:q},d,db.frozen.prices[d.code])
          if(award.amount==null) throw Error('第 '+d.code+' 期浮动奖待核实')
          results[id]={gross:award.amount,top:award.top,five:q.some(t=>S.score(t,d).red>=5)}
        }
        days[n].push(results)
      }
      previous=d.code
    }
    return {codes:draws.map(d=>d.code),results:Object.fromEntries([5,50].map(n=>[n,run(lock.seed[n],days[n],n)]))}
  }
  return {keys,amounts,choose,run,follow}
})()
if(typeof module!=='undefined')module.exports=ProfitPolicy
