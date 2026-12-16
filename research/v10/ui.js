const V10R=/*RESULTS*/,V10F=/*FROZEN*/,V10C=/*CLOUD*/
let range10='all',metric10='h',arm10=4
function v10range(v){range10=v;paint()}
function v10metric(v){metric10=v;paint()}
function v10arm(v){arm10=Number(v);paint()}
function v10pack(a){return a.map(t=>t.red.concat(t.blue).map(pad).join('')).join('')}
function v10future(list,c){
 const model=model10(),base=V10F.target,summary=c?.tracking?.summary
 if(c?.frozen?.protocol!=='F96-1'||summary?.protocol!=='F96-1'||JSON.stringify(c.tracking.labels)!==JSON.stringify(monNames))throw Error()
 const locks=c.frozen.locks.filter(l=>l.target>=base)
 const map=new Map(locks.map(l=>[l.target,l]))
 if(map.size!==locks.length||!map.has(base))throw Error()
 const totals=model.names.map(()=>({h:0,p3:0,p4:0,j:0})),history=[]
 const first=list.findIndex(d=>d.code===V10F.source)
 if(first<0)throw Error()
 for(let i=0;i<=first;i++)model.update(list[i])
 let stage=null,gaps=0
 for(let i=first+1;i<=list.length;i++){
   const draw=list[i],prior=list[i-1],target=draw?.code||upcoming(prior).target,l=map.get(target)
   const rec=c.tracking.series.find(v=>v.code===target)
   if(!l||l.source!==prior.code||l.groups.length!==28||l.expected!==upcoming(prior).expected||
      !(Date.parse(l.time)<Date.parse((draw?.date||l.expected)+'T19:55:00+08:00'))||
      (!draw&&summary.pending!==target)||(draw&&!rec)){
      if(draw){gaps++;model.update(draw)}
      continue
   }
   const pred=model.predict(l.groups.map(monUnpack))
   if(target===base&&(l.hash!==V10F.originalHash||JSON.stringify(pred.arms.map(v10pack))!==JSON.stringify(V10F.groups)))throw Error()
   if(!draw){stage={target,groups:pred.arms.map(v10pack)};break}
   const ev=model.evaluate(pred,draw)
   if(ev.metrics[0].h!==rec.scores[0][0]||ev.metrics[1].h!==rec.scores[1][0])throw Error()
   ev.metrics.forEach((m,j)=>{for(const k in totals[j])totals[j][k]+=m[k]})
   history.push({target,metrics:ev.metrics,groups:pred.arms.map(v10pack)})
   model.update(draw)
 }
 return {stage,totals,history,gaps}
}
function v10export(){let v=null;try{v=v10future(rows,cloud)}catch{}save('V10-F10-1.json',{history:V10R,record:V10F,derived:v})}
function v10page(){
 const d=V10R[range10],a=d.stats,sel=a[arm10],main=a[0]
 const menus=seg([['all','全部'],['early','前 741 期'],['late','后 755 期'],['recent','近 453 期'],['last','近 180 期']],range10,'v10range')
 const tags=seg([['h','常规奖'],['p3','≥3 红＋蓝'],['p4','≥4 红＋蓝'],['j','一等奖']],metric10,'v10metric')
 const select='<select aria-label="选择研究方案" onchange="v10arm(this.value)">'+a.map((x,i)=>'<option value="'+i+'" '+(i===arm10?'selected':'')+'>'+x.name+'</option>').join('')+'</select>'
 const head='<div class="spread wrap mb"><div><h2>同样五注，哪一步有用？</h2><p>历史回放　'+d.from+' – '+d.to+'　·　每期 10 元　·　不计福运奖与派奖</p></div>'+menus+'</div>'
 const tiles='<div class="grid four">'+stat('V9.4 主方案',pct(main.h/d.n),main.h+' / '+d.n+' 期','var(--sky)','check')+stat(sel.name,pct(sel.h/d.n),'较主方案 '+(sel.h-main.h>0?'+':'')+(sel.h-main.h)+' 期','var(--mint)','flow')+stat('同注至少四红中蓝',sel.p4+' 期','主方案 '+main.p4+' 期','var(--gold)','target')+stat('一等奖',sel.j+' 期','五注约 354 万分之一','var(--red)','star')+'</div>'
 const mx=Math.max(...a.map(x=>x[metric10]),1)
 const chart=a.map((x,i)=>'<button class="row10 '+(i===arm10?'sel10':'')+'" onclick="v10arm('+i+')" aria-pressed="'+(i===arm10)+'"><span>'+x.name+'</span><span class="bg10"><i style="width:'+pct(x[metric10]/mx,4)+';background:'+(i===arm10?'var(--mint)':i===0?'var(--sky)':'#667599')+'"></i></span><b>'+x[metric10]+'</b></button>').join('')
 const graph=card('各方案命中期数','<div class="bar10">'+chart+'</div><p class="top">按行选择方案。每项按期计数，横条以当前指标最高值为满格。</p>',tags)
 const note=card('研究结论','<div class="note"><b class="green">保留 V9.4 主方案</b><p>全段 1,496 期中，仅重配保持了全部常规奖命中。至少四红同时中蓝从 1 期增加到 4 期。公平开奖下，出现至少 4 期的概率约 19.87%，样本尚不足以确认优势。</p></div><p class="mt">蓝球降重的前段多中 18 期，后段少中 17 期。联合搜索全段少中 11 期。没有发现可复现的头奖优势。</p><div class="line mt"><h3>'+sel.name+'</h3><p>在当前区间相对主方案新增 '+sel.more+' 期，失去 '+sel.less+' 期。中蓝 '+sel.b+' 期，仅红球命中 '+(sel.h-sel.b)+' 期。</p></div>',select)
 let live=''
 try{
  const v=v10future(rows,cloud),s=v.stage,n=v.history.length
  const group=s?monUnpack(s.groups[arm10]):null
  live=card('前瞻核验 · F10-1','<p>从 2026145 期起，单独核验 '+n+' 期，缺记录 '+v.gaps+' 期。'+(s?'第 '+s.target+' 期等待开奖。':'暂无可核验的下期记录。')+(archiveStale?'　当前保留上次快照，未取得更新的云端留档。':'')+'</p>'+
  (n?table(['方案','常规奖','≥3 红＋蓝','≥4 红＋蓝','一等奖'],v.totals.map((x,i)=>tr([a[i].name,x.h,x.p3,x.p4,x.j],i===arm10?'chosen':''))):'')+
  (group?'<details class="top"><summary>查看 '+sel.name+' 的五组实验记录</summary>'+ticketList(group,null)+'</details>':'')+
  '<p class="line mt">第 2026145 期已单独固定。后续按 F96-1 的开奖前留档和此前开奖推算，和历史回放分开。未取得对应留档则跳过。页面打开时同步，未另建后台任务。</p>','<button onclick="v10export()">导出核验</button>','mt')
 }catch{live=card('前瞻核验','<p>留档不可用或与固定版本不符，已暂停 V10 计分。</p>','','mt')}
 const scores=card('一等奖专项与分层核验',table(['方案','常规奖','命中率','中蓝','≥4 红','≥5 红','6 红','≥3 红＋蓝','≥4 红＋蓝','≥5 红＋蓝','6＋1'],a.map((x,i)=>tr([x.name,x.h,pct(x.h/d.n),x.b,x.r4,x.r5,x.r6,x.p3,x.p4,x.p5,x.j],arm10===i?'chosen':'')))+'<p class="top">“＋蓝”要求同一注同时命中。蓝球和红球分别命中不能拼为一等奖。当前分段，假设红球均匀时，C、D 共用的条件蓝球模型对均匀基准的完整组合对数似然比为 '+d.ll.toFixed(3)+'，均匀模型为 0。</p>','<a href="replay.csv" download>逐期 CSV</a>','mt')
 const method=card('实验设计','<p>A 对 22 套候选五蓝集合去重，再按两两重叠降低相似票权。当前区间平均保留 '+d.unique.toFixed(2)+' 套。B 保留 V9.4 红球和蓝球集合，按历史红蓝关联遍历 120 种配对。C 同时执行降重和配对。D 进一步对每组至多更换一个红球，再重配一次。</p><p class="top">四组实验与三组对照都使用五个不同蓝球，每两注最多共享一个红球。公平独立开奖下，常规奖概率均为 32.9347%，一等奖均为 5 / 17,721,088。历史数据已在往期研究中使用，后段仅作时间稳定性检查。</p><p class="top">新方案独立于原站的自动跟踪。原组合中心默认“自适应分散”，与主方案不同。<a href="#monitor">查看 V9.6 留档</a>　<a href="lock.json" download>下载首期固定记录</a></p>','','mt')
 return '<div class="vten">'+head+tiles+'<div class="grid equal mt">'+graph+note+'</div>'+scores+live+method+'</div>'
}
