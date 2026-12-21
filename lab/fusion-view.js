'use strict'
let fusionSize=5,fusionWindow='all'
function selectFusion(key,value,render){
 if(key==='budget167'&&[5,50].includes(+value))fusionSize=+value
 else if(key==='period167'&&['all','recent',...FusionResults.blocks.map((_,i)=>String(i))].includes(value))fusionWindow=value
 else return
 render()
 document.querySelector('[data-do="'+key+'-'+value+'"]')?.focus({preventScroll:true})
}
function fusionPage({db,state,busy,btn,comma,pct,badge,headRow,empty,link,money,rules,balls,payout}){
 const {lock,blocks,all,recent,risk}=FusionResults,n=fusionSize,base=n===5?'V9.4':'D50'
 const slice=fusionWindow==='all'?all:fusionWindow==='recent'?recent:blocks[+fusionWindow]
 const set=slice[n],d=set.dynamic,b=set.base,shapes=risk[n],chosen=shapes.find(x=>x.key===Fusion.primary(n))
 const names={base,dynamic:'动态融合',equal:'同型等权',fixed:'同型置换',even:'动态均分'}
 const label=n===5?'2 + 2 + 1':'20 + 15 × 2'
 const N=17721088
 const rate=(v,k=2)=>(100*v).toFixed(k)+'%'
 const diff=x=>(x>0?'+':'')+money(x)
 const sel=(action,entries,active)=>'<div class="seg">'+entries.map(([k,title])=>btn(action+'-'+k,title,'','aria-pressed="'+(k===active)+'"')).join('')+'</div>'
 const table=(h,rows)=>'<div class="scroll" tabindex="0"><table>'+headRow(h)+'<tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const cards=data=>'<div class="stable-cards">'+data.map(([k,v,s])=>'<div><span>'+k+'</span><strong>'+v+'</strong><span>'+s+'</span></div>').join('')+'</div>'
 const mainRows=Object.entries(names).map(([k,title])=>{
  const t=set[k]
  return [title,t.hit,t.paid+' · '+pct(t.paid,t.n),t.profit,t.longest,t.five,t.first,t.second,t.third,t.top4,money(t.gross),money(t.net),money(t.drawdown)]
 })
 const changes=blocks.map(x=>x[n].dynamic.net-x[n].base.net),max=Math.max(...changes.map(Math.abs))
 const group=changes.map((x,i)=>{
  const title=blocks[i].start+' 至 '+blocks[i].end+'，净额差 '+diff(x)
  return btn('period167-'+i,'<span><i style="height:'+Math.max(1,48*Math.abs(x)/max)+'%"></i></span><b>'+(i+1)+'</b>',x>=0?'gain':'loss',
   'aria-label="'+title+'" title="'+title+'" aria-pressed="'+(fusionWindow===String(i))+'"')
 }).join('')
 const structure=x=>n===5?x.counts.join('+'):({even:'均分 16 蓝',floor10:'最低 10 元',floor5:'最低 5 元',cover:'20+20+10×1',surplus:'21+21+8×1'})[x.key]
 const rows=shapes.map(x=>[(x.key===chosen.key?'✓ ':'')+structure(x),money(x.floor),pct(x.hit,N),pct(x.paid,N),pct(x.profit,N),rate(x.run),
  rate(x.lo,n===5?4:6)+' ～ '+rate(x.hi,4)])
 const doc='https://github.com/sinper47/ssq-lab/blob/main/lab/fusion.md'
 let live=empty(busy?'正在核验原始留档…':'暂时没有核验通过的前瞻记录。')
 if(state)try{
  const {pairs,pending}=fusionTrack(db,state,SSQ,Fusion,lock)
  const values=['base','dynamic','equal'].map(k=>{
   const list=pairs.map(t=>t[n][k]),a=SSQ.balance(list),count=f=>list.filter(f).length
   return [names[k],count(t=>t.won),a.pending?'待核实':count(t=>t.net>=0),a.pending?'待核实':count(t=>t.net>0),
    count(t=>t.five),count(t=>t.counts[1]),count(t=>t.counts[2]),money(a.stake),payout(a),money(a.net)]
  })
  live='<p>从第 '+lock.start+' 期开始 · 已结算 '+pairs.length+' / 180 期。'+(n===50?'D50 对照按原算法从同期五注单独派生。':'正式方案独立计分。')+'</p>'+
   (pairs.length?table(['方案','中奖期','回本期','盈利期','至少五红','一等','二等','票面','奖金','净额'],values):'<p class="hint">首期尚未结算。历史回放不计入 180 期。</p>')+
   (pending?'<details class="stable-pending"><summary>第 '+pending.code+' 期 · '+n+' 注模拟与模型权重</summary><p>均匀模型的权重用于概率校验，其他模型按加权排名分配号码。</p>'+
   table(Fusion.ids.map(x=>x==='uniform'?'均匀':x),[pending.w.map(x=>pct(x,pending.w.reduce((a,b)=>a+b,0)))])+
   '<div class="fusion-picks">'+pending.tickets[n].dynamic.map(t=>balls(t)).join('')+'</div></details>':'')+
   (pairs.length?'<details><summary>逐期奖金</summary>'+table(['期号',base,'动态融合','同型等权'],pairs.slice().reverse().map(t=>[t.code,...['base','dynamic','equal'].map(k=>payout(t[n][k]))]))+'</details>':'')
 }catch{live=empty('融合实验的封存或期号核验未通过，已暂停展示。')}
 return '<section class="panel review94 steady fusion"><div class="spread wrap"><h2>动态融合与累计回本</h2>'+
  sel('budget167',[[5,'5 注 · 10 元'],[50,'50 注 · 100 元']],n)+'</div>'+
  '<p>理论推算 · 每期蓝球分配 '+label+'，连续 180 期票面 '+money(360*n)+'。</p>'+
  cards([['单期回本率',pct(chosen.paid,N),'含刚好持平'],['180 期累计回本',rate(chosen.lo,n===5?2:6)+' ～ '+rate(chosen.hi),'浮动奖金上下界'],['出现至少 30 连亏',rate(chosen.run),'在 180 期内至少一次']])+
  '<p class="hint">假设各期独立均匀，常规一、二等奖超过单期票面。累计下界将浮动奖金按零计，上界假设中一次一等奖或二等奖就能覆盖全部票面。换号与模型权重不改变固定票型的理论分布。</p>'+
  '<details><summary>比较 '+shapes.length+' 种配蓝结构与高奖覆盖</summary><p>✓ 为预先选定的结构。'+(n===5?'至少使用 3 个蓝球。':'要求最低返还 10 元。')+'单期最低奖金与回本含义不同。</p>'+
  table(['结构','最低奖金','中奖率','回本率','盈利率','30 连亏','累计回本区间'],rows)+
  '<p>共 '+comma(N)+' 种等可能结果。各结构均覆盖一等奖 '+chosen.first+' 种、二等奖 '+chosen.second+' 种、三等及以上 '+comma(chosen.top3)+' 种、四等及以上 '+comma(chosen.top4)+' 种，同预算达到覆盖上限。</p></details></section>'+
  '<section class="panel review94 steady fusion"><div class="spread wrap"><h2>同期历史对照</h2>'+sel('period167',[['all','全部 2,340 期'],['recent','末 360 期']],fusionWindow)+'</div>'+
  '<p>动态融合相对 '+base+' 的净额差 · 13 段中有 '+changes.filter(x=>x>0).length+' 段较高，但动态融合没有一段实现累计盈利。点击图柱查看对应的 180 期。</p>'+
  '<div class="fusion-bars" role="group" aria-label="13 段历史净额差">'+group+'</div>'+
  '<div class="spread fusion-dates"><span>'+all.start+'</span><span>上方净额较高 · 下方较低</span><span>'+all.end+'</span></div>'+
  '<h3>'+slice.start+' 至 '+slice.end+' · 各组票面 '+money(d.cost)+'</h3>'+
  cards([['净额差',diff(d.net-b.net),'动态融合减去 '+base],['回本期数',b.paid+' → '+d.paid,base+' 到动态融合'],['最长连亏',b.longest+' → '+d.longest,'单位为期']])+
  '<p>本段动态融合净额 '+money(d.net)+'，与相同票型的等权方案相差 '+diff(d.net-set.equal.net)+'。去掉动态融合与原方案差距最大的一期（'+set.sensitivity.issue+'），动态融合相对 '+base+' 的净额差为 '+diff(set.sensitivity.others)+'。</p>'+
  '<span class="swipe-note">左右滑动查看高奖、净额及最大回撤</span>'+
  table(['方案','中奖期','回本期 · 比例','盈利期','最长连亏','至少五红','一等','二等','三等','四等以上','奖金','净额','最大回撤'],mainRows)+
  '<p class="hint">相对均匀开奖的累计对数得分越高越好，均匀基线为 0。本段动态融合 '+slice.log.toFixed(2)+'，等权 '+slice.equal.toFixed(2)+'。全段未超过均匀基线，保留 V9.4。'+rules+'</p></section>'+
  '<section class="panel review94 steady fusion"><div class="spread wrap"><h2>180 期独立跟踪</h2>'+badge('模拟 · '+n+' 注')+'</div>'+live+
  '<div class="shortcuts">'+link(doc,'研究方法与结论','secondary')+link('lab/fusion-history.csv','下载逐期 CSV','secondary')+link('lab/fusion-lock.json','首期留档','secondary')+'</div></section>'
}
