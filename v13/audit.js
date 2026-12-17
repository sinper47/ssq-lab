'use strict'
// Check only the original F96-1 public records. V13 derives predictions before consuming the outcome.
async function check13(P,study,mix,db){
 const {lock,warm,labels}=study,{check}=P
 const hash=async obj=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(obj))))).map(b=>b.toString(16).padStart(2,'0')).join('')
 check(lock.protocol==='V13-P1'&&lock.source==='2026144'&&lock.target==='2026145'&&warm.length===180&&await hash(warm)===lock.warmHash,'V13 起点或初始状态不符')
 check(db.frozen?.protocol==='F96-1'&&db.tracking?.summary?.protocol==='F96-1'&&JSON.stringify(db.tracking.labels)===JSON.stringify(labels),'上游实验不匹配')
 const draws=db.draws,source=draws.findIndex(d=>d.code===lock.source)
 check(source>=0&&draws.at(-1).code===db.tracking.summary.through,'开奖库或末期不一致')
 check(draws[source].date==='2026-12-15'&&JSON.stringify(draws[source].red.concat(draws[source].blue))===JSON.stringify(warm.at(-1).draw),'初始开奖已变更')
 check(draws.slice(0,source).every(d=>d.code<lock.source),'起点重复')
 const future=db.frozen.locks.filter(l=>l.target>=lock.target),byIssue=new Map(future.map(l=>[l.target,l]))
 check(byIssue.size===future.length&&new Set(future.map(l=>l.source)).size===future.length,'重复锁定记录')
 const time=(d,h)=>Date.parse(d+'T'+h+':00+08:00')
 const m=P.machine(warm),entries=[],seq=[],totals={first:0,second:0,blue:0},control={hit:0,first:0,second:0},q2={hit:0,first:0,second:0}
 let passed=null,pending=null,used=0
 for(let j=source;j<draws.length;j++){
  const last=draws[j],next=draws[j+1]
  const target=next?.code||db.tracking.summary.pending
  if(!target&&!next&&entries.length)break
  const l=byIssue.get(target)
  check(l&&last.code===l.source&&l.target===target,'有开奖前留档缺失或不连续')
  const {hash:h,...body}=l
  check(await hash(body)===h,'公开留档哈希不符 '+target)
  check(/^\d{7}$/.test(target)&&/^\d{4}-\d{2}-\d{2}$/.test(l.expected),'期号或预计日期格式有误')
  const previousYear=last.code.slice(0,4),year=target.slice(0,4)
  check(year===previousYear?+target===+last.code+1:+year===+previousYear+1&&target.endsWith('001'),'期号中断 '+target)
  const ts=Date.parse(l.time)
  check(ts>=time(last.date,'20:00')&&ts<time(l.expected,'19:55')&&(!next||ts<time(next.date,'19:55')),'锁定时间不合格 '+target)
  const f=m.predict(l.groups),groups=f.arms.map(P.pack)
  if(!entries.length){
   check(target===lock.target&&h===lock.originalHash&&JSON.stringify(groups)===JSON.stringify(lock.groups),'首期封存冲突')
   check(P.pack(mix(f.pool,target).tickets)===lock.q2.groups,'Q2 首期不符')
  }
  used++
  if(!next){pending={target,source:l.source,time:l.time,chosen:f.chosen,groups};break}
  check(next.date>last.date&&next.date.startsWith(year)&&Array.isArray(next.red)&&next.red.slice(1).every((x,i)=>x>next.red[i]),'开奖日期或红球无效 '+target)
  const draw=next.red.concat(next.blue)
  const {scores}=m.add(f,draw)
  const [a,b]=scores,extra=P.score(mix(f.pool,target).tickets,draw)
  const verified=db.tracking.series.filter(v=>v.code===target)
  check(verified.length===1&&verified[0].scores?.[1]?.[0]===b.hit&&verified[0].scores?.[1]?.[1]===b.blue,'对照分数不一致 '+target)
  seq.push(a.hit)
  for(const k in totals)totals[k]+=a[k]
  for(const k in control){control[k]+=b[k];q2[k]+=extra[k]}
  const status=P.goal(seq)
  if(status.pass&&!passed)passed={target,...status,first:totals.first,second:totals.second}
  entries.push({target,time:l.time,hash:h,chosen:f.chosen,groups,draw,main:a,base:b,extra})
 }
 check(used===future.length,'存在无法匹配的锁定记录')
 return {protocol:lock.protocol,through:draws.at(-1).code,pending,goal:P.goal(seq),totals,control,q2,passed,entries}
}
if(typeof module!=='undefined')module.exports=check13
