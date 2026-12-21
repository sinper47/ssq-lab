'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const N=BudgetMath.outcomes
const labels={even:'均分蓝球',cover:'回本优先',surplus:'盈利优先',floor5:'保留 5 元',floor10:'保留 10 元'}
const fmt=n=>n.toLocaleString('zh-CN')
const rate=(count,places=2)=>(count*100/N).toFixed(places)+'%'
const money=n=>fmt(n)+' 元'
const bill=n=>'<strong class="'+(n<0?'minus':'')+'">'+fmt(n)+'</strong>'
function table(header,rows) {
  const th=t=>'<th scope="col">'+t+'</th>'
  const tr=([k,...v])=>'<tr><th scope="row">'+k+'</th>'+v.map(x=>'<td>'+x+'</td>').join('')+'</tr>'
  return '<div class="scroll" tabindex="0" role="region" aria-label="'+header.join('、')+'"><table><thead><tr>'+
    header.map(th).join('')+'</tr></thead><tbody>'+rows.map(tr).join('')+'</tbody></table></div>'
}
function profile(counts) {
  const runs=[]
  for(const c of counts) {
    if(runs.at(-1)?.count===c)runs.at(-1).copies++
    else runs.push({count:c,copies:1})
  }
  return runs.map(({count,copies})=>copies<3?Array(copies).fill(count).join(' + '):count+' × '+copies).join(' + ')
}
let live=null
let budget=5
const policies={zero:'零投入',cover:'固定配注',leader:'滚动切换',positive:'正收益才参与',stress:'压力测试'}
function totals(stats) {
  return table(['策略','参与期','票面','奖金','净额','最大回撤'],Object.entries(policies).map(([id,name])=>{
    const r=stats[id]
    return [name,fmt(r.active),fmt(r.cost),fmt(r.gross),bill(r.net),fmt(r.drawdown)]
  }),'净收益对照')
}
function tierRows(stats) {
  return table(['策略','中奖期','回本期','回本率','盈利期','至少五红','一等','二等','三等及以上','四等及以上'],
    Object.entries(policies).map(([id,name])=>{
      const r=stats[id]
      return [name,r.hit,r.paid,r.active?(100*r.paid/r.active).toFixed(2)+'%':'—',r.profit,r.five,r.first,r.second,r.top3,r.top4]
    }))
}
function renderProfit(n) {
  budget=n
  for(const button of $('profitSize').children)button.setAttribute('aria-pressed',parseInt(button.textContent,10)===n)
  const r=ProfitHistory.results[n]
  $('pastStats').innerHTML=totals(r)
  $('pastTiers').innerHTML=tierRows(r)
  $('conclusion').textContent='每期 '+n+' 注的滚动切换比固定配注多亏 '+money(r.cover.net-r.leader.net)+
    '。主规则和正收益筛选均未参与，无法据此评估参与后的盈利能力。'
  if(!live)return
  const follow=live.results[n], count=live.codes.length
  $('forward').textContent='模拟留档已核验 · '+count+' / 180 期已结算。'+(count?'核至 '+live.codes.at(-1)+' 期。':'第 2026146 期尚未开奖。')+
    (count===180?'本轮已结束。':'下一期压力测试结果为'+(follow.next.stress?'模拟 '+labels[follow.next.stress]:'不参与，模拟投入 0 元')+'。')
  $('forwardStats').innerHTML=count?totals(follow.stats)+'<details><summary>独立奖级与逐期决策</summary>'+tierRows(follow.stats)+
    table(['期号','压力测试','当期净额','滚动切换','当期净额'],follow.trace.map(({picks,rewards},i)=>[
      live.codes[i],labels[picks.stress]||'不参与',bill(picks.stress?rewards.stress-2*n:0),labels[picks.leader],bill(rewards.leader-2*n)
    ]))+'</details>':''
}
$('profitSize').onclick=e=>{if(e.target.tagName==='BUTTON')renderProfit(parseInt(e.target.textContent,10))}
async function track() {
  const [archive,db]=await Promise.all(['profit-lock.json','../cloud.json'].map(async url=>{
    const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(20000)})
    if(!r.ok)throw Error()
    return r.text()
  }))
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(archive))
  const hex=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  if(hex!==ProfitHistory.hash)throw Error()
  live=ProfitPolicy.follow(JSON.parse(archive),JSON.parse(db),SSQ)
  renderProfit(budget)
}
function render(n) {
  if(n===5||n===50)renderProfit(n)
  const {variants,bound}=Frontier.rows[n-5]
  const lines=Object.entries(variants), high=variants.even
  const top=Math.max(...lines.map(([,r])=>r.paid))
  const baseline=Frontier.baseline.find(b=>b.size===n)
  $('size').value=n
  $('current').textContent=n
  $('cost').textContent='票面 '+money(2*n)
  for(const button of $('quick').children)button.setAttribute('aria-pressed',+button.textContent===n)
  $('headline').innerHTML=[
    ['可保证返还上限',money(high.floor),'最坏仍亏 '+money(2*n-high.floor)],
    ['本组最高回本率',rate(top),'含持平'],
    ['任意方案回本上界',rate(bound),top===bound?'已达到上界':'未证明可达'],
    ['四等奖及以上',rate(high.top4,4),'覆盖已到上限']
  ].map(([title,num,sub])=>'<div class="metric"><span>'+title+'</span><b>'+num+'</b><small>'+sub+'</small></div>').join('')
  $('finding').textContent=n===5?'五注用 2 + 2 + 1 配蓝，六红组间不重叠，已达到任意五注的回本率上限。改为 3 + 2，严格盈利概率更高。':
    '即使按最宽松的上界估计，同额任意组合的单期亏损概率也至少为 '+(Math.floor((N-bound)*10000/N)/100).toFixed(2)+'%。各方案的一至四等奖覆盖相同。'
  $('compare').innerHTML=table(['方案','最低返还','中奖率','回本率','盈利概率'],
    lines.map(([k,r])=>[labels[k],money(r.floor),rate(r.hit),r.paid===top?'<b>'+rate(r.paid)+'</b>':rate(r.paid),rate(r.profit)]))
  $('bars').innerHTML=lines.map(([k,r])=>{
    const parts=[N-r.paid,r.paid-r.profit,r.profit]
    const text=parts.map(x=>rate(x)).join(' / ')
    return '<div class="bar"><span>'+labels[k]+'</span><div class="track" role="img" aria-label="亏损、持平、盈利 '+text+'">'+
      parts.map(x=>'<i style="width:'+rate(x,6)+'"></i>').join('')+'</div><small>'+text+'</small></div>'
  }).join('')
  $('profiles').innerHTML=table(['方案','每个蓝球的注数','回本上界'],
    lines.map(([k,r])=>[labels[k],profile(r.counts),rate(r.floorBound,4)]))
  $('highSize').textContent=n+' 注 · '+money(2*n)
  $('gain').textContent='本页各组合均覆盖 '+fmt(high.top4)+' 种四等奖及以上结果。'+
    (baseline?'相较 2011070 期原 D'+n+' 的 '+fmt(baseline.top4)+' 种，'+
      (high.top4===baseline.top4?'覆盖不变。':'增加 '+fmt(high.top4-baseline.top4)+' 种，提升 '+((high.top4-baseline.top4)*100/N).toFixed(4)+' 个百分点。'):'')
  $('highTable').innerHTML=table(['奖级','覆盖结果数','单期概率','平均每多少期一次'],
    [['一等奖',high.first],['二等奖',high.second],['三等奖',high.top3-high.first-high.second],
     ['四等奖',high.top4-high.top3],['三等及以上',high.top3],['四等及以上',high.top4]].map(([level,v])=>
      [level,fmt(v),rate(v,7),fmt(Math.round(N/v))]))
  const example=BudgetMath.expected(10000000,100000)
  $('scenario').textContent='假设一等奖均值为 1,000 万元，二等奖均值为 10 万元，'+n+' 注的单期期望净额为 '+
    (example*n).toFixed(2)+' 元。若一等奖均值保持不变，二等奖均值需要达到约 112.16 万元，才可能平均回本。'
  $('history').textContent='每期 '+n+' 注，累计票面 '+money(high.history.cost)+'。同一批期号中，以下方案累计均亏损。'
  $('actual').innerHTML=table(['方案','中奖期','回本期','回本率','盈利期','奖金 / 元','净额 / 元'],
    lines.map(([k,{history:h}])=>[labels[k],fmt(h.hit),h.paid,(100*h.paid/Frontier.draws).toFixed(2)+'%',h.profit,fmt(h.gross),bill(h.net)]))
  $('tiers').innerHTML=table(['按期计','一等','二等','三等','四等','五等','六等','至少五红'],
    lines.map(([k,{history:h}])=>[labels[k],...h.tiers.map(fmt),h.five]))
}
$('quick').onclick=e=>{if(e.target.tagName==='BUTTON')render(+e.target.textContent)}
$('size').oninput=e=>render(+e.target.value)
$('csv').onclick=()=>{
  const head=['注数','方案','票面元','最低返还元','蓝球注数','理论中奖率','理论回本率','理论盈利概率','任意同额回本上界','同最低返还约束回本上界','一等概率','二等概率','三等及以上概率','四等及以上概率',
    '历史期数','历史中奖期','历史回本期','历史盈利期','同注至少五红期','历史票面','历史常规奖金','历史净额','一等期','二等期','三等期','四等期','五等期','六等期']
  const rows=Frontier.rows.flatMap(({n,variants,bound})=>Object.entries(variants).map(([k,r])=>{
    const h=r.history
    return [n,labels[k],2*n,r.floor,profile(r.counts),
      ...[r.hit,r.paid,r.profit,bound,r.floorBound,r.first,r.second,r.top3,r.top4].map(x=>rate(x,8)),
      Frontier.draws,h.hit,h.paid,h.profit,h.five,h.cost,h.gross,h.net,...h.tiers]
  }))
  const csv='\ufeff'+[head,...rows].map(row=>row.join(',')).join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  a.download='ssq-frontier.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const report=ConditionalResults
const armNames=['5 注固定','5 注候选','50 注固定','50 注候选']
$('conditionalNet').innerHTML=table(['方案','票面','常规奖金','福运奖','净额'],
  report.portfolios.map((r,i)=>[armNames[i],fmt(r.cost),fmt(r.gross),fmt(r.bonus),bill(r.net)]))
$('conditionalError').innerHTML=table(['区间','整体均值','原分组','新估计'],
  [['全段','all'],['最近 360 期','recent'],['特别 62 期','special']].map(([name,k])=>[name,...report[k].map(v=>fmt(v[0]))]))
$('conditionalTiers').innerHTML=table(['方案','中奖','回本','至少五红','一等','二等'],
  report.portfolios.map((r,i)=>[armNames[i],r.hit,r.paid,r.five,r.first,r.second]))
const initial=Number(new URLSearchParams(location.search).get('n'))
renderProfit(5)
track().catch(()=>{$('forward').textContent='独立留档或开奖资料尚未核实，暂停显示前瞻成绩。'})
render(Number.isInteger(initial)&&initial>=5&&initial<=50?initial:5)
})()
