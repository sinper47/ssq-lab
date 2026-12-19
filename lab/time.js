'use strict'
;(()=>{
const D=SSQTime, $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('zh-CN'),pct=(n,d,places=2)=>(n*100/d).toFixed(places)+'%'
const signed=x=>(x>0?'+':'')+x
const sizes=[5,10,16,25,50], names=['V9.4','D10','D16','D25','D50']
const blockName=i=>'第 '+(i+1)+' 段'
const option=(value,t)=>'<option value="'+value+'">'+t+'</option>'
function table(head,rows,active=-1){
  return '<div class="scroll" tabindex="0" role="region" aria-label="'+head.slice(0,3).join('、')+'"><table><thead><tr>'+
    head.map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map((r,i)=>'<tr'+(i===active?' class="chosen"':'')+'>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
const metrics=a=>a.map(([k,v,s,c])=>'<div class="metric"><span>'+k+'</span><b class="'+(c||'')+'">'+v+'</b><small>'+s+'</small></div>').join('')
const headers=['组合','中奖期','命中率','回本期','回本率','盈利期','奖金 / 元','票面 / 元','差额 / 元']
const row=(t,n,x)=>[t,fmt(x.hit),pct(x.hit,n),x.paid,pct(x.paid,n),x.profit,fmt(x.gross),fmt(x.cost),fmt(x.net)]
const summary=(keys,group)=>table(headers,keys.map(k=>row(k,group.n,group.data[k])))
const ranges=[D.all,D.recent,...D.blocks]
let index=4,range=0,mode='rates'
$('periods').innerHTML=option(0,'全部 2,340 期')+option(1,'最近 360 期')+
 D.blocks.map((b,i)=>option(i+2,blockName(i)+' · '+b.start+' – '+b.end)).join('')
$('blocks').innerHTML=D.blocks.map((b,i)=>{
  const d=b.data.T6.hit-b.data['V9.4'].hit
  return '<button data-block="'+i+'" title="'+b.start+' – '+b.end+'" aria-label="'+blockName(i)+' 相差 '+d+' 期" class="'+(d>0?'up':d<0?'down':'')+'"><small>'+String(i+1).padStart(2,'0')+'</small>'+signed(d)+'</button>'
}).join('')
$('sizes').innerHTML=sizes.map((n,i)=>'<button data-size="'+i+'">'+n+' 注</button>').join('')
function render(){
  const g=ranges[range],a=g.data[names[index]],n=g.n
  $('periods').value=range
  document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===index))
  document.querySelectorAll('[data-block]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.block+2===range))
  $('metrics').innerHTML=metrics([
    ['中奖期占比',pct(a.hit,n),fmt(a.hit)+' / '+fmt(n)+' 期'],
    ['回本期占比',pct(a.paid,n),'其中 '+a.profit+' 期有盈余'],
    ['常规奖金 · 元',fmt(a.gross),'票面 '+fmt(a.cost)+' 元'],
    ['奖金减票面 · 元',fmt(a.net),'奖金占票面 '+pct(a.gross,a.cost),a.net<0?'minus':'']
  ])
  $('span').textContent=g.start+' 至 '+g.end+' 期　·　每期 '+sizes[index]+' 注，票面 '+sizes[index]*2+' 元'
  $('width').innerHTML=table(headers,names.map((key,i)=>row(sizes[i]+' 注',n,g.data[key])),index)
  $('prizes').innerHTML=table(['组合','一等','二等','三等','四等','五等','六等','≥ 四等期','≥ 五红期'],names.map((k,i)=>{
    const v=g.data[k];return [sizes[i]+' 注',...v.prizes.map(fmt),v.top4,v.five]
  }),index)
  $('controls').innerHTML=summary(['D50','C50','U50','T50'],g)
  $('selected').textContent=g.start+' – '+g.end+' · '+fmt(n)+' 期'
  $('arms').innerHTML=table(['五注方案','中奖期','命中率','至少五红期','一等奖注','二等奖注','三等奖注','回本期','常规奖金 / 元'],
    ['V9.4','T6','T2','T0','J3','R1','H6','L7','V9.5','B1','S1','C1','P1'].map(k=>{
      const t=g.data[k];return [k,t.hit,pct(t.hit,n),t.five,...t.prizes.slice(0,3),t.paid,fmt(t.gross)]
    }),1)
  const N=17721088,v=D.exact[index]
  $('oddsBoard').innerHTML='<p><strong>'+v.size+' 注</strong> · 一等奖约为 1 / '+fmt(Math.round(N/v.first))+
    '，一、二等奖合计约为 1 / '+fmt(Math.round(N/(v.first+v.second)))+'。</p>'
  $('exact').innerHTML=table(['组合','至少中奖','回本','四等及以上','三等及以上','一等奖','二等奖'],
    D.exact.map(t=>[t.size+' 注',pct(t.any,N),pct(t.paid,N),pct(t.top4,N,4),pct(t.top3,N,5),pct(t.first,N,7),pct(t.second,N,7)]),index)
}
function showMarket(){
  document.querySelectorAll('[data-unit]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.unit===mode))
  $('market').innerHTML=table(['年份','期数','一等','二等','三等','四等','五等','六等'],D.market.groups.map(g=>[
    g.start.slice(0,4)+'–'+g.end.slice(0,4),g.n,...g[mode].map((v,j)=>mode==='counts'?fmt(v):v.toFixed(j<2?4:2))]))
}
$('periods').onchange=e=>{range=+e.target.value;render()}
document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{index=+b.dataset.size;render()})
document.querySelectorAll('[data-block]').forEach(b=>b.onclick=()=>{range=+b.dataset.block+2;render()})
$('reset').onclick=()=>{range=0;render()}
document.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{mode=b.dataset.unit;showMarket()})
$('pairs').innerHTML=table(['对照','T6 独中期','对照独中期','净增期','分段胜 / 平 / 负','双侧 p'],
 D.contrasts.map(t=>[t.name,t.more,t.less,signed(t.delta),[t.wins,13-t.wins-t.losses,t.losses].join(' / '),t.p.toFixed(4)]))
$('errors').innerHTML=table(['奖级','扩展均值误差','近 90 期误差','误差改善'],D.market.errors.map((v,i)=>[SSQ.prizes[i+1],v.base,v.short,pct(v.gain,1)]))
$('scans').innerHTML=table(['类别','最大差异区间','后半段首期','单侧窗口','置换 p','校正 p'],D.scan.map((s,i)=>[i?'蓝球':'红球',s.from+' – '+s.to,s.split,s.w+' 期',s.p,s.adjusted]))
$('forecast').innerHTML=table(['窗口','六红 / 比特','蓝球 / 比特','合计 / 比特','近 360 期合计'],D.forecasts.map(f=>[f.w+' 期',...[f.red,f.blue,f.total,f.tail].map(x=>x.toFixed(2))]))
$('extra').innerHTML=table(['方案','福运奖注数','额外奖金 / 元','新增中奖期'],['V9.4','T6','J3','R1','D16','D50'].map(k=>{const a=D.bonus.data[k];return [k,a.bonus,a.bonus*5,a.added]}))
render();showMarket()

async function proof(){
  const [archive,raw]=await Promise.all(['width-lock.json','../cloud.json'].map(async path=>{
    const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(20000)})
    if(!r.ok)throw Error()
    return r.text()
  }))
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(archive))
  const hash=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
  if(hash!=='6bd1f838acfeb9eebcf516e4d0bb54f71c31de80b7932597ea2c745aed1b0c63')throw Error()
  const lock=JSON.parse(archive),db=JSON.parse(raw),code=lock.target
  const main=db.release13.locks.find(x=>x.target===code)
  if(!main||main.hash!==lock.parent||main.groups[0]!==lock.groups.slice(0,5).join('')||code!==D.target)throw Error()
  const draw=db.draws.find(d=>d.code===code),price=db.frozen.prices[code]
  if(draw&&!SSQ.valid(draw))throw Error()
  const q=[]
  for(let i=0;i<50;i+=5)q.push(...SSQ.unpack(lock.groups.slice(i,i+5).join('')))
  const gross=n=>SSQ.award({tickets:q.slice(0,n)},draw,price)
  const amount=x=>x==null?'待核实':fmt(x)+' 元'
  $('state').textContent='已核对实验摘要和正式五注 · 2026 年 12 月 19 日 11:07（北京时间）封存。'+
   (draw?'已开奖，以下单独结算。':'目前没有该期开奖数据，暂未计分。')
  const settlement=draw?table(['留档','中奖注数','最高奖级','票面','奖金','差额'],sizes.map(n=>{
    const a=gross(n);return [n+' 注',a.total,SSQ.prizes[a.top]||'未中',amount(a.stake),amount(a.amount),amount(a.net)]
  })):''
  $('frozen').innerHTML=settlement+'<details><summary>查看独立模拟记录和校验摘要</summary><ol>'+
    q.map(t=>'<li>'+t.red.map(SSQ.pad).join(' ')+' <b>'+SSQ.pad(t.blue)+'</b>'+
     (draw?'<em>'+SSQ.score(t,draw).prize+' · '+amount(SSQ.unit(SSQ.score(t,draw).level,price))+'</em>':'')+'</li>').join('')+
    '</ol><code>SHA-256 '+hash+'</code></details>'
}
proof().catch(()=>{$('state').textContent='暂时无法核对开奖前留档。请联网后刷新。本页历史回放仍可查阅。'})
})()
