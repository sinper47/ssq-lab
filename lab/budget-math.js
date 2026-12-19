'use strict'
const BudgetMath = (() => {
  const outcomes=17721088
  // 6,5,4,3 reds have 1,162,5265,58500 possible sets respectively.
  const counts=[1,15,162,162*15+5265,5265*15+58500,1107568-1-162-5265-58500]
  const fixed=counts.slice(2).reduce((s,v,i)=>s+v*[3000,200,10,5][i],0)
  const threshold=2*outcomes-fixed
  const expected=(first,second)=>(first+15*second-threshold)/outcomes
  function chances(size,n) {
    const p=size/outcomes
    const once=x=>-Math.expm1(n*Math.log1p(-x))
    return {first:p,second:15*p,any:16*p,firstEver:once(p),secondEver:once(15*p),anyEver:once(16*p)}
  }
  function combine(blocks) {
    const n=blocks.reduce((s,b)=>s+b.n,0)
    return Object.keys(blocks[0].rows).map(id=>{
      const size=['J3','T6'].includes(id)?5:Number(id.slice(1))
      const rows=blocks.map(b=>b.rows[id])
      const sum=f=>rows.reduce((s,r)=>s+f(r),0)
      const total=k=>sum(r=>r[k])
      const series=k=>rows[0][k].map((_,i)=>sum(r=>r[k][i]))
      const cost=2*size*n, gross=total('gross'), net=gross-cost
      const positive=blocks.filter(b=>b.rows[id].gross>2*size*b.n).length
      return {id,size,n,hit:total('hit'),paid:total('paid'),profit:total('profit'),
        blueHit:total('blueHit')/(16*n),bluePaid:total('bluePaid')/(16*n),
        blueProfit:total('blueProfit')/(16*n),blueNet:total('blueGross')/16-cost,
        five:total('five'),bonus:total('bonus'),cost,gross,net,roi:net/cost,
        periods:series('periods'),prizes:series('prizes'),positive}
    })
  }
  return {combine,chances,counts,threshold,expected,outcomes}
})()
if (typeof module!=='undefined') module.exports=BudgetMath
