const R11=/*REPLICATION*/,T11=/*LAYOUT*/,V11=/*REPORT*/,A11=/*AUDIT*/,L11=/*LOCK*/,C11=/*SMALL*/,X11=/*MIX*/
let r11='all',focus11='X',lens11='hit'
function range11(k){r11=k;paint()}
function pick11(k){focus11=k;paint()}
function metric11(k){lens11=k;paint()}
function score11(draw){
 if(!draw)return null
 if(!valid(draw)||draw.code!==L11.forecast.code||X11.target!==draw.code||C11.target!==draw.code||X11.V95!==V10F.groups[1]||X11.original!==V10F.originalHash)throw Error()
 const x=L11.forecast,old=monUnpack(X11.V95).map(t=>[t.red,t.blue]),judge=t=>orderResearch().measure(t,draw.red,draw.blue)
 return {core:judge(T11.frozen.core),hybrid:judge(T11.frozen.hybrid),O1:judge(x.tickets),V95:judge(old),X1:judge(x.take?x.tickets:old),range:+(draw.red.every(i=>C11.r.includes(i))&&C11.b.includes(draw.blue))}
}
function export11(){save('V11-研究与核验.json',{report:V11,replication:R11,layout:T11,audit:A11,O1:L11,C1:C11,X1:X11,score:score11(rows.find(t=>t.code===L11.forecast.code))})}
function forward11(){
 const f=L11.forecast,d=rows.find(x=>x.code===f.code),value=n=>n?'命中':'未中'
 let text='第 '+f.code+' 期等待开奖。'
 if(d){
  try{
    const s=score11(d)
    text='第 '+f.code+' 期已按本机开奖库核对。'+table(['方案','常规奖','一等奖'],['V95','O1','X1','core','hybrid'].map((k,i)=>tr([['V9.5','V11','高分切换','五注集中','两注集中、三注分散'][i],value(s[k].hit),value(s[k].jack)])))+'12 红 5 蓝范围'+(s.range?'保留了':'未保留')+'完整号码。'
  }catch{ text='本机开奖与封存信息无法核对，暂停计分。' }
 }
 return card('独立核验 · 第 '+f.code+' 期','<div class="note">'+text+'</div><p class="top">仅使用第 '+L11.through+' 期及以前的资料。强度 '+f.strength.toFixed(4)+'，门槛 '+f.threshold.toFixed(4)+'。'+(f.take?'达到高分条件，切换到 V11。':'未达到高分条件，切换实验沿用 V9.5。')+'12 红 5 蓝每期都核验，不受高分条件限制。</p><p class="line mt">本页只封存这一期，更新开奖库后核对。后续需另取真实出球顺序，未提前记录的期次不补算为前瞻。</p><p class="links11"><a href="o1.json" download>五注记录 ↓</a><a href="x1.json" download>切换规则 ↓</a><a href="c1.json" download>小范围记录 ↓</a></p>','<button onclick="export11()">导出核验</button>','mt')
}
function replication11(){
 const a=R11.normal,u=V11.groups.all
 const row=(name,n,v,x,c)=>tr([name,n.toLocaleString('zh-CN'),v+' · '+pct(v/n),x+' · '+pct(x/n),(x>v?'+':'')+(x-v),c])
 return card('跨时段复核 · 两段互不重叠的历史',
  table(['固定区间','期数','V9.5 中常规奖','切换后中常规奖','净变化','12 红 5 蓝完整保留'],[
    row('2016147 – 2026144',u.n,u.s['95'].hit,u.s.X.hit,u.pools.at(-1)[2]),
    row(a.from+' – '+a.to,a.n,a.base,a.x,a.c1)])+
  '<p class="top">早期复核中，切换新增 '+a.gain+' 期，丢失 '+a.loss+' 期。两段都没有中一等奖。筛选范围在早期完整保留 0 次，按公平概率出现 0 次的机会约为 72.60%。暂时保留原主方案。</p>'+
  '<details class="top"><summary>展开早期复核的逐年结果</summary>'+
  table(['研究年度','期数','高分期','V9.5','切换后','净变化'],R11.years.map(y=>tr([y.year,y.n,y.high,y.base,y.x,(y.delta>0?'+':'')+y.delta])))+
  '<p class="top">研究年度按原规则于 12 月 13 日后切换。复核只平移离线对照引擎的计分起点，旧资料参与过历史建模。<a href="replication.csv" download>下载复核明细 ↓</a></p></details>',
  '<span class="badge">R1 · 固定对照</span>','mt')
}
function v11page(){
 const g=V11.groups[r11],n=g.n,s=g.s,all=V11.groups.all,focus=s[focus11],count=x=>x.toLocaleString('zh-CN')
 const menus=seg([['all','全部'],['early','前 741 期'],['late','后 755 期'],['pick','高分期'],['skip','其余期'],['first','首 180 次高分'],['later','其后高分'],['last','最近 180 期']],r11,'range11')
 const head='<div class="spread wrap mb"><div><h2>出球顺序能改善五注命中吗？</h2><p class="sub">历史回放　'+g.start+' – '+g.end+'　·　共 '+count(n)+' 期　·　每期五注，常规奖不计福运奖与临时派奖</p></div>'+menus+'</div>'
 const tiles='<div class="grid four">'+stat('V9.5 对照',pct(s['95'].hit/n),s['95'].hit+' / '+count(n)+' 期','var(--sky)','check')+stat('V11 单独使用',pct(s.main.hit/n),s.main.hit+' 期命中 · '+g.selected+' 期高分','var(--violet)','flow')+stat('高分切换 · 探索',pct(s.X.hit/n),s.X.hit+' 期命中 · 较 V9.5 '+(s.X.hit>=s['95'].hit?'+':'')+(s.X.hit-s['95'].hit)+' 期','var(--mint)','chart')+stat('切换方案一等奖',s.X.jack+' 期','公平开奖下约 1 / 354 万每期','var(--gold)','target')+'</div>'
 const methods=['94','95','main','X','Y','B','no','pos','masked']
 const tags=seg([['hit','常规奖'],['blue','中蓝'],['p3','≥3 红＋蓝'],['p4','≥4 红＋蓝'],['jack','一等奖']],lens11,'metric11')
 const mx=lens11==='hit'?Math.ceil(n*.6):Math.max(1,...methods.map(k=>s[k][lens11]))
 const bars=methods.map(k=>'<button class="row10 cmp11 '+(k===focus11?'sel10':'')+'" aria-pressed="'+(k===focus11)+'" onclick="pick11(\''+k+'\')"><span>'+V11.names[k]+'</span><span class="bg10"><i style="background:var(--'+(k===focus11?'mint':'sky')+');width:'+Math.min(100,100*s[k][lens11]/mx)+'%"></i></span><b>'+s[k][lens11]+'</b></button>').join('')
 const graph=card('同一批期次 · 命中期数',bars+'<p class="line mt">选择一行查看表现。'+(lens11==='hit'?'满格为 60% 目标，当前区间需 '+g.goal+' 期。':'满格为本列最高计数，所有结果均按期统计。')+'</p>',tags)
 const delta=g.paired.X,o=g.oracle['94+95+main']
 const detail=card(V11.names[focus11],'<div class="note"><b class="green">常规奖 '+pct(focus.hit/n)+'</b>　·　中蓝 '+focus.blue+' 期　·　至少四红 '+focus.r4+' 期　·　六红 '+focus.r6+' 期　·　一等奖 '+focus.jack+' 期</div><h3 class="top">切换策略增加了多少期？</h3><p>高分期用 V11，其余期沿用 V9.5。切换后新增 '+delta[0]+' 期，同时丢掉 '+delta[1]+' 期。该规则在查看历史结果后提出。</p><h3 class="top">如果每期都能选对方案</h3><p>假设开奖后从 V9.4、V9.5 和 V11 整套三选一，当前区间最多命中 <b>'+o+' / '+count(n)+' 期（'+pct(o/n)+'）</b>。'+(g.goal>o?'离 60% 还差 '+(g.goal-o)+' 期。':'')+'这是本段的事后上限，不能当作预测成绩。</p><p class="line mt">全段切换比 V9.5 多 12 期。前 741 期少 1 期，后 755 期多 13 期，最近 180 期少 4 期。早期 1,228 期另少 20 期。保留原主方案。</p>')
 const small=g.pools.at(-1)
 const pool=card('一等奖研究 · 缩小范围后还剩几期？',table(['模型排名范围','组合数','完整保留','随机期望','五注一等奖'],g.pools.map(([r,b,k,t],i)=>tr([r+' 红＋'+b+' 蓝',count([1076768,672980,193800,40040,4620][i]),k+' 期',t.toFixed(2)+' 期','—'],i===4?'chosen':'' )).concat([tr(['V11 实际五注','5',s.main.jack+' 期',(n*V11.jack).toFixed(5)+' 期',s.main.jack+' 期'])]))+'<p class="top">在当前区间，最小范围完整保留 '+small[2]+' 期。即使保留全部开奖号码，4,620 种组合仍需缩至 5 注。V11 五注从 24 红 8 蓝范围生成。缩小范围只作诊断。</p>','','mt')
 const shapes=T11.totals[r11]
 const comparison=card('五注布局 · 能兼顾两种目标吗？',table(['布局','公平开奖常规奖概率','常规奖命中','至少四红','同注 ≥4 红＋蓝','一等奖'],[['五注集中',T11.spec.probability,shapes.core],['两注集中、三注分散',V11.win,shapes.hybrid],['V9.5 对照',V11.win,s['95']]].map(([label,prob,z])=>tr([label,pct(prob,4),z.hit+' 期 · '+pct(z.hit/n),z.r4,z.p4,z.jack])))+'<p class="top">检查 1,148,392 个按行列排序的布局后，五注都在 12 红范围内时，至少四红的覆盖最多为 25,954 种红球结果。移出三注、让五组红球互不相交，可以恢复至 27,140 种。两版都用排名前五的蓝球，公平开奖下一等奖概率相同。</p><p class="line mt">两种布局均为历史探索。<a href="layout.csv" download>下载逐期布局 ↓</a></p>','','mt')
 const evidence=card('三次完整保留 · 全 1,496 期',table(['期号','红球排名','蓝球排名','五注最多中红','常规奖'],A11.examples.map(t=>tr([t.code,t.redRanks.join(' · '),t.blueRank,t.maxRed,t.hit?'中':'未中'])))+'<p class="top">三期都未达到高分门槛。屏蔽两份档案有分歧的顺序后，三期仍然保留。完全移除顺序后，同样大小的范围另有 2 期保留。</p>')
 const sensitivity=card('范围选择怎样影响结论？','<p>对同一历史打乱出球顺序 9,999 次，同时检查表中五种范围，校正后 p = '+A11.family.toFixed(4)+'。</p><p class="top">另外模拟 10 万份公平开奖历史，允许检查 6 至 24 红、1 至 8 蓝共 152 种范围。至少出现一次同等或更小单项 p 值的比例为 <b>'+pct(A11.grid.wide/A11.grid.n)+'</b>。</p><p class="line mt">两项检验的假设和搜索范围不同。样本已反复使用，三例只作为后续验证线索。</p>')
 const tests=card('预先写下的四项检验 · 固定区间',table(['区间','指标','实测','均匀基准','通过至少需','校正后 p'],V11.tests.map(v=>tr([v.segment==='all'?'全 1,496 期':'首 180 次高分',v.k==='hit'?'常规奖':'24 红 8 蓝完整保留',v.v+' / '+v.n,pct(v.k==='hit'?V11.win:V11.keep),v.cutoff+' 期',v.adjusted.toFixed(4)])))+'<p class="top">四项均未通过。高分指强度超过此前 360 期的第 75 百分位。全段标出 377 期，命中 127 期。若跳过其他期，命中期仅占全部期次的 '+pct(127/1496)+'。</p><details class="top"><summary>展开顺序检验和数据核对</summary><p>每期只使用此前已开的号码及其顺序。按上期与更早各期的红球重合度和相同出球位置计分，用对应的下一期号码累计。999 次期内打乱后，24 红 8 蓝完整保留的校正 p = 0.276，池内均匀排列的常规奖条件均值校正 p = 0.060。排列平均值 34.26% 与实测五注命中率 31.89% 分开记录。</p><p>3,541 期红蓝号码与项目档案一致。另两份顺序档案重叠 3,540 期，分歧 21 期。屏蔽其位置特征后，全段完整保留从 103 期变为 100 期。</p></details><div class="links11"><a href="v11.csv" download>逐期复核 ↓</a><a href="disputes.csv" download>分歧清单 ↓</a><a href="method.md" download>研究说明 ↓</a><a href="#v10">V10 联合研究</a><a href="#monitor">自动跟踪</a></div>','','mt')
 return '<div class="vten eleven">'+head+tiles+'<div class="grid equal mt">'+graph+detail+'</div>'+replication11()+pool+comparison+'<div class="grid equal mt">'+evidence+sensitivity+'</div>'+tests+forward11()+'</div>'
}
