'use strict'
;(()=>{
const blocks=SSQBudget, M=BudgetMath, $=id=>document.getElementById(id)
const fmt=x=>x.toLocaleString('zh-CN'), pct=(x,d=2)=>(100*x).toFixed(d)+'%'
const signed=x=>(x>0?'+':'')+fmt(x)
const money=x=>'<strong class="'+(x<0?'loss':x>0?'gain':'')+'">'+signed(x)+'</strong>'
const option=(v,t)=>'<option value="'+v+'">'+t+'</option>'
const labels={D:'分散覆盖',H:'动态配蓝',R:'轮换配蓝',P:'动态双蓝',Q:'轮换双蓝',W:'分段切换',F:'动态折中',G:'轮换折中'}
const special={J3:'整组预测',T6:'六档动态'}
const tiers=['一等','二等','三等','四等','五等','六等']
const title=id=>id+' · '+(special[id]||labels[id[0]])
const metrics={
  roi:['净收益率',r=>r.roi],net:['净收益',r=>r.net],profit:['盈利期占比',r=>r.profit/r.n],
  blueHit:['16 蓝中奖率',r=>r.blueHit],bluePaid:['16 蓝回本率',r=>r.bluePaid],
  blueProfit:['16 蓝盈利期占比',r=>r.blueProfit],blueROI:['16 蓝净收益率',r=>r.blueNet/r.cost],
  paid:['回本率',r=>r.paid/r.n],hit:['中奖率',r=>r.hit/r.n],five:['至少五红率',r=>r.five/r.n],
  ...Object.fromEntries(tiers.map((t,i)=>['tier'+i,[t+'奖率',r=>r.periods[i]/r.n]]))
}
const table=(head,rows,label)=>'<div class="scroll" tabindex="0" role="region" aria-label="'+label+'"><table><thead><tr>'+
 head.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(line=>'<tr>'+line.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>'
const toggle=(id,fn)=>$(id).querySelectorAll('button').forEach((button,i,all)=>{
  button.onclick=()=>{
    all.forEach(b=>b.setAttribute('aria-pressed',b===button))
    fn(i)
  }
})
let size=50, range=blocks, rows, pair, byTicket=false, perBlock=false, expanded=false
$('size').innerHTML=Array.from({length:46},(_,i)=>option(i+5,(i+5)+' 注')).join('')
$('range').innerHTML=option('all','全部 2,340 期')+option('recent','最后 360 期')+
 blocks.map((b,i)=>option(i,'第 '+(i+1)+' 段 · '+b.start+' – '+b.end)).join('')
$('group').innerHTML=option('same','同额对比')+option('all','全部 370 项')+
 Object.keys(labels).map(k=>option(k,k+' · '+labels[k]+' · 5 至 50 注')).join('')
$('measure').innerHTML=Object.entries(metrics).map(([k,[name]])=>option(k,name)).join('')
$('sort').innerHTML=Object.entries(metrics).map(([k,[name]])=>option(k,name+' ↓')).join('')

function chooseSize(n,target) {
  size=n
  $('size').value=n
  for (const b of $('quick').children) b.setAttribute('aria-pressed',+b.textContent===size)
  const ids=Object.keys(labels).map(k=>k+n)
  if (n===5) ids.push(...Object.keys(special))
  for (const side of ['left','right']) {
    const select=$(side), old=select.value
    const next=special[old]?old:old.slice(0,1)+n
    select.innerHTML=ids.map(id=>option(id,title(id))).join('')
    select.value=ids.includes(next)?next:(side==='left'?'D':'H')+n
  }
  if (target) $('right').value=target
  if ($('left').value===$('right').value) $('left').value=ids.find(id=>id!==$('right').value)
  render()
}

function comparison() {
  const [a,b]=pair, n=a.n
  $('scope').textContent=range[0].start+' – '+range.at(-1).end+' · '+fmt(n)+' 期 · 每期 '+size*2+' 元'
  const head=['指标',...pair.map(r=>r.id)]
  const line=(name,fn)=>[name,...pair.map(fn)]
  function bar(ratio,sub,i) {
    return '<span class="reading">'+pct(ratio,ratio>0&&ratio<0.0001?5:2)+' <small>'+fmt(sub)+'</small></span>'+
      '<span class="track"><i class="'+(i?'b':'a')+'" style="width:'+ratio*100+'%"></i></span>'
  }
  $('balance').innerHTML=table(head,[
    line('总票面',r=>fmt(r.cost)),line('常规奖金',r=>fmt(r.gross)),
    line('净收益',r=>money(r.net)),line('净收益率',r=>pct(r.roi)),
    ...[['中奖率','hit'],['回本率','paid'],['盈利期占比','profit']].map(([t,k])=>line(t,(r,i)=>bar(r[k]/n,fmt(r[k])+' 期',i)))
  ],'收支与中奖期数')
  const denom=byTicket?n*size:n, unit=byTicket?'注':'期'
  $('tiers').innerHTML=table([byTicket?'按注':'按期',...head.slice(1)],
    tiers.map((t,j)=>line(t+'奖',(r,i)=>{
      const count=(byTicket?r.prizes:r.periods)[j]
      return bar(count/denom,fmt(count)+' '+unit,i)
    })),'每档中奖数和占比')
  $('unitNote').textContent=byTicket?'分母为每个方案的 '+fmt(denom)+' 注，同一期多注分别计数。':
    '分母为 '+fmt(n)+' 期。同一期同一奖级只计一次，不同奖级可重叠。'
  const d=b.profit-a.profit, net=b.net-a.net
  const compare=(value,verb)=>value===0?'相同':(value>0?'多 ':'少 ')+fmt(Math.abs(value))+verb
  $('difference').innerHTML='<b>'+b.id+' 对比 '+a.id+'</b><span>中奖期'+compare(b.hit-a.hit,' 期')+
    '，盈利期'+compare(d,' 期')+'，净收益'+compare(net,' 元')+'。</span>'+
    '<span>两者'+(a.net<0&&b.net<0?'均亏损':a.net>0&&b.net>0?'均盈利':'收支见上表')+'。回本含持平。</span>'
  const x=M.chances(size,n)
  $('odds').innerHTML='<p>同注至少五红　'+pair.map(r=>r.id+' 有 '+r.five+' 期').join('，')+'。</p>'+
    table(['奖级','单期概率',fmt(n)+' 期至少一次'],[['一等奖','first'],['二等奖','second'],['任一','any']].map(
      ([t,k])=>[t,pct(x[k],7),pct(x[k+'Ever'],4)]),'独立均匀模型')
}

function sensitivity() {
  const [a,b]=pair
  const yuan=x=>x.toLocaleString('zh-CN',{maximumFractionDigits:2,minimumFractionDigits:2})
  $('bluePair').innerHTML=pair.map((r,i)=>'<div><h3 class="'+(i?'b':'a')+'">'+title(r.id)+'</h3>'+
    table(['指标','历史开奖','16 蓝平均'],[
      ['中奖率',pct(r.hit/r.n),pct(r.blueHit)],
      ['回本率',pct(r.paid/r.n),pct(r.bluePaid)],
      ['盈利期占比',pct(r.profit/r.n),pct(r.blueProfit)],
      ['净额 / 元',fmt(r.net),yuan(r.blueNet)]
    ],r.id+' 蓝球敏感性')+'</div>').join('')
  const gap=Math.abs(a.blueNet-b.blueNet)
  $('blueSummary').textContent=fmt(a.n)+' 期中，两组历史净额相差 '+fmt(Math.abs(a.net-b.net))+
    ' 元。16 蓝平均后'+(gap?'相差 '+yuan(gap)+' 元。':'净额相同。')+
    '同样的六红逐注配遍蓝球，每注都恰好中蓝一次。配蓝方式仍会影响单期盈亏分布。'
}

function uniform(wide) {
  const data=wide?BlueExact.fifty:BlueExact.five
  const cols=['any','paid','profit','deepLoss']
  const best=cols.map(k=>Math.max(...data.map(t=>t[k])))
  $('exactIntro').textContent=wide?
    '四组均用相同的 50 组六红。H50 和 D50 都覆盖 16 蓝，H50 盈利概率更高。P50 盈利概率最高，但仍有超过八成的可能亏掉至少一半票款。':
    '五注共有七种蓝球数量分配。3+2 指两种蓝球各配 3 注和 2 注。固定红球顺序后，五蓝分散中奖率最高，2+2+1 回本率最高，3+2 盈利概率最高。'
  $('risk').innerHTML=table([wide?'方案':'蓝球分配','中奖','回本','盈利','亏损至少一半'],
    data.map(r=>[r.label,...cols.map((k,i)=>{
      const v=pct(r[k]/M.outcomes)
      return i<3&&r[k]===best[i]?'<b>'+v+'</b>':v
    })]),'独立均匀开奖枚举')
}

function matrix() {
  const sizes=[5,10,16,25,50]
  const key=$('measure').value
  const [name,get]=metrics[key]
  const data=new Map(rows.map(r=>[r.id,get(r)]))
  const methods=Object.keys(labels)
  const maxima=sizes.map(n=>Math.max(...methods.map(k=>data.get(k+n))))
  $('widthNote').textContent=fmt(rows[0].n)+' 期 · '+name+(key==='net'?'（元）':'')+' · 每注 2 元'
  $('matrix').innerHTML=table(['方案',...sizes.map(n=>n+' 注')],
    methods.map(k=>[k+'<small>'+labels[k]+'</small>',...sizes.map((n,i)=>{
      const v=data.get(k+n), s=key==='net'?signed(v):pct(v)
      const best=v===maxima[i] && methods.some(k=>data.get(k+n)<v)
      return '<button data-pick="'+k+n+'" class="'+(best?'peak':'')+'" aria-label="'+title(k+n)+' '+name+' '+s+(best?' 本列最高':'')+'">'+s+'</button>'
    })]),'常用注数的'+name)
}

function ranking() {
  const group=$('group').value, key=$('sort').value
  const list=rows.filter(r=>group==='all'||(group==='same'?r.size===size:r.id[0]===group))
  const [name,get]=metrics[key]
  list.sort((a,b)=>get(b)-get(a)||a.size-b.size||a.id.localeCompare(b.id))
  const count=list.filter(r=>r.net>0).length, n=list[0].n
  $('rankNote').textContent=fmt(n)+' 期 · '+list.length+' 项中 '+count+' 项累计盈利。'+
    (group==='same'?'每期 '+size+' 注，票面 '+size*2+' 元。':'票面与奖金均为全段合计，单位为元。')
  const columns=['roi','net','hit','paid','profit']
  const keys=[key,...columns.filter(k=>k!==key)]
  const field=(r,k)=>k==='net'?money(r.net):pct(metrics[k][1](r))
  $('rankingTable').innerHTML=table(['方案',...keys.map(k=>metrics[k][0]),'票面','奖金','≥ 五红期'],
    list.slice(0,expanded?list.length:10).map(r=>[
      '<button data-pick="'+r.id+'" aria-label="对比 '+title(r.id)+'">'+r.id+'<small>'+r.size+' 注</small></button>',
      ...keys.map(k=>field(r,k)),fmt(r.cost),fmt(r.gross),r.five
    ]),'按'+name+'排序的历史结果')
  $('more').hidden=list.length<=10
  $('more').textContent=expanded?'收起列表':'展开全部 '+list.length+' 项'
}

function download() {
  const head=['开始期','结束期','样本期','方案','每期注数','票面','税前常规奖金','净收益','净收益率','中奖期','中奖率','回本期','回本率','盈利期','盈利期占比','同注至少五红期','福运奖注(另列)',
    '16蓝平均中奖率','16蓝平均回本率','16蓝平均盈利期占比','16蓝平均净额','16蓝平均净收益率',
    ...tiers.flatMap(t=>[t+'期',t+'期占比',t+'注',t+'注占比'])]
  const lines=rows.map(r=>[range[0].start,range.at(-1).end,r.n,r.id,r.size,r.cost,r.gross,r.net,pct(r.roi,5),
    r.hit,pct(r.hit/r.n,5),r.paid,pct(r.paid/r.n,5),r.profit,pct(r.profit/r.n,5),r.five,r.bonus,
    pct(r.blueHit,5),pct(r.bluePaid,5),pct(r.blueProfit,5),r.blueNet,pct(r.blueNet/r.cost,5),
    ...tiers.flatMap((_,j)=>[r.periods[j],pct(r.periods[j]/r.n,5),r.prizes[j],pct(r.prizes[j]/(r.size*r.n),5)])])
  const csv='\ufeff'+[head,...lines].map(line=>line.join(',')).join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  a.download='ssq-'+range[0].start+'-'+range.at(-1).end+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

function trend() {
  const series=pair.map(({id})=>{
    let total=0
    return blocks.map(b=>{
      const net=b.rows[id].gross-2*size*b.n
      total+=net
      return {net,total,y:perBlock?net:total}
    })
  })
  $('legend').innerHTML=series.map((s,i)=>'<span class="'+(i?'b':'a')+'">'+pair[i].id+
    '　'+s.filter(x=>x.net>0).length+' 段盈利</span>').join('')
  const values=series.flat().map(t=>t.y)
  const width=Math.max(240,$('chart').clientWidth), left=width<450?55:75, end=width-15
  const top=Math.max(0,...values), bottom=Math.min(0,...values)
  const x=i=>left+(end-left)*i/12
  const y=v=>16+(top-v)/(top-bottom||1)*164
  const text=(x,y,v,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+v+'</text>'
  const ticks=new Set([top,Math.round((top+bottom)/2),bottom])
  let svg=''
  for (const v of ticks) {
    svg+='<path class="guide" d="M'+left+' '+y(v)+' H'+end+'"/>'+text(left-7,y(v)+4,fmt(v),'end')
  }
  if (!ticks.has(0)) svg+='<path class="zero" d="M'+left+' '+y(0)+' H'+end+'"/>'
  for(let i=0;i<13;i++) if(width>440||i%2===0) svg+=text(x(i),206,i+1)
  series.forEach((s,j)=>{
    const coords=s.map((t,i)=>x(i)+','+y(t.y)).join(' ')
    svg+='<g class="'+(j?'b':'a')+'"><polyline points="'+coords+'"/>'
    svg+=s.map((t,i)=>'<circle cx="'+x(i)+'" cy="'+y(t.y)+'" r="3"><title>第 '+(i+1)+' 段 · '+pair[j].id+' '+signed(t.y)+' 元</title></circle>').join('')+'</g>'
  })
  $('chart').innerHTML='<svg role="img" aria-label="13 段'+(perBlock?'每段':'累计')+'净收益，单位元，详见下表" viewBox="0 0 '+width+' 216">'+svg+'</svg>'
  $('chartNote').textContent='横轴为第 1 至 13 段，每段 180 期。纵轴为'+(perBlock?'各段':'截至该段的累计')+'净收益（元）。走势始终展示完整回放。'
  $('blockTable').innerHTML=table(['段','期号','W 选用',...pair.flatMap(r=>[r.id+' 当段',r.id+' 累计'])],
    blocks.map((b,i)=>[i+1,b.start+' – '+b.end,b.picks[size]+size,
      ...series.flatMap(s=>[money(s[i].net),money(s[i].total)])]),'分段净额')
}

function expected() {
  const inputs=[$('first'),$('second')]
  if (inputs.some(el=>!el.value||!el.validity.valid)) {
    $('ev').textContent='请检查输入'
    $('breakeven').textContent='请填入 0 至 10 亿之间的整数金额。'
    return
  }
  const [a,b]=inputs.map(el=>el.valueAsNumber), value=M.expected(a,b)
  $('ev').textContent=value.toFixed(4)+' 元'
  $('ev').className=value<0?'loss':value>0?'gain':''
  $('breakeven').textContent='每注期望回本需要一等奖均值加上 15 倍二等奖均值达到 '+fmt(M.threshold)+
    ' 元。按当前假设，两项合计 '+fmt(a+15*b)+' 元，每期 '+size+' 注的期望净额为 '+(value*size).toFixed(2)+' 元。'
}

function render() {
  pair=['left','right'].map(side=>rows.find(r=>r.id===$(side).value))
  comparison()
  sensitivity()
  matrix()
  ranking()
  trend()
  expected()
}

$('range').onchange=()=>{
  const k=$('range').value
  range=k==='all'?blocks:k==='recent'?blocks.slice(-2):[blocks[+k]]
  rows=M.combine(range)
  render()
}
$('size').onchange=()=>chooseSize(+$('size').value)
for (const button of $('quick').children) button.onclick=()=>chooseSize(+button.textContent)
for (const [a,b] of [['right','left'],['left','right']]) {
  $(a).onchange=()=>{
    if ($(a).value===$(b).value) $(b).value=pair[a==='left'?0:1].id
    render()
  }
}
toggle('exactSize',uniform)
uniform(false)
toggle('unit',i=>{byTicket=!!i;comparison()})
toggle('mode',i=>{perBlock=!!i;trend()})
$('sort').onchange=$('group').onchange=()=>{expanded=false;ranking()}
$('more').onclick=()=>{expanded=!expanded;ranking();if(!expanded)$('ranking').scrollIntoView()}
$('measure').onchange=matrix
$('rankingTable').onclick=$('matrix').onclick=e=>{
  const id=e.target.closest('[data-pick]')?.dataset.pick
  if (!id) return
  chooseSize(rows.find(r=>r.id===id).size,id)
  $('compare').scrollIntoView()
  $('right').focus({preventScroll:true})
}
$('download').onclick=download
$('first').oninput=$('second').oninput=expected
window.addEventListener('resize',trend)
rows=M.combine(range)
const query=new URLSearchParams(location.search)
const a=rows.find(r=>r.id===query.get('a')), b=rows.find(r=>r.id===query.get('b'))
if (a && b && a.id!==b.id && a.size===b.size) {
  chooseSize(a.size)
  $('left').value=a.id
  $('right').value=b.id
  render()
} else chooseSize(50)
})()
