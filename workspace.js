'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const {pad,score,plain}=SSQ
const models=SSQ.models.concat(SSQ.extras,'R1','J3')
const paths={
 home:'M3 4h7v7H3z M14 4h7v5h-7z M3 15h7v5H3z M14 13h7v7h-7z',
 history:'M4 6a10 10 0 1 1-1 10 M3 3v5h5 M12 7v6l4 2',
 check:'M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9 M7 12l4 4L21 4',
 research:'M8 3h8M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
 sync:'M21 11a9 9 0 0 0-15-6L3 8m0-5v5h5 M3 13a9 9 0 0 0 15 6l3-3m0 5v-5h-5',
 moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 copy:'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1',
 tick:'m4 12 5 5L20 6', lock:'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 10V7a5 5 0 1 1 10 0v3 M12 14v3',
 next:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6', arrow:'M4 12h16m-6-6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
 calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4m8-4v4',
 trophy:'M7 3h10v6c0 8-10 8-10 0V3ZM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 3v4m-4 2h8',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',open:'M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9',
 shield:'M12 3 4 6v5q0 7 8 11 8-4 8-11V6L12 3ZM8 12l3 3 5-6',
 chart:'M3 4v16h18M7 14l4-5 4 3 6-7'
}
const icon=(name,size=18)=>'<svg width="'+size+'" height="'+size+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
const nav=[['pick','工作台','home'],['history','开奖记录','history'],['check','号码核验','check'],['research','研究中心','research']]
const tabs=[['research','正式跟踪'],['performance','绩优策略'],['fusion','融合与风险'],['steady','稳定性'],['review94','V9.4 复盘'],['compare','历史对比'],['archive','工具与档案']]
const escapeHTML=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const comma=n=>n.toLocaleString('zh-CN'),pct=(a,n)=>n?(a*100/n).toFixed(2)+'%':'—'
const btn=(action,text,cls='link',attr='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" '+attr+'>'+text+'</button>'
const link=(url,text,cls='link')=>'<a href="'+url+'" class="'+cls+'">'+text+'</a>'
const tool=(action,name,label)=>btn(action,icon(name),'icon-btn','aria-label="'+label+'" title="'+label+'"')
const badge=(s,cls='')=>'<span class="tag '+cls+'">'+s+'</span>'
const shortDate=d=>+d.slice(5,7)+' 月 '+Number(d.slice(8))+' 日'
const day=d=>'周'+'日一二三四五六'[new Date(d).getUTCDay()]
const bj=t=>new Date(+new Date(t)+28800000).toISOString().slice(0,16).replace('T',' ')
const isOld=t=>Date.now()-Date.parse(t)>86400000
const textTime=t=>bj(t).slice(5)
const sum=d=>d.red.reduce((a,b)=>a+b,0),span=d=>Math.max(...d.red)-Math.min(...d.red)
const parity=d=>{const k=d.red.filter(x=>x%2).length;return k+'∶'+(6-k)}
const odds=d=>[sum(d),span(d),parity(d)]
const meta=(code,date)=>'第 '+code+' 期　'+shortDate(date)+' '+day(date)
let route='pick',db=null,state=null,cloudRows=[],recent=[],earlier=[],rows=[],busy=false,err='',saved=false
let compareLast=false,stabilityWindow='all'
let see='sum',days=10,period='all',page=0,query='',year='',historyErr=false,readyPast=false,checkedOnly=false
let awards=new WeakMap(),archivePrices=new Map(),priceStatus='loading'
const price=d=>archivePrices.get(d.code)||db?.frozen?.prices?.[d.code]
const money=n=>n===null?'待核实':comma(n)+' 元'
const payout=a=>a.pending?(a.known?'已知 '+money(a.known)+' · ':'')+a.pending+' 注待核实':money(a.amount)
const unitPrice=(i,d)=>SSQ.unit(i,price(d))
const earnings=(tickets,d)=>SSQ.award({tickets},d,price(d))
const rules='按每注 2 元、单倍、税前常规奖估算，不含福运奖和临时派奖。'
function bill(a,title='奖金合计'){
 return '<div class="bill'+(a.pending||a.known>=10000?' bill-long':'')+'"><span>'+title+'<strong>'+payout(a)+'</strong></span><span>票面金额<b>'+money(a.stake)+'</b></span><span>奖金减票款<b>'+(a.net>0?'+':'')+money(a.net)+'</b></span></div>'
}
function amounts(list){
 if(!list.length)return ''
 const total=part=>SSQ.balance(part.map(awardFor))
 const current=list.filter(d=>!portfolio(d).legacy),old=list.filter(d=>portfolio(d).legacy)
 return '<div class="funds">'+(current.length?bill(total(current),(simulation()?'模拟':'正式')+'奖金 · '+comma(current.length)+' 期'):'')+
  (old.length?'<small>旧版单列 · '+comma(old.length)+' 期 · 奖金 '+payout(total(old))+' · 票面 '+money(total(old).stake)+'</small>':'')+
  '<small>按筛选结果汇总每期全部五注。'+rules+'</small></div>'
}
function prizeList(d){
 const table=SSQ.prizes.slice(1).map((v,i)=>'<li><span>'+v+'</span><b>'+money(unitPrice(i+1,d))+'</b></li>').join('')
 return '<details class="prices"><summary>各奖级单注奖金</summary><ul>'+table+'</ul><p class="hint">一、二等奖按当期单注奖金核对。当期无人中出、缺少可靠金额或尚未同步时标为待核实。'+rules+'</p></details>'
}
async function loadPrices(){
 try{
  const r=await fetch('lab/prices.json',{signal:AbortSignal.timeout(30000)})
  if(!r.ok)throw Error()
  archivePrices=await SSQ.prices(await r.text())
  awards=new WeakMap();priceStatus='ready'
 }catch{priceStatus='failed'}
 if(route==='check')render()
 const code=$('dialog').dataset.issue
 if(code&&$('dialog').open){
  const expanded=$('dialog').querySelector('.prices')?.open
  detail(code)
  if(expanded&&$('dialog').querySelector('.prices'))$('dialog').querySelector('.prices').open=true
 }
}
let source='live',awardFilter='all',replay=null,replayLoading=false,replayFailed=false
let picked={red:[],blue:null},checkIssue='',batch='',verified=[],inputError='',timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;timer=setTimeout(()=>$('toast').textContent='',2300)}
function modal(title,content){
 delete $('dialog').dataset.issue
 $('dialog').innerHTML='<div class="spread"><h2 id="modal-title">'+title+'</h2>'+tool('close','close','关闭')+'</div>'+content
 if(!$('dialog').open)$('dialog').showModal()
 $('dialog').scrollTop=0
}
function theme(){
 const dark=document.documentElement.dataset.theme==='dark',title=dark?'切换为浅色':'切换为深色'
 $('theme').innerHTML=icon(dark?'sun':'moon',19)
 $('theme').title=title;$('theme').setAttribute('aria-label',title)
}
function balls(q,cls='',draw,prior){
 return '<div class="balls '+cls+'">'+q.red.concat(q.blue).map((n,i)=>{
  const blue=i===6,dim=draw&&!(blue?draw.blue===n:draw.red.includes(n))
  const changed=prior&&!(blue?prior.blues.has(n):prior.red.includes(n))
  return (blue?'<span class="plus">+</span>':'')+'<span class="ball '+(blue?'blue':'')+(dim?' dim':'')+(changed?' changed':'')+'"'+(changed?' title="与上期相比新增"':'')+'>'+pad(n)+'</span>'
 }).join('')+'</div>'
}
const empty=msg=>'<div class="empty">'+msg+'</div>'
let performanceTrack=null,demandTrack=null,choice='low',perfModel='low',perfBudget=5
const currentD=()=>performanceTrack?.pending
const currentLow=()=>demandTrack?.pending
function selectedStrategy(){
 if(choice==='live')return 'live'
 if(choice==='low'&&currentLow())return 'low'
 if(currentD())return 'd'
 return 'live'
}
const activeResearch=()=>({d:currentD(),low:currentLow()})[selectedStrategy()]
const firstPick=()=>activeResearch()?.tickets[5]??state?.current?.tickets
const switcher=(key,values,selected,label)=>'<div class="seg" role="group" aria-label="'+label+'">'+
 values.map(([v,t])=>btn(key+'-'+v,t,'','aria-pressed="'+(v===selected)+'"')).join('')+'</div>'
function modeBar(){
 if(!currentD()&&!currentLow())return ''
 const modes=[]
 if(currentLow())modes.push(['low','低需求 J2'])
 if(currentD())modes.push(['d','等权 D'])
 modes.push(['live','正式 '+state.r.active])
 return '<div class="strategy-mode spread">'+switcher('portfolio',modes,selectedStrategy(),'五注方案')+
 link('#performance','策略对比'+icon('next',14))+'</div>'
}
const cash2=x=>(x<0?'−':x>0?'+':'')+Math.abs(x).toFixed(2)+' 元'
const expectedNet=(d,n)=>n*(d.record.windows[0]+d.record.windows[1])/2
function lowFile(n){
 const d=currentLow()
 if(!d||![5,50].includes(n))return
 save('SSQ-J2-low-'+d.target+'-'+n+'.json',JSON.stringify({
  strategy:d.record.version,mode:'独立分奖研究',target:d.target,source:d.source,time:d.time,expected:d.expected,
  count:n,tickets:d.tickets[n],stake:0,nominalCost:n*2,estimatedNet:expectedNet(d,n),
  parent:d.record.parent,recordHash:d.record.hash
 },null,2),'application/json')
}
function lowReceipt(){
 const d=currentLow()
 if(!d)return
 modal('第 '+d.target+' 期 · 低需求 J2','<dl>'+[
  ['使用数据','截至 '+d.source+' 期'],['研究留档',bj(d.time)+'（北京）'],['预计开奖',d.expected+' '+day(d.expected)],
  ['五注票面','10 元 · 仅模拟'],['净额估值',cash2(expectedNet(d,5))],['核验','已核对研究摘要和对应正式留档']
 ].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+
 '<p class="hint">从预计较少人购买的组合中抽取。估值取之前两段各 180 期的均值，不能提高公平开奖下的头奖概率。正式 '+state.r.active+' 单独核奖。</p>'+
 '<div class="end wrap">'+link('#performance','比较五注和 50 注')+btn('lowfile-5',icon('save',16)+'下载研究五注','primary')+'</div>')
}
function performancePage(){
 const mode=typeof DemandData==='undefined'?'d':perfModel
 return '<div class="strategy-nav">'+switcher('perfmodel',[['low','低需求 J2'],['d','等权 D']],mode,'研究策略')+
 link('#pick','返回工作台'+icon('next',15))+'</div>'+(mode==='low'?lowPage():dPage())
}
function lowPage(){
 const n=perfBudget,data=DemandData,track=demandTrack,d=track?.pending
 const base='https://github.com/sinper47/ssq-lab/blob/main/lab/'
 const controls=switcher('perfsize',[[5,'五注'],[50,'50 注']],n,'模拟注数')
 const metric=(name,value)=>'<div><span>'+name+'</span><strong>'+value+'</strong></div>'
 const tickets=d?'<div class="perf-metrics">'+metric('模拟票面',n*2+' 元')+metric('净额估值',cash2(expectedNet(d,n)))+
  metric('两段均回本',d.record.windows.every(x=>x>=0)?'是':'否')+'</div>'+
  '<div class="spread wrap"><h3>第 '+d.target+' 期 · '+n+' 注</h3>'+badge(icon('lock',13)+'已核验','green')+'</div>'+
  '<p>数据截至 '+d.source+' 期 · '+bj(d.time)+' 留档</p>'+
  '<ol class="perf-list'+(n===50?' long':'')+'">'+d.tickets[n].map((t,i)=>'<li><span>'+pad(i+1)+'</span>'+balls(t,'mini')+'</li>').join('')+'</ol>'+
  '<div class="spread wrap perf-actions"><span>模拟研究，单独核奖</span>'+btn('lowfile-'+n,icon('save',15)+'下载 '+n+' 注','secondary')+'</div>'+
  '<details class="low-method"><summary>净额和回本门槛怎么算</summary><p>此前两段各 180 期，每注模拟税后净额分别为 '+d.record.windows.map(cash2).join('、')+'。按均值乘注数，已扣票款，未计临时派奖。估值适用于抽样方法，不能预测单张票的奖金。</p>'+
  (n===50?'<p>若全部合格，假设每注六等奖额外 5 元，整组净额估值为 '+cash2(expectedNet(d,n)+n*data.extra)+'。仅靠六等加奖，两段均转正需每注六等奖至少另加 '+d.record.needSix+' 元。仅作测算，活动和单票资格以公告为准。</p>':
   '<p>五注合计 10 元，未达到 2026 年临时派奖活动的单票 20 元门槛。</p>')+'</details>':
  empty(busy?'正在核验低需求组…':track?'没有可用的下期留档，未锁定期次不补录。':'低需求留档未通过核验，暂停展示号码。')
 const a=track?.settled??[]
 const follow=track?'<div class="perf-follow"><div class="spread wrap"><h3>低需求组 · 已结算 '+a.length+' / 180 期</h3><span>漏期 '+track.missing.length+' · 奖金待核 '+track.unpriced.length+'</span></div>'+
  (a.length?bill(SSQ.balance(a.map(t=>t.results[n])),'累计常规奖金')+
   '<details><summary>逐期核奖</summary>'+a.slice().reverse().map(t=>'<details><summary>第 '+t.target+' 期 · '+(t.results[n].labels.join('、')||'未中')+' · '+money(t.results[n].amount)+'</summary>'+results(t.tickets[n],t.draw)+'</details>').join('')+'</details>':
   '<p>等待首次开奖。只计开奖前留档的常规奖，历史回放单列。</p>')+
  (track.unpriced.length?'<p>待核奖金期号 '+track.unpriced.join('、')+'</p>':'')+'</div>':''
 const names={low:'低需求 J2',D:'等权 D',uniform:'均匀'}
 const table=(headers,fields)=>'<div class="scroll"><table>'+headRow(['方案',...headers])+'<tbody>'+
  Object.keys(names).map(key=>'<tr'+(key==='low'?' class="current"':'')+'><td>'+names[key]+'</td>'+
   fields(data.comparison[n][key]).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 return '<section class="panel perf low-panel"><div class="spread wrap"><div class="flex"><h2>低需求分奖</h2>'+badge('纸面研究')+'</div>'+controls+'</div>'+
  '<p>每 16 种六红中，从预计购买注数较少的四种里随机取一组。目标是减少同奖分摊。相同注数下，互异六红覆盖的一、二等奖组合数不变。</p>'+
  tickets+follow+'</section>'+
  '<section class="panel perf"><div class="spread wrap"><h2>二等奖返还增量</h2><span>低需求组与均匀选号相比</span></div>'+
  '<p>按前期销量分组，下图为每注二等返还估值的差额。全段平均多 '+(data.effect*100).toFixed(2)+' 分，计入全部奖级和票款后每注仍估亏 '+Math.abs(data.net).toFixed(2)+' 元。</p>'+
  '<div class="low-bars">'+data.markets.map((m,i)=>'<div><span>'+['低销量','中销量','高销量'][i]+' <small>'+comma(m.n)+' 期</small></span><i><b style="width:'+100*m.effect/Math.max(...data.markets.map(t=>t.effect))+'%"></b></i><strong>+'+(m.effect*100).toFixed(2)+' 分</strong></div>').join('')+'</div>'+
  '<p>三档销量均有 13 / 13 段改善。每段 180 期，同一批历史反复使用，尚待独立验证。</p>'+
  '<div class="shortcuts">'+link(base+'second.md','分奖与派奖门槛','secondary')+link(base+'heat.md','奖池与择期','secondary')+link('lab/second-bonus.csv','逐期门槛 CSV','secondary')+'</div></section>'+
  '<section class="panel perf"><div class="spread wrap"><h2>同预算回放 · 2,340 期</h2><span>2011070 至 2026144</span></div>'+
  '<p>每期 '+n+' 注，累计票面 '+money(data.comparison[n].low.cost)+'。以下按模拟票逐注核奖，金额单位为元。</p>'+
  table(['回本率','税前净额','固定奖净额'],v=>[pct(v.paid,2340),comma(v.net),comma(v.fixedNet)])+
  '<div class="perf-caution">'+(n===5?'五注固定奖净额以等权 D 较高。低需求 J2 的分奖优势是平均估值，本次逐票回放亏损更多。':'低需求 J2 的固定奖净额比等权 D 多 '+comma(data.comparison[n].low.fixedNet-data.comparison[n].D.fixedNet)+' 元，仍未回本。等权 D 的全奖盈利来自两次历史模拟二等奖。')+'</div>'+
  table(['中奖','回本','盈利','至少五红','一等','二等'],v=>[v.hit,v.paid,v.profit,v.five,v.first,v.second])+
  '<p>回本含持平。第二张表按常规奖统计期数，至少五红须命中同一注。税前净额含福运，固定奖净额剔除一、二等奖。</p>'+
  '<details><summary>查看各组奖金构成</summary>'+table(['常规奖金','福运','合计'],v=>[comma(v.regular),comma(v.fu),comma(v.regular+v.fu)])+'</details>'+
  '<div class="shortcuts">'+link(base+'pairs.md','回放口径','secondary')+link('lab/pairs-tickets.csv','逐注奖级 CSV','secondary')+link(base+'top.md','高奖复盘','secondary')+'</div></section>'
}
function dReceipt(){
 const d=currentD()
 if(!d)return
 modal('第 '+d.target+' 期 · 绩优研究 D','<dl>'+[
  ['策略','五组等权 · 五注 2 + 2 + 1'],['依据','本轮四组五注中固定奖净额第一'],['使用数据','截至 '+d.source+' 期'],
  ['研究留档',bj(d.time)+'（北京）'],['预计开奖',d.expected+' '+day(d.expected)],['核验','已逐注复算，与原档一致']
 ].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+
 '<p class="hint">仅作纸面比较。固定奖仍未回本，正式 '+state.r.active+' 的号码与成绩独立保留。</p>'+
 '<div class="end wrap">'+link('#performance','查看完整对比')+btn('dfile-5',icon('save',16)+'下载研究五注','primary')+'</div>')
}
function dFile(n){
 const d=currentD()
 if(d&&[5,50].includes(n))save('SSQ-D-'+d.target+'-'+n+'.json',JSON.stringify({
  strategy:'D',mode:'独立纸面研究',target:d.target,source:d.source,time:d.time,expected:d.expected,
  count:n,tickets:d.tickets[n],parent:d.record.parent
 },null,2),'application/json')
}
function dPage(){
 if(typeof PerformanceData==='undefined')return empty('研究资料未载入，请刷新页面。')
 const n=perfBudget,ref=n===5?'V9.4':'D50',v=PerformanceData.arms[n],{prob,shuffle}=v
 const names={reference:ref,D:'D 等权',U:'U 去重',S:'S 分奖'}
 const selected=v.rows.find(x=>x.id==='D'),num=x=>(x>0?'+':'')+comma(x)
 const board=performanceTrack,live=board?.pending
 const title=n===5?'五注 · 两对一单蓝':'50 注 · 分散两红'
 const table=(cols,rows)=>'<div class="scroll"><table>'+headRow(cols)+'<tbody>'+rows.map(([id,...cells])=>
  '<tr'+(id==='D'?' class="current"':'')+'><td>'+id.replace(/^D$/,names.D)+'</td>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const metrics=items=>'<div class="perf-metrics">'+items.map(([k,x])=>'<div><span>'+k+'</span><strong>'+x+'</strong></div>').join('')+'</div>'
 const rowName=t=>t.id==='D'?'D':names[t.id]
 const selector=switcher('perfsize',[[5,'五注'],[50,'50 注']],n,'模拟注数')
 let forecast=empty(busy?'正在核验研究留档…':'研究留档未通过核验，暂停展示号码。')
 if(board){
  forecast=live?'<div class="spread wrap"><h3>第 '+live.target+' 期 · '+title+'</h3>'+badge(icon('lock',13)+'已核验','green')+'</div>'+
   '<p>截至 '+live.source+' 期，'+bj(live.time)+' 研究留档 · 模拟票面 '+n*2+' 元</p>'+
   '<ol class="perf-list'+(n===50?' long':'')+'">'+live.tickets[n].map((t,i)=>'<li><span>'+pad(i+1)+'</span>'+balls(t,'mini')+'</li>').join('')+'</ol>'+
   '<div class="spread wrap perf-actions"><span>独立观察，不计入正式成绩</span>'+btn('dfile-'+n,icon('save',15)+'下载 '+n+' 注','secondary')+'</div>':
   '<p>当前没有待开奖的 D 留档。未封存的期次不补录。</p>'
  const a=board.settled,amount=SSQ.balance(a.map(x=>x.results[n]))
  forecast+='<div class="perf-follow"><div class="spread wrap"><h3>事前跟踪 · 已结算 '+a.length+' / 180 期</h3>'+
   '<span>漏期 '+board.missing.length+' · 奖金待核 '+board.unpriced.length+'</span></div>'+
   (a.length?bill(amount,'累计常规奖金')+'<details><summary>逐期核奖</summary>'+a.slice().reverse().map(x=>
    '<details><summary>第 '+x.target+' 期 · '+(x.results[n].labels.join('、')||'未中')+' · '+money(x.results[n].amount)+'</summary>'+results(x.tickets[n],x.draw)+'</details>').join('')+'</details>':
    '<p>尚无已结算样本。下方历史回放单独统计。</p>')+
   (board.unpriced.length?'<p>奖金待核期号 '+board.unpriced.join('、')+'</p>':'')+'</div>'
 }
 const base='https://github.com/sinper47/ssq-lab/blob/main/lab/'
 return '<section class="panel perf"><div class="spread wrap"><div class="flex"><h2>绩优策略 D</h2>'+badge('纸面研究')+'</div>'+selector+'</div>'+
  '<p>五组模型等权排序。同预算下按剔除一、二等奖后的净额排名，D 在 V16.11 四组中居首，仍有亏损。</p>'+
  metrics([['单期理论回本率',pct(prob.paid,17721088)],['单期理论盈利率',pct(prob.profit,17721088)],['单期四等及以上',pct(prob.top4,17721088)]])+
  '<p>按常规奖计算，17,721,088 种等可能的开奖结果中，本组覆盖一等奖 '+prob.first+' 种、二等奖 '+prob.second+' 种。相同注数下，调整排序不能增加互异六红组合的覆盖数。</p>'+
  forecast+'</section>'+
  '<section class="panel perf"><div class="spread wrap"><h2>同预算回放 · 2,340 期</h2><span>2011070 至 2026144</span></div>'+
  '<p>每期 '+n+' 注，累计票面 '+money(selected.cost)+'。固定奖净额含三至六等奖和福运奖，扣除全部票款。金额单位为元。</p>'+
  table(['方案','固定奖净额','全奖净额','模拟税后','盈利段数'],v.rows.map(t=>[rowName(t),num(t.fixedNet),num(t.net),num(t.after),t.won+' / 13']))+
  '<div class="perf-caution">'+(n===50?'D 的历史盈利来自两次二等奖。扣除这两笔奖金后净额为 '+num(selected.fixedNet)+' 元。V16.9 另测的等权原型固定奖净额为 '+num(v.originalNet)+' 元，比本组少亏 '+comma(v.originalNet-selected.fixedNet)+' 元。':'五注四组的累计净额均为负。')+
  '同分重排 '+comma(shuffle.paths)+' 轮，D 有 '+shuffle.positive+' 轮盈利。每轮去掉最高一期返还后仅 '+shuffle.withoutMax+' 轮盈利。重排频率不能当作未来胜率。</div>'+
  '<h3>常规奖表现 · 按期统计</h3>'+
  table(['方案','中奖','回本','盈利','至少五红','一等','二等'],v.rows.map(t=>[rowName(t),t.hit,t.paid,t.profit,t.five,t.first,t.second]))+
  '<p>回本含持平，盈利须超过票款。理论概率假设开奖独立均匀。U 合并重复红球组，S 在同分组合中优先选择估计分奖较高的一组。</p>'+
  '<details><summary>为何保留等权方案</summary><p>2,340 期中有 '+comma(PerformanceData.unique[2])+' 期仅有两组不同红球。U 的完整六红得分只有 '+PerformanceData.redWins+' 段超过均匀基准。新分奖模型只在 '+PerformanceData.shareWins+' 段降低误差。两种择期模拟都亏损。</p>'+
  '<p>低需求组开出时的二等奖均额为 '+money(Math.round(PerformanceData.bins.low.b))+'，高需求组为 '+money(Math.round(PerformanceData.bins.high.b))+'。金额差异不能证明中奖机会增加。</p></details>'+
  '<div class="shortcuts">'+[['net-review','V16.8 净额'],['value','V16.9 票型'],['tie','V16.10 稳定性'],['share','V16.11 分奖']].map(([file,title])=>link(base+file+'.md',title,'secondary')).join('')+
  link('lab/share-decisions.csv','逐期 CSV','secondary')+'</div></section>'
}
function locked(){
 const x=state?.current
 if(!x)return '<section class="panel pending"><h1>本期五注</h1>'+empty((!db&&busy?'正在读取开奖前留档…':!state?'暂时无法核验正式留档。':state.r.status+'，暂无可展示的正式五注。')+'<br>'+btn('sync','重新同步 '+icon('sync',15)))+'</section>'
 let matched=null
 const d=activeResearch(),low=selectedStrategy()==='low',tickets=d?d.tickets[5]:x.tickets
 try{if(!d)matched=continuity(x)}catch{ /* optional comparison never hides a verified formal set */ }
 const snapshot=saved||isOld(db.tracking.summary.checkedAt)
 const expired=Date.now()>=Date.parse(x.expected+'T21:00:00+08:00')
 return '<section class="panel pick">'+modeBar()+'<div class="spread pick-head"><div><div class="flex"><h1>'+(d?(snapshot?'研究快照':low?'低需求五注':'绩优五注'):(snapshot?'正式快照':'正式五注'))+'</h1>'+badge(icon('lock',13)+(expired?'待核奖':'已锁定'),'green')+'</div><p class="issue">第 <b>'+x.target+'</b> 期 <i></i> '+shortDate(x.expected)+' '+day(x.expected)+(expired?' 等待开奖同步':' 预计开奖')+'</p></div>'+
 btn('copy-all',icon('copy',17)+'复制五注','primary')+'</div>'+
 (low?'<div class="matchbar low-balance spread wrap"><span>J2 · 分奖研究</span><span>净额估值 <b>'+cash2(expectedNet(d,5))+'</b></span></div>':d?'<div class="matchbar spread wrap"><span>等权 D · 纸面观察</span><span>固定奖居首，仍亏损</span></div>':'')+
 (matched?'<div class="matchbar spread wrap"><span>'+(compareLast?'外圈标出新增号码':'相比上期 · 换 '+matched.red+' 红 / '+matched.blue+' 蓝')+'</span>'+
  btn('comparelast',compareLast?'关闭对照':'对照上期','link','aria-pressed="'+compareLast+'"')+'</div>':'')+
 '<ol class="tickets">'+
 tickets.map((q,i)=>'<li><span class="idx">'+pad(i+1)+'</span>'+balls(q,'',null,compareLast&&matched?{red:matched.previous[i],blues:matched.blues}:null)+tool('copy-'+i,'copy','复制第 '+(i+1)+' 注')+'</li>').join('')+
 '</ol><div class="spread seal"><span>'+icon('shield',17)+'<span>'+(d?'研究方案 · '+textTime(d.time):'正式方案 · '+textTime(x.time))+' 锁定</span></span>'+btn(low?'lowreceipt':d?'dreceipt':'seal','留档详情'+icon('next',15))+'</div></section>'
}
function summary(tickets,d){
 const wins=tickets.map(q=>score(q,d)).filter(x=>x.level).sort((a,b)=>a.level-b.level)
 return wins.length?'命中 '+wins.length+' 注'+(wins.length===1?' · ':' · 最高')+wins[0].prize:'未中常规奖'
}
function latest(){
 const d=rows[0]
 if(!d||!db&&busy)return '<section class="panel result"><h2>最新开奖</h2>'+empty('等待开奖数据')+'</section>'
 const pre=state?.checked.get(d.code)
 const note=pre?'正式 · '+awardText(d)+' · '+payout(awardFor(d)):pendingLabel()
 return '<section class="panel result"><h2>'+(db&&!saved?'最新开奖':'历史开奖')+'</h2><p>'+meta(d.code,d.date)+'</p>'+balls(d,'white')+
 '<div class="spread result-foot"><span>'+icon('trophy',17)+note+'</span>'+btn('detail-'+d.code,(pre?'查看复盘':'开奖详情')+icon('next',15))+'</div></section>'
}
function chart(){
 const data=rows.slice(0,days).reverse(),by=see==='sum'?sum:span
 const header='<div class="spread"><h2>红球走势</h2><div class="flex"><div class="seg">'+[['sum','和值'],['span','跨度']].map(([v,t])=>btn('trend-'+v,t,'','aria-pressed="'+(v===see)+'"')).join('')+'</div><select id="days" aria-label="走势区间">'+[10,20,30].map(n=>'<option value="'+n+'" '+(n===days?'selected':'')+'>近 '+n+' 期</option>').join('')+'</select></div></div>'
 if(data.length<2)return header+empty(historyErr?'历史数据加载失败。'+btn('retry','重试'):'正在读取历史数据…')
 const values=data.map(by),step=see==='sum'?20:5
 const lo=Math.max(0,Math.floor(Math.min(...values)/step)*step),hi=Math.ceil(Math.max(...values)/step)*step
 const stride=Math.max(1,Math.ceil((hi-lo)/3)),x=i=>31+i*350/(values.length-1),y=v=>14+102*(1-(v-lo)/(stride*3))
 const line=values.map((v,i)=>(i?'L':'M')+x(i)+','+y(v)).join(' ')
 const label=see==='sum'?'和值':'跨度'
 let svg='<svg viewBox="0 0 400 148" role="img" aria-label="近 '+data.length+' 期红球'+label+' '+values.join('、')+'"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#477cf6" stop-opacity=".26"/><stop offset="1" stop-color="#477cf6" stop-opacity=".01"/></linearGradient></defs>'
 for(let i=0;i<4;i++){
  const v=lo+i*stride
  svg+='<path d="M31 '+y(v)+'H385" stroke="var(--line)" stroke-dasharray="4 4"/><text text-anchor="end" x="24" y="'+(y(v)+4)+'">'+v+'</text>'
 }
 svg+='<path d="'+line+'L381,116H31Z" fill="url(#area)"/><path d="'+line+'" fill="none" stroke="var(--accent)" stroke-linejoin="round" stroke-width="2.4"/>'
 const marks=new Set(Array.from({length:5},(_,i)=>Math.round(i*(values.length-1)/4)))
 data.forEach((d,i)=>{
  if(marks.has(i))svg+='<text x="'+x(i)+'" y="139" text-anchor="middle">'+d.code.slice(-3)+'期</text>'
  svg+='<circle cx="'+x(i)+'" cy="'+y(values[i])+'" r="'+(i===values.length-1?4.6:days===10?3.4:2.3)+'" stroke="var(--accent)" stroke-width="2" fill="'+(i===values.length-1?'var(--accent)':'var(--panel)')+'"/>'
 })
 const mean=(values.reduce((a,b)=>a+b,0)/values.length).toFixed(1)
 return header+'<div class="graph-info">最新'+label+' <b>'+values.at(-1)+'</b>　近 '+values.length+' 期平均 <b>'+mean+'</b></div><div class="plot" id="plot" data-count="'+data.length+'">'+svg+'</svg><div id="tip" hidden></div></div>'
}
function simulation(){return route==='history'&&source==='replay'}
function portfolio(d){
 return simulation()?replay?.get(d.code):state?.checked.get(d.code)
}
function awardFor(d){
 const entry=portfolio(d)
 if(!entry)return null
 if(!awards.has(entry))awards.set(entry,SSQ.award(entry,d,price(d)))
 return awards.get(entry)
}
function pendingLabel(){
 if(simulation())return replay?'无回放':replayFailed?'加载失败':'加载中'
 if(!state)return busy?'核验中':'待核验'
 return '无留档'
}
function awardText(d){
 const item=awardFor(d)
 if(!item)return pendingLabel()
 return (portfolio(d).legacy?'旧版 · ':simulation()?'模拟 · ':'')+(item.won?item.labels.join('、'):'未中')
}
function prizePills(item){
 if(!item.won)return '<span class="award miss">未中</span>'
 return item.counts.map((n,i)=>i&&n?'<span class="award tier-'+i+'">'+SSQ.prizes[i]+(n>1?' ×'+n:'')+'</span>':'').join('')
}
function awardCell(d){
 const item=awardFor(d)
 if(!item)return '<span class="award-cell"><span class="no-award">'+pendingLabel()+'</span></span>'
 const prefix=portfolio(d).legacy?'旧版':simulation()?'模拟':''
 return '<span class="award-cell">'+(prefix?'<small>'+prefix+'</small>':'')+prizePills(item)+(item.won?'<b class="award-money">'+payout(item)+'</b>':'')+'</span>'
}
function table(list){
 if(!list.length)return empty('未找到符合条件的开奖记录')
 return '<div class="draw-table"><div class="draw-label"><span>期号</span><span>开奖日期</span><span>开奖号码</span><span>和值</span><span>跨度</span><span>奇偶比</span><span class="award-label">'+(simulation()?'模拟奖项':'五注奖项')+'</span><span></span></div>'+
 list.map(d=>'<button class="draw-line" data-do="detail-'+d.code+'" aria-label="查看第 '+d.code+' 期开奖详情，'+awardText(d)+(awardFor(d)?'，奖金 '+payout(awardFor(d)):'')+'"><b>'+d.code+'</b><span class="draw-date">'+d.date+' <small>'+day(d.date)+'</small></span>'+balls(d,'mini')+odds(d).map(v=>'<span class="metric">'+v+'</span>').join('')+awardCell(d)+icon('next',17)+'</button>').join('')+'</div>'
}
function home(){
 return '<div class="dashboard">'+locked()+'<div class="rail">'+latest()+'<section class="panel chart" id="chart">'+chart()+'</section></div></div>'+
 '<div class="end wrap">'+link('#performance','绩优策略与 50 注 '+icon('next',16))+link('#fusion','动态融合与累计回本 '+icon('next',16))+link('#steady','换号与收益 '+icon('next',16))+link('#review94','V9.4 定版复盘 '+icon('next',16))+link('lab/frontier.html#conditional','分奖估计与盈亏 '+icon('next',16))+link('lab/frontier.html#profit','五注与 50 注净收益跟踪 '+icon('next',16))+'</div>'+
 '<section class="panel recent"><div class="spread"><h2>近期开奖</h2>'+link('#history','全部记录'+icon('next',16))+'</div>'+
 (rows.length?table(rows.slice(0,5)):empty('正在加载开奖数据…'))+'</section>'
}
function detail(code){
 const d=rows.find(v=>v.code===code)
 if(!d)return
 const x=portfolio(d)
 const hdr='<div class="actual"><p>'+d.date+' '+day(d.date)+' · 开奖号码</p>'+balls(d)+'<div class="flex facts">和值 '+sum(d)+'　跨度 '+span(d)+'　奇偶比 '+parity(d)+'</div></div>'
 const detailRows=x?.sets?'<details><summary>各方案独立奖项</summary><p class="hint">仅当期正式方案计入工作台成绩，其他方案单独验证。</p>'+x.sets.map((tickets,i)=>'<div class="spread outcome-row"><span>'+names[i]+(models[i]===x.version?' · 正式':'')+'</span><div class="flex wrap">'+prizePills(earnings(tickets,d))+'<b>'+payout(earnings(tickets,d))+'</b></div></div>').join('')+'</details>':''
 const result=x?'<div class="spread wrap"><h3>'+(x.simulation?'模拟五注':'五注复盘')+'</h3><div class="flex wrap">'+prizePills(awardFor(d))+'</div></div>'+bill(awardFor(d))+results(x.tickets,d)+
 '<p class="hint">'+(x.simulation?'历史模拟，不计入正式成绩。':x.legacy?'旧版跟踪记录，不计入本轮正式成绩。':'当期正式方案 '+x.version+'。')+'亮色表示命中。</p>':'<p>'+(state?'此期没有对应的正式五注留档。':'当前留档尚未通过核验。')+'</p>'
 modal('第 '+code+' 期',hdr+result+prizeList(d)+detailRows+'<div class="end">'+btn('against-'+code,'核验我的号码'+icon('arrow',16),'primary')+'</div>')
 $('dialog').dataset.issue=code
}
function results(q,d){
 return '<ol class="matches">'+q.map(t=>{
  const h=score(t,d)
  return '<li>'+balls(t,'mini',d)+'<span>'+h.red+' 红 '+h.blue+' 蓝</span><span class="ticket-sum"><b class="'+(h.level?'score':'')+'">'+(h.level?h.prize:'未中')+'</b><em>'+money(unitPrice(h.level,d))+'</em></span></li>'
 }).join('')+'</ol>'
}
function receipt(){
 const x=state.current
 if(!x)return
 modal('第 '+x.target+' 期 · 留档详情','<dl>'+[['正式方案',x.version],['使用数据','截至 '+x.source+' 期'],['锁定时间',bj(x.time)+'（北京）'],['预计开奖',x.expected+' '+day(x.expected)],['记录校验','SHA-256 已核对']].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl><code>'+x.hash+'</code><p class="hint">留档只记录开奖前生成的五注。开奖后可在开奖记录中逐注复盘。</p><div class="end">'+link('#research','查看正式跟踪')+btn('download',icon('save',16)+'下载留档','primary')+'</div>')
}
function matching(){
 return rows.filter(d=>(!year||d.date.startsWith(year))&&(!query||d.code.includes(query)||d.date.includes(query))&&
  (!simulation()||replay?.has(d.code))&&(!checkedOnly||portfolio(d))&&SSQ.matches(awardFor(d),awardFilter))
}
function historyPage(){
 const a=matching(),total=Math.max(1,Math.ceil(a.length/15))
 page=Math.min(page,total-1)
 const years=[...new Set(rows.filter(d=>!simulation()||replay?.has(d.code)).map(x=>x.date.slice(0,4)))]
 const filters=[['all','全部奖项'],['win','全部中奖'],['miss','未中'],...SSQ.prizes.slice(1).map((name,i)=>[String(i+1),name])]
 if(!simulation()&&state)filters.push(['none','无留档'])
 const options=filters.map(([v,label])=>'<option value="'+v+'" '+(v===awardFilter?'selected':'')+'>'+label+'</option>').join('')
 const controls='<div class="seg history-source">'+[['live','开奖前留档'],['replay','历史模拟']].map(([v,t])=>btn('source-'+v,t,'','aria-pressed="'+(v===source)+'"')).join('')+'</div>'
 const intro=simulation()?'<p class="hint replay-note">按分散组合回放 2,724 期，仅供模拟，不计入正式成绩。</p>':'<p class="hint">按当期五注分别核奖。无留档的期次不计入命中率，旧版另行标注。</p>'
 const header='<div class="page-title"><h1>开奖记录</h1>'+btn('csv',icon('save',16)+'导出记录','secondary',a.length?'':'disabled')+'</div><section class="panel">'+controls+intro
 if(simulation()&&!replay)return header+empty(replayFailed?'模拟档案暂时无法加载。'+btn('source-replay','重新加载'):'正在核对模拟数据…')+'</section>'
 const available=a.filter(d=>portfolio(d)),hits=available.filter(d=>awardFor(d).won)
 return header+'<form id="filter" class="filters"><label class="search">'+icon('search')+'<input type="search" id="keyword" inputmode="text" aria-label="按期号或日期查询" placeholder="输入期号或日期" value="'+escapeHTML(query)+'" maxlength="12"></label><select id="year" aria-label="开奖年份"><option value="">全部年份</option>'+years.map(v=>'<option '+(v===year?'selected':'')+'>'+v+'</option>').join('')+'</select><select id="award-filter" aria-label="按奖项筛选">'+options+'</select><button class="primary">查询</button>'+btn('reset','重置')+'</form>'+
 '<div class="spread info"><span>共 '+comma(a.length)+' 期'+(!simulation()&&state?' · 有留档 '+comma(available.length)+' 期':'')+(available.length?' · 命中 '+comma(hits.length)+' 期':'')+(!readyPast?' · '+(historyErr?'部分数据未载入':'加载历史中'):'')+'</span>'+(simulation()?'': '<label><input type="checkbox" id="has-lock" '+(checkedOnly?'checked':'')+'> 仅看可复盘</label>')+'</div>'+
 amounts(available)+table(a.slice(page*15,(page+1)*15))+'<div class="pager">'+btn('prev',icon('prev',15)+'上一页','secondary',!page?'disabled':'')+ (page+1)+' / '+total+btn('next','下一页'+icon('next',15),'secondary',page+1>=total?'disabled':'')+'</div></section>'
}
async function changeSource(key){
 source=key;page=0;awardFilter='all';checkedOnly=false;year=query=''
 if(key!=='replay'||replay)return render()
 if(replayLoading)return render()
 replayFailed=false;replayLoading=true;render()
 try{
  const res=await fetch('lab/portfolio.json',{signal:AbortSignal.timeout(45000)})
  if(!res.ok)throw Error()
  replay=await SSQ.portfolios(await res.text(),STUDY_S1.archive)
 }catch{replayFailed=true}
 replayLoading=false
 if(simulation())render()
}
function exportRows(){
 const lines=['期号,日期,红球,蓝球,和值,跨度,奇偶比,核验来源,是否中奖,中奖注数,奖项,第一注,第二注,第三注,第四注,第五注,第一注奖金元,第二注奖金元,第三注奖金元,第四注奖金元,第五注奖金元,常规奖金合计元,票面金额元,奖金减票款元,待核实注数,已知奖金元']
 for(const d of matching()){
  const entry=portfolio(d),a=awardFor(d)
  const mark=entry?(entry.simulation?'历史模拟':entry.legacy?'旧版留档':'正式留档')+' '+entry.version:pendingLabel()
  lines.push([d.code,d.date,d.red.map(pad).join(' '),pad(d.blue),...odds(d),mark,a?(a.won?'是':'否'):'',a?.total??'',a?(a.labels.join('、')||'未中'):'',...(a?a.levels.map(k=>SSQ.prizes[k]):Array(5).fill('')),...(a?[...a.payments,a.amount,a.stake,a.net,a.pending,a.known].map(v=>v??'待核实'):Array(10).fill(''))].join(','))
 }
 save('SSQ-'+(simulation()?'模拟':'留档')+'-'+rows[0].code+'.csv','\ufeff'+lines.join('\n'),'text/csv;charset=utf-8')
}
function currentDraw(){
 if(!db&&busy)return null
 return rows.find(d=>d.code===checkIssue)||rows[0]
}
function checkPage(){
 const d=currentDraw()
 if(!d)return '<section class="panel">'+empty(busy?'正在读取开奖数据…':'暂无开奖记录。'+btn('sync','重新同步'))+'</section>'
 if(!checkIssue)checkIssue=d.code
 const grid=(count,key)=>'<div class="grid-balls '+key+'">'+Array.from({length:count},(_,i)=>{
  const v=i+1,on=key==='red'?picked.red.includes(v):picked.blue===v
  return btn(key+'-'+v,pad(v),'','aria-label="'+(key==='red'?'红':'蓝')+'球 '+v+'" aria-pressed="'+on+'"')
 }).join('')+'</div>'
 const result=verified.length?'<div class="spread block-title"><h2>核验结果</h2><b class="score">'+summary(verified,d)+'</b></div>'+bill(earnings(verified,d))+results(verified,d)+'<p class="hint">亮色表示命中。'+rules+(earnings(verified,d).pending?' 浮动奖'+(priceStatus==='loading'?'正在读取。':'无可用的单注金额，请核对开奖公告。'):'')+'</p>':empty('点选六红一蓝，或粘贴号码后核验。')
 return '<div class="page-title"><h1>号码核验</h1><label class="flex">核验期号<select id="against" aria-label="选择核验期号">'+rows.map(v=>'<option value="'+v.code+'" '+(d.code===v.code?'selected':'')+'>'+v.code+' 期</option>').join('')+'</select></label></div><div class="check-grid"><section class="panel"><div class="spread"><h2>我的号码</h2>'+btn('clear','清空')+'</div>'+
 '<div class="spread block-title"><h3 class="red-text">红球</h3><span>'+picked.red.length+' / 6</span></div>'+grid(33,'red')+
 '<div class="spread block-title"><h3 class="blue-text">蓝球</h3><span>'+(picked.blue?1:0)+' / 1</span></div>'+grid(16,'blue')+
 '<form id="check-form"><label for="batch">粘贴号码 <small>每行一注，最多 100 注</small></label><textarea id="batch" rows="3" maxlength="4800" placeholder="01 02 03 04 05 06 + 07">'+escapeHTML(batch)+'</textarea><p id="input-error" role="alert">'+escapeHTML(inputError)+'</p><button class="primary">'+icon('check')+'核验号码</button><p class="hint">号码仅在本机核验，不会上传。</p></form></section>'+
 '<section class="panel"><div class="spread"><h2>核对开奖</h2><b>第 '+d.code+' 期</b></div>'+
 '<div class="actual"><p>'+d.date+' '+day(d.date)+'</p>'+balls(d)+'</div><div id="checked" aria-live="polite">'+result+'</div>'+prizeList(d)+'</section></div>'
}
function choose(key,n){
 const {red,blue}=picked
 if(key==='blue')picked.blue=blue===n?null:n
 else if(red.includes(n))picked.red=red.filter(x=>x!==n)
 else if(red.length<6){red.push(n);red.sort((a,b)=>a-b)}
 else return toast('已选满六个红球，可先取消一个')
 verified=[];batch='';inputError=''
 if(SSQ.valid(picked)){batch=plain([picked]);verified=[picked]}
 render()
 document.querySelector('[data-do="'+key+'-'+n+'"]')?.focus({preventScroll:true})
}
function validate(){
 try{
  verified=SSQ.parse(batch);inputError=''
  if(verified.length===1)picked={red:verified[0].red.slice(),blue:verified[0].blue}
  else picked={red:[],blue:null}
  render()
  if(innerWidth<860)$('checked').scrollIntoView({block:'center'})
 }catch(e){inputError=e.message;$('input-error').textContent=inputError;$('batch').focus()}
}
const names=['分散组合','去重投票','逐期切换','相似案例','号码置换','蓝球回退','红蓝联调','单红替换','整组选号']
const model=(i,flag='')=>'<div class="model"><b>'+names[i]+'</b> <small>'+models[i]+'</small>'+flag+'</div>'
const concise={'模拟方案':'方案','命中 / 已核验':'命中 / 期','中奖期数':'命中','命中指数':'指数','同注至少五红':'≥5红','一等奖':'一等','二等奖':'二等','三等奖':'三等','四等奖':'四等','五等奖':'五等','六等奖':'六等','税前常规奖金':'奖金','常规奖金':'奖金'}
const headRow=headers=>'<thead><tr>'+headers.map(s=>'<th scope="col" aria-label="'+s+'"><span>'+s+'</span><span>'+ (concise[s]||s)+'</span></th>').join('')+'</tr></thead>'
function candidateSeal(r){
 const row=r.upgrades?.at(-1)
 if(!row||!r.next||row.target!==r.next)return ''
 const q=SSQ.unpack(row.group),base=SSQ.unpack(r.extras.at(-1).groups[0])
 const i=q.findIndex((t,j)=>t.red.join()!==base[j].red.join())
 const diff=(a,b)=>pad(a[i].red.find(x=>!b[i].red.includes(x)))
 const note=i<0?'本期和 B1 一致。':'相较 B1，第 '+(i+1)+' 注红球 '+diff(base,q)+' 换为 '+diff(q,base)+'，蓝球不变。'
 return '<details><summary>第 '+row.target+' 期 · R1 实验留档</summary><p>'+note+'仅用于比较。'+bj(row.time)+'（北京）已锁定，SHA-256 校验通过。</p><code>'+row.hash+'</code></details>'
}
function pairedReport(){
 if(!state?.r.joint)return ''
 const f=db.forward
 if(!f)return '<p class="hint" id="paired-status">J3 与 R1 的云端对比将在下次成功核验后更新。</p>'
 try{
  if(JSON.stringify(f)!==JSON.stringify(SSQ.paired(db,state)))throw Error()
 }catch{return '<p class="hint" id="paired-status">同期开奖对比未通过复核，已隐藏。请刷新数据。</p>'}
 const text=f.n?'同中 '+f.both+' 期，J3 独中 '+f.onlyJ3+' 期，R1 独中 '+f.onlyR1+' 期，两者均未中 '+f.neither+' 期。':'首期号码已锁定，等待开奖。'
 const rows=f.sides.map(t=>'<tr><td>'+t.name+'</td><td>'+t.hit+'</td><td>'+t.five+'</td><td>'+t.first+'</td><td>'+t.second+'</td><td>'+(t.covered??'待核实')+'</td><td>'+money(t.amount)+'</td></tr>').join('')
 return '<details id="paired-status"><summary>J3 与 R1 同期核验 · '+f.n+' 期</summary><p>从第 '+f.start+' 期起，每个方案每期五注。'+text+'</p>'+
  (f.n?'<div class="scroll"><table>'+headRow(['方案','命中期','同注至少五红','一等奖','二等奖','达到票面期数','常规奖金'])+'<tbody>'+rows+'</tbody></table></div>':'')+
  '<p class="hint">'+(f.through?'截至第 '+f.through+' 期。':'')+'只计双方均已提前留档的开奖。云端每天检查四次，按固定的 180 期节点复核换版。</p></details>'
}
function continuity(x){
 const prior=state?.checked.get(x.source)?.tickets
 if(!prior)return null
 const a=StableFive.align(prior,x.tickets)
 const previous=a.order.reduce((map,j,i)=>{map[j]=prior[i].red;return map},[])
 return {...a,previous,blues:new Set(prior.map(t=>t.blue))}
}
function stabilityPage(){
 const {lock,all,recent,paired,coverage}=StableResults
 const names={base:'V9.4',stable:'限换五注',spread:'30 红',multiply:'频率乘遗漏',blend:'频率加遗漏'}
 const rows=stabilityWindow==='all'?all:recent
 const range=rows.base.n
 const table=(h,body)=>'<div class="scroll"><table>'+headRow(h)+'<tbody>'+body.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const show=f=>Object.entries(names).map(([k,name])=>[name,...f(rows[k])])
 const selector='<div class="seg" role="group" aria-label="回放区间">'+[['all','全部 2,724 期'],['recent','末 360 期']].map(([key,label])=>btn('range166-'+key,label,'','aria-pressed="'+(stabilityWindow===key)+'"')).join('')+'</div>'
 const doc='https://github.com/sinper47/ssq-lab/blob/main/lab/stable.md'
 let forward=empty(busy?'正在读取留档…':'暂无可核验的前瞻记录。')
 if(state)try{
  const {pairs,pending}=stableTrack(db,state,SSQ,StableFive,V94Red,lock)
  const summary=['base','stable'].map(k=>{
   const list=pairs.map(p=>p[k]),bill=SSQ.balance(list),count=f=>list.filter(f).length
   return [names[k],count(v=>v.won),bill.pending?'待核实':count(v=>v.net>=0),bill.pending?'待核实':count(v=>v.net>0),
    count(v=>v.five),count(v=>v.counts[1]),count(v=>v.counts[2]),money(bill.stake),payout(bill),money(bill.net)]
  })
  forward='<p>从第 '+lock.start+' 期起，已结算 '+pairs.length+' / '+lock.limit+' 期。每期只对比两组各五注的成绩，单列观察，不自动换版。</p>'+
   (pairs.length?table(['方案','中奖期','回本期','盈利期','至少五红','一等','二等','票面','奖金','净额'],summary):'<p class="hint">尚无已结算样本，历史回放不计入这 180 期。</p>')+
   (pending?'<details class="stable-pending"><summary>第 '+pending.code+' 期模拟五注 · 换 '+pending.movement.red+' 红、'+pending.movement.blue+' 蓝</summary>'+
   '<p class="hint">独立模拟，正式五注见工作台。</p>'+pending.stable.map(t=>balls(t)).join('')+'</details>':'')+
   (pairs.length?'<details><summary>逐期税前奖金</summary>'+table(['期号','V9.4','限换五注','换红','换蓝'],pairs.slice().reverse().map(t=>[t.code,payout(t.base),payout(t.stable),t.red,t.blue]))+'</details>':'')
 }catch{forward=empty('独立留档核验未通过，已暂停展示候选成绩。')}
 const b=rows.base,s=rows.stable
 return '<section class="panel review94 steady"><div class="spread wrap"><h2>换号与收益</h2>'+selector+'</div>'+
  '<p>截至第 2026144 期的历史回放 · 每组每期 10 元。限换方案每注最多换 1 红，五注合计最多换 1 蓝。</p>'+
  '<div class="stable-cards">'+[
    ['平均每期换红',b.red.toFixed(2)+' → '+s.red.toFixed(2),'五注先配对，再比较'],
    ['回本期数',b.paid+' → '+s.paid,'含刚好收回 10 元'],
    ['累计净额差',money(s.net-b.net),'限换五注减去 V9.4']
   ].map(([label,value,note])=>'<div><span>'+label+'</span><strong>'+value+'</strong><span>'+note+'</span></div>').join('')+'</div>'+
  '<p>从 V9.4 到限换五注，换号减少，累计亏损扩大。保留正式 V9.4。</p>'+
  '<h3>号码变动和连续亏损</h3><span class="swipe-note">左右滑动表格查看完整数据</span>'+table(['方案','平均换红','95% 换红上限','平均换蓝','最长连亏','最差 60 期净额','60 期净额标准差'],show(t=>[t.red.toFixed(2),t.p95,t.blue.toFixed(2),t.longest+' 期',money(t.worst),t.sd.toFixed(2)+' 元']))+
  '<p class="hint">红球按最少替换配对，蓝球按集合计，共比较 '+comma(b.changes)+' 次。95% 上限为样本分位数。60 期净额按末期对齐、互不重叠的完整区间计算。少中一次大奖也会降低波动。</p>'+
  '<h3>'+comma(range)+' 期 · 每组票面 '+money(b.cost)+'</h3>'+
  table(['方案','中奖率','回本率','盈利期','至少五红','一等','二等','三等','奖金','净额'],show(t=>[pct(t.hit,t.n),pct(t.paid,t.n),t.profit,t.five,t.first,t.second,t.third,money(t.gross),money(t.net)]))+
  '<p class="hint">'+(range===2724?'第 2012040 期奖金相差 2,990 元。去掉同期后，限换组仍少 120 元。':'末 360 期已用于历史研究，与全段重叠。')+rules+'</p></section>'+
  '<section class="panel review94 steady"><div class="spread wrap"><h2>180 期独立跟踪</h2>'+badge('开奖前固定规则')+'</div>'+forward+'</section>'+
  '<section class="panel review94 steady"><h2>能稳定什么</h2><p>限换组固定 30 个不同红球和 5 个不同蓝球。独立均匀开奖下，每期理论中奖率 '+pct(coverage.hit,17721088)+'，回本率 '+pct(coverage.paid,17721088)+'，严格盈利率 '+pct(coverage.profit,17721088)+'。一等奖覆盖 5 种结果，二等奖覆盖 75 种，最低奖金 0 元。</p>'+
  '<p>最后 13 个 180 期区间，限换组仅 '+paired.plus+' 段净额较高。分块重抽样的每期净额差 95% 区间为 '+paired.interval.map(x=>x.toFixed(2)).join(' 至 ')+' 元，包含零。重复使用过的历史数据只能用于探索。</p>'+
  '<p class="hint">两个公开方法只采用频率、遗漏打分，统一改成五注分散组合。源码、推导和适用范围见研究说明。</p>'+
  '<div class="shortcuts">'+link(doc,'研究说明与来源','secondary')+link('lab/stable-history.csv','逐期 CSV','secondary')+link('lab/stable-lock.json','首期模拟留档','secondary')+'</div></section>'
}
function reviewPage94(){
 if(!state)return '<section class="panel">'+empty(busy?'正在读取 V9.4 留档…':'暂时无法核验正式留档。')+'</section>'
 const {lock,report}=V94Study
 let data
 try{data=review94(db,state,SSQ,V94Red,lock)}
 catch{return '<section class="panel">'+empty('V9.4 逐注复核未通过，已暂停显示成绩。')+'</section>'}
 const {settled,pairs}=data
 const table=(header,body)=>'<div class="scroll"><table>'+headRow(header)+'<tbody>'+
  body.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const first=settled.slice(0,3),sum94=SSQ.balance(first.map(t=>t.wins))
 const overview=first.map(({code,legacy,peak,blue,wins})=>[
  btn('detail-'+code,code),legacy?'早期':'正式',peak+' 红',blue?'中蓝':'未中蓝',wins.labels.join('、')||'未中',payout(wins)])
 const summary=[report.all.a,report.all.b].map((t,i)=>[i?'30 红':'V9.4',t.hit,t.paid,t.profit,t.five,t.first,t.second,comma(t.gross),comma(t.net)])
 const compare=['base','alt'].map((k,i)=>{
  const a=pairs.map(t=>t[k]),m=SSQ.balance(a)
  const count=f=>a.filter(f).length
  return [i?'30 红':'V9.4',count(t=>t.won),m.pending?'待核实':count(t=>t.net>=0),m.pending?'待核实':count(t=>t.net>0),
   count(t=>t.five),count(t=>t.counts[1]),count(t=>t.counts[2]),money(m.stake),payout(m),money(m.net)]
 })
 return '<section class="panel review94"><div class="spread"><h2>V9.4 · 首三期复盘</h2>'+badge('开奖前留档','green')+'</div>'+
  bill(sum94,'原始五注 · '+first.length+' 期奖金')+
  table(['期号','记录','单注最多','蓝球','奖级','奖金'],overview)+
  '<p class="hint">点期号查看逐注结果。2026144 是早期记录，正式评估从 2026145 开始。两项统计有重叠，不能相加。</p>'+
  '<p>第 2026146 期五注最多命中两红。D50 扩展的第 8、24、40 注均命中蓝球 14，各得六等奖 5 元，同期合计 15 元。</p>'+
  '<div class="shortcuts">'+link('lab/time.html#freeze','D50 逐注结算','secondary')+link('#research','正式成绩','secondary')+'</div></section>'+
  '<section class="panel review94"><div class="spread wrap"><h2>定版校验与 30 红实验</h2>'+badge('独立模拟')+'</div>'+
  '<p>正式 V9.4 从原有 22 组候选重算五注，核对年度选择对应的原组、配蓝及红球交叉。新实验保留五个蓝球，只替换重复的红球，覆盖 30 个不同红球。</p>'+
  '<h3>第 2026147 期 · 全部 17,721,088 种开奖</h3>'+
  table(['方案','不同红球','回本率','严格盈利率','一等 / 二等覆盖数'],[report.before,report.after].map((t,i)=>
   [i?'30 红':'V9.4',i?30:26,(100*t.paid/17721088).toFixed(4)+'%',(100*t.profit/17721088).toFixed(4)+'%',t.first+' / '+t.second]))+
  '<p class="hint">多覆盖 800 种恰好持平的结果。严格盈利和一、二等奖的概率没有提高。已锁定的正式五注保持原样。</p>'+
  '<h3>从第 '+lock.start+' 期起 · 已结算 '+pairs.length+' / '+lock.limit+' 期</h3>'+
  (pairs.length?table(['方案','中奖期','回本期','盈利期','至少五红','一等','二等','票面','奖金','净额'],compare):'<p>首期模拟已封存，尚无已结算样本。</p>')+
  '<p class="hint">后续按预先公布的规则从同期 V9.4 留档派生，独立观察，不参与自动换版。</p></section>'+
  '<section class="panel review94"><h2>历史回放 · 2,724 期</h2>'+
  '<p>同额比较，均为每期五注、总票面 27,240 元。30 红比原版多亏 3,050 元，保留原版。</p>'+
  table(['方案','中奖期','回本期','盈利期','至少五红','一等','二等','奖金','净额'],summary)+
  '<p class="hint">2008147 至 2026144，末期与早期留档重叠，不重复计入正式成绩。'+rules+'</p>'+
  '<div class="shortcuts">'+link('lab/v94-history.csv','逐期 CSV','secondary')+link('lab/v94-lock.json','首期模拟留档','secondary')+
  link('https://github.com/sinper47/ssq-lab/blob/main/lab/v94.md','算法与复核','secondary')+'</div></section>'
}
function ongoing(){
 if(!state)return '<section class="panel">'+empty((busy?'正在读取正式留档…':'正式记录暂时无法核验。')+btn('sync','重新同步'))+'</section>'
 const {r}=state,s=r.formal,n=s.n,pos=n%180
 const counts=[['正式方案',r.active],['常规奖命中率',pct(s.hit,n)],['一等奖',n?s.first+' 期':'—'],['二等奖',n?s.second+' 期':'—']]
 const verifiedRows=rows.filter(d=>state.checked.get(d.code)?.sets)
 const total=i=>SSQ.balance(verifiedRows.flatMap(d=>{
  const x=state.checked.get(d.code),q=i==null?x.tickets:x.sets[i]
  return q?[earnings(q,d)]:[]
 }))
 const list=state.roster.map((v,i)=>{
  const t=r.totals[v],active=v===r.active
  return '<tr class="'+(active?'current':'')+'"><td>'+model(i,active?badge('正式','green'):'')+'</td><td>'+t.hit+' / '+t.n+'</td><td>'+pct(t.hit,t.n)+'</td><td>'+t.first+'</td><td>'+t.second+'</td><td>'+(t.n?payout(total(i)):'—')+'</td></tr>'
 }).join('')
 const changes=r.releases.slice().reverse().map(v=>'<p>第 '+v.end+' 期 · '+(v.to===v.from?'保留 '+v.to:v.from+' → '+v.to)+'</p>').join('')
 return '<section class="panel"><div class="spread"><h2>正式方案成绩</h2>'+link('#ledger','留档复盘'+icon('next',16))+'</div>'+
 '<div class="stats">'+counts.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+
 (n?bill(total(null),'正式奖金 · '+n+' 期'):'')+
 '<div class="spread"><b>第 '+(r.releases.length+1)+' 轮评估</b><span>'+pos+' / 180 期</span></div><progress max="180" value="'+pos+'"></progress><p>自第 2026145 期开始，已核验 '+n+' 期，命中 '+s.hit+' 期。'+(r.next?'第 '+r.next+' 期已留档，等待开奖。':r.status)+'每期五注中任意一注获常规奖计一次。</p></section>'+
 '<section class="panel"><div class="spread"><h2>同期方案对比</h2>'+link('#compare','历史对比'+icon('next',16))+'</div><div class="scroll"><table>'+headRow(['方案','命中 / 已核验','命中率','一等奖','二等奖','常规奖金'])+'<tbody>'+list+'</tbody></table></div>'+
 '<p class="hint">各方案从各自首次留档起独立计算，奖金不相加。'+(r.joint?'R1 和 J3 从第 2026146 期开始。':r.upgrades?'单红替换从第 2026146 期开始。':'')+(n>=180?'正式命中指数 '+indexText(s)+'。':'正式样本未满 180 期，暂不显示命中指数。')+'</p>'+pairedReport()+jointLock(r)+candidateSeal(r)+
 '<details><summary>自动升级规则与记录</summary><p>每满 180 期复核。候选在三个连续的 60 期内均须领先当前方案和去重投票对照，并通过配对检验。一、二等奖次数分别不能减少。单红替换还须在同一窗口通过蓝球回退对照，未满 180 期不参加复核。J3 还须通过 B1 和 R1 对照，且奖金和同注至少五红的期数均不下降。通过后从下期切换。</p>'+(changes||'<p>尚未完成首轮评估。</p>')+link('lab/report.html','完整核验报告 '+icon('open',14))+'</details></section>'
}
function indexText(v,n=v.n){
 const x=SSQ.index(v.hit,n)
 return x===null?'—':x.toFixed(1)
}
const displayArms=[0,1,5,6,7,2,4,8,9]
function armData(key){
 const a=STUDY_S1.results[key]
 return {...a,arms:a.arms.concat(STUDY_R1.summaries[key].candidate,STUDY_J3.summary[key].candidate)}
}
function historicalTotal(t){
 if(t.first||t.second)return null
 return t.prizes.reduce((s,n,i)=>s+n*(SSQ.unit(i+1)??0),0)
}
function researchUpdate(){
 const a=armData(period),base=a.arms[0],blue=a.arms[2],joint=a.arms[4]
 const extra=a=>a>0?'多中 '+a+' 期':a<0?'少中 '+(-a)+' 期':'持平'
 const summary=displayArms.map((i,j)=>{
  const t=a.arms[i]
  return '<tr><td>'+names[j]+'</td>'+t.prizes.map((v,k)=>'<td class="'+(v&&k<2?'score':'')+'">'+v+'</td>').join('')+'<td>'+money(historicalTotal(t))+'</td></tr>'
 }).join('')
 const delta=period==='last'||period==='last60'?armData(period==='last'?'prev':'prev60'):null
 const trend=delta?'<div class="change-grid">'+[0,2,4,8].map((i,j)=>{
  const v=delta.arms[i],q=a.arms[i]
  return '<div><small>'+[names[0],names[5],names[6],names[7]][j]+' · 命中期数</small><b>'+v.hit+' → '+q.hit+'</b><small>指数 '+indexText(v,a.n)+' → '+indexText(q,a.n)+'</small></div>'
 }).join('')+'</div><p class="hint">前 '+a.n+' 期（'+delta.start+' 至 '+delta.end+'）与本段对比，两个区间不重叠。</p>':''
 return '<section class="panel"><h2>分奖级复核</h2><p class="hint">同样 '+comma(a.n)+' 期，相比分散组合，蓝球回退'+extra(blue.hit-base.hit)+'，红蓝联调'+extra(joint.hit-base.hit)+'。下表按注数统计，同期多注中奖逐注计入。每套方案票面共 '+money(10*a.n)+'。</p>'+trend+
 '<div class="scroll"><table>'+headRow(['模拟方案',...SSQ.prizes.slice(1),'税前常规奖金'])+'<tbody>'+summary+'</tbody></table></div>'+
 '<details><summary>本轮调整与逐期数据</summary><p>蓝球回退在前三个 60 期区间中有两个净落后时沿用原蓝球。红蓝联调还会在两注间交换红球，要求历史三段的红球配对得分均提升，并保留五组不同六红、五个不同蓝球。最近 180 期，两者均中 58 期，低于原方案的 62 期。</p><p>常规奖和四等奖的变化不能证明一、二等奖概率提高。新实验只做前瞻验证，历史回放不触发升级。</p><div class="shortcuts">'+link('lab/focus.csv','逐期号码与奖级 '+icon('save',15),'secondary')+link('lab/focus-plan.json','查看规则 '+icon('open',14),'secondary')+'</div></details></section>'
}
function upgradeSummary(){
 const rs=STUDY_R1.summaries[period],a=rs.baseline,b=rs.candidate
 const pair=(x,y)=>comma(x)+' → '+comma(y)
 const cards=[['中奖期数',pair(a.hit,b.hit)],['同注至少五红',pair(a.r5,b.r5)],['一、二等奖合计',pair(a.first+a.second,b.first+b.second)],['常规奖金（元）',pair(historicalTotal(a),historicalTotal(b))]]
 return '<section class="panel earlier-trials"><details><summary>上轮实验 · 单红替换 R1</summary><div class="spread wrap"><h2>单红替换实验</h2>'+badge('B1 → R1')+'</div><div class="change-grid comparison-money">'+cards.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'+
 '<p>在所选的 '+comma(rs.n)+' 期中，R1 比 B1 新增命中 '+rs.gained+' 期，失去 '+rs.lost+' 期。按每期五注计算，R1 票面共 '+money(rs.n*10)+'，奖金减票款为 '+money(historicalTotal(b)-rs.n*10)+'。</p><p class="hint">固定规则后复核最后 360 期，R1 命中 121 期，比 B1 少 1 期。五红只是观察指标，大奖须同注六红。</p>'+
 '<details><summary>查看实验规则和分段检验</summary><p>保留 B1 的五个蓝球，只换一个红球。参考相似案例和号码置换两套候选组合，优先保留共同出现较多的红球对。任意两注最多共用一个红球。</p><p>先在前 2,364 期比较 6 种红球替换和 10 种蓝球变体。单红替换命中 826 期，B1 命中 823 期。固定规则后，在最后 360 期分别命中 121、122 期，优势没有延续。这些历史数据曾参与其他实验，排名只供探索。</p><div class="shortcuts">'+link('lab/upgrade-plan.json','实验规则','secondary')+link('lab/upgrade.csv','逐期号码和奖级','secondary')+'</div></details></details></section>'
}
let compareWith=2
function jointStudy(){
 const s=STUDY_J3.summary[period],a=[s.formal,s.b1,s.r1][compareWith],b=s.candidate
 const [plus,minus,p]=s.comparisons[compareWith],rate=x=>pct(x,s.n)
 const tip=(num,unit='')=>(num>0?'+':'')+comma(num)+unit
 const metric=(label,value,reference,delta)=>'<div><small>'+label+'</small><b>'+value+'</b><span>'+a.name+'　'+reference+'</span><em>'+delta+'</em></div>'
 const controls=['V9.4','B1','R1'].map((name,i)=>btn('reference-'+i,name,'','aria-pressed="'+(i===compareWith)+'"')).join('')
 const diff=(b.hit-a.hit)*100/s.n
 const odds=STUDY_J3.universe,old=odds[compareWith],fresh=odds[3]
 const rates=[['任一常规奖','hit'],['奖金 ≥ 10 元','paid'],['奖金 > 10 元','profit'],['一等奖','first'],['二等奖','second']]
 return '<div id="joint-study"><div class="spread wrap"><h3>整组选号 J3 '+badge('观察中')+'</h3><div class="flex"><small>对照</small><div class="seg">'+controls+'</div></div></div>'+
 '<div class="joint-grid">'+metric('命中率',rate(b.hit),rate(a.hit),(diff>0?'+':'')+diff.toFixed(2)+' 个百分点')+
 metric('中奖期数',comma(b.hit),comma(a.hit),tip(b.hit-a.hit,' 期'))+
 metric('同注至少五红',b.five,a.five,tip(b.five-a.five,' 期'))+
 metric('常规奖金（元）',comma(b.gross),comma(a.gross),tip(b.gross-a.gross,' 元'))+'</div>'+
 '<p class="hint">两套都中的有 '+comma(b.hit-plus)+' 期，只有 J3 中的有 '+plus+' 期，只有 '+a.name+' 中的有 '+minus+' 期。J3 一等奖 '+b.first+' 期，二等奖 '+b.second+' 期。每套票面各 '+money(s.n*10)+'。</p>'+
 '<details id="joint-explain"><summary>差异来自哪里</summary><p>J3 的五个蓝球取自 B1，五组红球由整组预测重新生成。每期共用 30 个不同红球。下面按同一时间区间分解命中来源。中蓝同时中四红归入第一行。</p>'+
 '<div class="scroll"><table>'+headRow(['所选区间',a.name,'J3','变化'])+'<tbody>'+
 [['中蓝','blue'],['漏蓝但至少四红','added'],['至少四红（含中蓝）','four'],['奖金达到 10 元','redeem'],['奖金超过 10 元','over']].map(([label,key])=>'<tr><td>'+label+'</td><td>'+a[key]+'</td><td>'+b[key]+'</td><td>'+tip(b[key]-a[key])+'</td></tr>').join('')+
 '</tbody></table></div><p class="hint">本段的单侧配对检验 p = '+p.toFixed(3)+'，仅供探索。J3 在看到首轮结果后追加，同一批历史已反复使用。全段相对 R1 多中 10 期，奖金少 2,965 元。没有证据表明一、二等奖概率提高。</p>'+
 '<p>最初的 J1 同时重排红球和蓝球，J2 还考虑同中注数。本段分别命中 '+s.trials[0]+'、'+s.trials[1]+' 期，均未通过全段筛选。J3 只作为候选，正式成绩从第 2026146 期开奖前留档起独立核算。</p>'+
 '<div class="shortcuts">'+link('lab/joint.csv','下载逐期核验 '+icon('save',15),'secondary')+link('https://github.com/sinper47/ssq-lab/blob/main/lab/joint.md','方法与复算 '+icon('open',14),'secondary')+'</div></details>'+
 '<details id="joint-odds"><summary>第 '+STUDY_J3.target+' 期 · 全部可能结果的覆盖</summary><p>固定这期留档的五注，分别核对 '+comma(fresh.n)+' 种可能开奖。下表显示覆盖的结果数，与上方历史区间无关。</p><div class="scroll"><table>'+headRow(['中奖条件',a.name,'J3','变化'])+'<tbody>'+
 rates.map(([label,key])=>'<tr><td>'+label+'</td><td>'+comma(old[key])+'</td><td>'+comma(fresh[key])+'</td><td>'+tip(fresh[key]-old[key])+'</td></tr>').join('')+
 '</tbody></table></div><p class="hint">J3 多覆盖的 '+comma(fresh.paid-old.paid)+' 种结果都恰好中 10 元。常规奖、一二等奖和奖金超过 10 元的覆盖数保持不变。按公平开奖、税前常规奖计算。</p></details></div>'
}
function jointLock(r){
 const x=r.joint?.at(-1)
 if(!x||x.target!==r.next)return ''
 return '<details id="joint-lock"><summary>第 '+x.target+' 期 · J3 实验留档</summary><p>固定五注，红球不重复，沿用 B1 的五个蓝球。仅用于开奖后对照，不合并到正式五注。'+bj(x.time)+'（北京）已锁定，SHA-256 校验通过。</p><code>'+x.hash+'</code></details>'
}
function comparison(){
 const a=armData(period),list=displayArms.map(i=>a.arms[i])
 const order=list.map((t,i)=>({...t,i})).sort((x,y)=>y.hit-x.hit)
 const range=[['all','全部'],['early','早期'],['late','后期'],['last','近 180 期'],['last60','近 60 期']]
 return '<section class="panel"><div class="spread wrap"><h2>历史回放</h2><div class="seg">'+range.map(([v,t])=>btn('period-'+v,t,'','aria-pressed="'+(period===v)+'"')).join('')+'</div></div>'+
 '<p class="hint">'+a.start+' 至 '+a.end+' 期 · 共 '+comma(a.n)+' 期 · 固定五注</p>'+jointStudy()+'</section><section class="panel"><h2>各方案历史表现</h2><div class="scroll"><table>'+headRow(['方案','中奖期数','命中率','命中指数','同注至少五红','一等奖','二等奖'])+'<tbody>'+
 order.map(v=>'<tr class="'+(models[v.i]==='J3'?'current':'')+'"><td>'+model(v.i)+'</td><td>'+v.hit+'</td><td><span class="rate"><i style="--amount:'+pct(v.hit,a.n)+'"></i>'+pct(v.hit,a.n)+'</span></td><td>'+indexText(v,a.n)+'</td><td>'+v.r5+'</td><td>'+v.first+'</td><td>'+v.second+'</td></tr>').join('')+'</tbody></table></div>'+
 '<p class="hint">命中指数为回放命中率除以 32.9347% 再乘 100。指数超过 100 不表示未来有优势。仅比较同样五注的常规奖，不含临时派奖和福运奖。</p></section>'+
 researchUpdate()+upgradeSummary()+'<section class="panel"><h2>如何读这组数据</h2><p class="hint">每期至少中一注就算命中一期。公平开奖下，五组不同的六红各配一个蓝球，在 17,721,088 种结果中覆盖 5 种一等奖、75 种二等奖。替换红球只改变覆盖的组合，无法增加这些结果的数量。</p><p class="hint">阶段目标为 180 期命中 108 期。公平独立开奖时，五注覆盖常规奖的单期概率上限约为 32.93%，无法保证每期命中。</p><div class="end">'+link('lab/report.html#history','查看错位对照和复算资料 '+icon('open',15))+'</div></section>'
}
// Platform history does not participate in model selection or draw replay.
const releases=typeof SSQVersions!=='undefined'?SSQVersions:[]
if(releases.length){
 const version=$('version')
 version.hidden=false
 version.textContent=releases[0][0]
 version.title='查看版本更新记录'
 version.setAttribute('aria-label','平台版本 '+version.textContent+'，查看更新记录')
}
function versions(){
 const current=state?.r.active
 const list=releases.map(([code,date,name,description,commit],i)=>
  '<details class="release" '+(i===0?'open':'')+'><summary><b>'+escapeHTML(code)+'</b><span>'+escapeHTML(name)+'</span><time datetime="'+date+'">'+date+'</time></summary>'+
  '<p>'+escapeHTML(description)+(commit?' <a class="link" href="https://github.com/sinper47/ssq-lab/commit/'+commit+'" rel="noopener" target="_blank">查看代码</a>':'')+'</p></details>').join('')
 modal('版本更新记录','<div class="release-meta">平台 '+escapeHTML(releases[0][0])+'　·　正式方案 '+(current?escapeHTML(current):'待核验')+(state?.r.joint&&current!=='J3'?'　·　观察 J3':'')+'</div>'+
  '<div class="shortcuts">'+link('lab/paper.html','阅读研究论文','primary')+link('lab/paper.html#comments','参与讨论','secondary')+'</div>'+
  '<p class="hint">日期为仓库收录日期。实验单独计分，平台更新不会更换正式五注。</p>'+list)
}
function archive(){
 const items=[
  ['#performance','低需求分奖与等权对照','V16.18','五注、50 注研究留档，核对分奖估值与净收益'],
  ['lab/frontier.html#conditional','分奖估计与盈亏','V16.4','核对 1,980 期估计误差、五注与 50 注的模拟净额，下载逐期数据'],
  ['lab/frontier.html','回本上界和高奖覆盖','V16.3','逐档比较最低返还、回本和四等奖及以上覆盖'],
  ['lab/budget.html','注数与净收益对比','V16.2','比较 370 项历史收支、16 蓝复核与独立均匀开奖下的亏损风险'],
  ['lab/time.html','分期研究与 50 注实验','V16.0','六个奖级、13 个时间段、5 至 50 注的奖金与回本对照'],
  ['lab/paper.html','固定五注下的双色球覆盖与预测检验','论文','组合计数、算法推导、逐期复核和读者评论'],
  ['lab/report.html','相似案例与号码置换','V14','市场数据、错位对照与自动切换规则'],
  ['v13/','逐期切换与配对','V13','24 种方案与红蓝球重新配对'],
  ['v12/','双通道实验','V12','常规奖和六红分别跟踪'],
  ['v11/','顺序实验','V11','滚动更新与早期样本复验'],
  ['v11/#v10','联合研究','V10','红蓝组合和重叠控制'],
  ['classic.html#monitor','旧版自动跟踪','V9.6','查看原始五注记录和逐期收支']
 ]
 const tools=[['pick','旧版组合与随机摇号'],['models','策略对比'],['ledger','本机留档'],['data','数据导入与导出'],['stability','稳定性验证'],['v94','历史复验'],['about','全量枚举与说明']]
 return '<section class="panel"><h2>常用工具</h2><div class="shortcuts">'+tools.map(([v,t])=>link('classic.html#'+v,t+icon('open',14),'secondary')).join('')+'</div><p class="hint">旧版工具独立运行，本机留档仍保存在原浏览器。模拟组合不计入正式方案。</p></section>'+
 '<section class="panel"><h2>研究档案</h2><div class="archives">'+items.map(([href,t,v,d])=>link(href,'<div><h3>'+t+' <small>'+v+'</small></h3><p>'+d+'</p></div>'+icon('next',17),'archive')).join('')+'</div></section>'
}
function research(){
 return '<div class="page-title"><h1>研究中心</h1><a href="lab/paper.html" class="secondary">论文与评论</a></div><nav class="tabs" aria-label="研究内容">'+tabs.map(([v,t])=>'<a href="#'+v+'" '+(v===route?'aria-current="page"':'')+'>'+t+'</a>').join('')+'</nav>'+
 (['review94','steady','fusion','performance'].includes(route)?'':'<div class="end wrap">'+link('lab/frontier.html#conditional','分奖估计与盈亏 '+icon('next',16))+link('lab/frontier.html','回本和高奖覆盖 '+icon('next',16))+link('lab/budget.html','5 至 50 注收益对比 '+icon('next',16))+link('lab/time.html','分期验证与 50 注实验 '+icon('next',16))+'</div>')+
 ({research:ongoing,performance:performancePage,fusion:()=>fusionPage({db,state,busy,btn,comma,pct,badge,headRow,empty,link,money,rules,balls,payout}),steady:stabilityPage,review94:reviewPage94,compare:comparison,archive})[route]()
}
function syncInfo(){
 $('sync').disabled=busy
 $('sync-info').textContent=busy?'同步中':saved?'本地快照':err?'同步异常':db?'同步于 '+bj(db.tracking.summary.checkedAt).slice(11):'等待同步'
 $('sync-info').classList.toggle('bad',!!err||saved||!!db&&isOld(db.tracking.summary.checkedAt))
 $('sync-info').title=db?'云端检查时间 '+bj(db.tracking.summary.checkedAt)+'（北京）':''
 const warn=[err,saved?'当前使用上次留档，请联网刷新。':'',db&&isOld(db.tracking.summary.checkedAt)?'云端超过一天未更新，仅展示历史快照。':'',historyErr?'历史数据不完整。':''].filter(Boolean)
 $('warning').innerHTML=warn.length?'<div class="warn">'+warn.join(' ')+btn('retry','重试')+'</div>':''
}
function render(){
 const active=tabs.some(([v])=>v===route)?'research':route
 $('nav').innerHTML=nav.map(([v,t,i])=>'<a href="#'+v+'" '+(active===v?'aria-current="page"':'')+'>'+icon(i,18)+t+'</a>').join('')
 document.title=nav.find(([v])=>v===active)[1]+' · 双色球研究台'
 const previous=document.activeElement?.id,selection=previous==='batch'||previous==='keyword'?$(previous).selectionStart:null
 if(previous==='keyword')query=$('keyword').value
 $('page').innerHTML=({pick:home,history:historyPage,check:checkPage})[route]?.()||research()
 if(selection!==null&&$(previous)){$(previous).focus({preventScroll:true});$(previous).setSelectionRange(selection,selection)}
 syncInfo()
}
// Only a private parent can request page names. A direct visit has no listener,
// telemetry request, visitor ID or analytics storage.
let notifyPage=()=>{}
if(window.parent!==window&&window.isSecureContext){
 const dashboard='a467f13383ff5f5ee507e8c19f3c03d7fd61838707d98f43e9d2c5c845e17ea0'
 window.addEventListener('message',async event=>{
  if(event.source!==window.parent||event.data!=='ssq-private:start'||
    !event.origin.startsWith('https://')||!crypto.subtle)return
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(event.origin))
  if(Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')!==dashboard)return
  let last=''
  notifyPage=()=>{
   if(last===route)return
   last=route
   window.parent.postMessage({type:'ssq-private:view',page:route},event.origin)
  }
  notifyPage()
 })
}
function navigate(){
 const hash=location.hash.slice(1)
 if(hash==='content')return $('content').focus()
 if(['goal','selection','audit','round4','models','lab','optimize','stability','learn','v94','v95','about'].includes(hash)){
  location.replace('classic.html#'+hash);return
 }
 if(hash==='ledger'||hash==='data'){
  source='live';awardFilter='all';checkedOnly=hash==='ledger';query=year='';page=0
  history.replaceState(null,'','#history')
 }
 if($('dialog').open)$('dialog').close()
 route=nav.concat(tabs).some(([v])=>v===hash)?hash:({monitor:'research',home:'pick',ledger:'history',data:'history'})[hash]||'pick'
 render();window.scrollTo(0,0);notifyPage()
}
function save(file,body,type){
 const a=document.createElement('a')
 a.download=file;a.href=URL.createObjectURL(new Blob([body],{type}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function copy(i){
 const q=firstPick()
 if(!q)return
 const text=plain(i==='all'?q:[q[+i]])
 try{await navigator.clipboard.writeText(text);toast(i==='all'?'已复制全部五注':'已复制第 '+(+i+1)+' 注')}
 catch{modal('手动复制号码','<textarea id="manual" readonly rows="6">'+text+'</textarea>');$('manual').select()}
}
function clear(){batch='';inputError='';verified=[];picked={red:[],blue:null}}
function about(){
 modal('数据来源与说明','<p class="hint">工作台可切换低需求研究、等权 D 和正式五注。开奖后按同一注号码核对奖级，不合并候选方案。历史回放不计入正式成绩。</p><p class="hint">开奖和锁定时间按北京时间显示。云端每天检查四次，遇到延迟时可手动刷新。核奖内容只在本机处理。'+rules+'一、二等奖以各期公告为准。无出票或实际兑奖信息，展示金额仅供核对。</p><p class="hint">图表的和值是六个红球之和，跨度是最大与最小红球之差，奇偶比只计算红球。走势图仅描述历史数据。</p><div class="shortcuts">'+[['cloud.json','公开留档'],['https://github.com/sinper47/ssq-lab','代码仓库'],['https://github.com/wangdaodao/DoubleColorBall','开奖数据'],['https://github.com/GuofengZ/lotto-trend','走势数据'],['https://www.zhcw.com/c/2026-01-29/557266.shtml','奖级规则']].map(([u,t])=>'<a class="secondary" target="_blank" rel="noopener" href="'+u+'">'+t+icon('open',14)+'</a>').join('')+'</div>')
}
document.addEventListener('click',e=>{
 if(e.target.closest('a[href="#history"]')){source='live';query=year='';page=0;checkedOnly=false;awardFilter='all';if(route==='history')render()}
 const item=e.target.closest('[data-do]')
 if(!item)return
 const [key,arg]=item.dataset.do.split('-')
 switch(key){
 case 'portfolio':
  if(!['d','low','live'].includes(arg))return
  choice=arg;if(arg!=='live')perfModel=arg
  compareLast=false;render();document.querySelector('[data-do="portfolio-'+arg+'"]')?.focus({preventScroll:true});return
 case 'lowfile':return lowFile(+arg)
 case 'lowreceipt':return lowReceipt()
 case 'perfmodel':
  if(['low','d'].includes(arg)){perfModel=arg;render();document.querySelector('[data-do="perfmodel-'+arg+'"]')?.focus({preventScroll:true})}return
 case 'perfsize':
  if([5,50].includes(+arg)){perfBudget=+arg;render();document.querySelector('[data-do="perfsize-'+arg+'"]')?.focus({preventScroll:true})}return
 case 'dfile':return dFile(+arg)
 case 'dreceipt':return dReceipt()
 case 'budget167':case 'period167':return selectFusion(key,arg,render)
 case 'comparelast':
  compareLast=!compareLast;render();document.querySelector('[data-do="comparelast"]')?.focus({preventScroll:true});return
 case 'range166':
  if(arg==='all'||arg==='recent'){stabilityWindow=arg;render();document.querySelector('[data-do="range166-'+arg+'"]')?.focus({preventScroll:true})}return
 case 'sync':return sync(true)
 case 'retry':if(historyErr)loadHistory();return sync(true)
 case 'theme':
  document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark'
  try{localStorage.setItem('ssq-theme',document.documentElement.dataset.theme)}catch{}
  return theme()
 case 'versions':return versions()
 case 'about':return about()
 case 'close':return $('dialog').close()
 case 'trend':see=arg;$('chart').innerHTML=chart();document.querySelector('[data-do="trend-'+arg+'"]').focus({preventScroll:true});return
 case 'copy':return copy(arg)
 case 'detail':return detail(arg)
 case 'seal':return receipt()
 case 'download':return save('SSQ-'+state.current.target+'.json',JSON.stringify(state.current,null,2),'application/json')
 case 'against':checkIssue=arg;$('dialog').close();location.hash='check';return
 case 'clear':clear();return render()
 case 'red':case 'blue':return choose(key,+arg)
 case 'reference':{
  const nodes=['joint-explain','joint-odds'],open=nodes.filter(id=>$(id)?.open)
  compareWith=+arg
  $('joint-study').outerHTML=jointStudy()
  for(const id of open)$(id).open=true
  document.querySelector('[data-do="reference-'+arg+'"]').focus({preventScroll:true})
  return
 }
 case 'period':period=arg;return render()
 case 'source':return changeSource(arg)
 case 'csv':return exportRows()
 case 'reset':$('keyword').value='';query=year='';page=0;checkedOnly=false;awardFilter='all';return render()
 case 'prev':case 'next':page+=key==='prev'?-1:1;render();window.scrollTo(0,0);return
 }
})
document.addEventListener('change',e=>{
 const v=e.target.value
 if(e.target.id==='days'){days=+v;$('chart').innerHTML=chart()}
 if(e.target.id==='against'){checkIssue=v;render()}
 if(['year','has-lock','award-filter'].includes(e.target.id)){
  query=$('keyword').value.trim();year=$('year').value;awardFilter=$('award-filter').value;checkedOnly=!!$('has-lock')?.checked;page=0;render()
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='batch'){
  batch=e.target.value;inputError='';verified=[];picked={red:[],blue:null}
  $('input-error').textContent=''
  $('checked').innerHTML=empty('输入完成后点击「核验号码」。')
  document.querySelectorAll('.grid-balls button[aria-pressed=true]').forEach(b=>b.setAttribute('aria-pressed','false'))
  document.querySelectorAll('.check-grid .block-title span').forEach((el,i)=>el.textContent=i?'0 / 1':'0 / 6')
 }
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='filter'){query=$('keyword').value.trim();page=0;render()}
 if(e.target.id==='check-form')validate()
})
document.addEventListener('pointermove',e=>{
 const rect=$('plot')?.getBoundingClientRect(),tip=$('tip')
 if(!rect||!tip)return
 if(!e.target.closest('#plot')){tip.hidden=true;return}
 const p=Math.min(1,Math.max(0,((e.clientX-rect.left)/rect.width*400-31)/350))
 const n=+$('plot').dataset.count,d=rows[n-1-Math.round(p*(n-1))]
 tip.textContent=d.code+' 期 · '+(see==='sum'?'和值 '+sum(d):'跨度 '+span(d))
 tip.style.left=Math.max(75,Math.min(rect.width-75,e.clientX-rect.left))+'px';tip.hidden=false
})
$('dialog').addEventListener('click',e=>{
 const box=$('dialog').getBoundingClientRect()
 if(e.target===$('dialog')&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))$('dialog').close()
})
async function get(url){
 const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12500)})
 if(!res.ok)throw Error('读取失败')
 return res.json()
}
function rebuild(){rows=SSQ.merge(recent.length?earlier:[],recent,cloudRows)}
async function apply(newDB,local=false){
 if(db&&Date.parse(newDB.tracking.summary.checkedAt)<Date.parse(db.tracking.summary.checkedAt))return false
 const list=SSQ.merge(newDB.draws)
 if(!list.length||!Number.isFinite(Date.parse(newDB.tracking?.summary?.checkedAt)))throw Error()
 let next=null
 try{next=await SSQ.verify(newDB,LAB14.lock,C2.lock)}catch{}
 let board=null
 if(next)try{board=await PerformanceBoard.verify(newDB,next,SSQ,Fusion,PerformanceData)}catch{}
 let low=null
 if(next)try{low=await DemandBoard.verify(newDB,next,SSQ,DemandData)}catch{}
 demandTrack=low
 performanceTrack=board
 rows=SSQ.merge(recent.length?earlier:[],recent,list)
 cloudRows=list;state=next;db=newDB;saved=local;awards=new WeakMap()
 err=next?'':'正式留档尚未通过核验，暂不展示五注。'
 if(!local&&next)try{localStorage.setItem('ssq-workspace',JSON.stringify(db))}catch{}
 return true
}
async function sync(manual=false){
 if(busy)return
 busy=true;syncInfo()
 const prev=db?.release13?.next
 const raw='https://raw.githubusercontent.com/sinper47/ssq-lab/main/cloud.json'
 const candidates=location.protocol==='file:'?[raw]:['cloud.json',raw]
 let fresh=false
 for(const url of candidates){
  try{
   const incoming=await get(url+'?v='+(manual?Date.now():Math.floor(Date.now()/300000)))
   if(await apply(incoming))fresh=true
   if(state&&fresh){render();if(!manual&&Date.now()-Date.parse(db.tracking.summary.checkedAt)<9*3600000)break}
  }catch{}
 }
 if(!fresh){
  if(!db)try{await apply(JSON.parse(localStorage.getItem('ssq-workspace')),true)}catch{}
  if(!saved)err='云端暂时无法同步。'
 }
 busy=false
 if(prev&&prev!==state?.current?.target&&$('dialog').open)$('dialog').close()
 render();if(manual)toast(err||saved?'请检查数据状态':'云端留档已更新')
}
async function loadHistory(){
 historyErr=false
 await Promise.all(['research/data/draws.json','research/direction/早期样本.json'].map(async (url,i)=>{
  try{
   const data=await get(url)
   const checked=SSQ.merge(data)
   SSQ.merge(checked,cloudRows,earlier,recent)
   if(i)earlier=checked;else recent=checked
   rebuild()
   if(!i&&route==='pick'&&db)render()
  }catch{historyErr=true}
 }))
 readyPast=!historyErr;render()
}
$('sync').innerHTML=icon('sync',18)
theme();busy=true;navigate();busy=false;sync();loadHistory();loadPrices()
window.addEventListener('hashchange',navigate)
setInterval(()=>{if(!document.hidden)sync()},1800000)
})()
