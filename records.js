'use strict'
const SSQ=(()=>{
 const models=['V9.4','V9.5','V13-P1','V14-C1','V14-C2']
 const extras=['B1','S1']
 const prizes=['未中常规奖','一等奖','二等奖','三等奖','四等奖','五等奖','六等奖']
 const pad=n=>String(n).padStart(2,'0')
 function check(ok){if(!ok)throw Error('留档校验未通过')}
 const valid=t=>Array.isArray(t.red)&&t.red.length===6&&new Set(t.red).size===6&&
   t.red.every(x=>Number.isInteger(x)&&x>0&&x<=33)&&Number.isInteger(t.blue)&&t.blue>0&&t.blue<=16
 function unpack(text){
  check(typeof text==='string'&&/^\d{70}$/.test(text))
  const q=text.match(/.{14}/g).map(v=>({red:v.slice(0,12).match(/../g).map(Number),blue:+v.slice(12)}))
  check(q.every(valid))
  return q
 }
 function parse(text){
  const lines=text.trim().split(/[\r\n]+/).filter(s=>s.trim())
  if(!lines.length||lines.length>100)throw Error('请输入 1 至 100 注号码，每行一注')
  return lines.map((line,i)=>{
   const s=line.trim()
   const a=(/^\d{14}$/.test(s)?s.match(/../g):s.split(/[\s,，+、＋|]+/))
   const t={red:a.slice(0,6).map(Number).sort((x,y)=>x-y),blue:Number(a[6])}
   if(a.length!==7||a.some(x=>!/^\d{1,2}$/.test(x))||!valid(t))throw Error('第 '+(i+1)+' 行无效，请填写六个不同的红球（01–33）和一个蓝球（01–16）')
   return t
  })
 }
 const plain=q=>q.map(t=>t.red.map(pad).join(' ')+' + '+pad(t.blue)).join('\n')
 function score(t,d){
  const red=t.red.filter(n=>d.red.includes(n)).length,blue=Number(t.blue===d.blue)
  const level=(blue?[6,6,6,5,4,3,1]:[0,0,0,0,5,4,2])[red]
  return {red,blue,level,prize:prizes[level]}
 }
 function unit(level,price){
  check(Number.isInteger(level)&&level>=0&&level<=6)
  const value=[0,price?.p1m,price?.p2m,3000,200,10,5][level]
  return !level?0:Number.isSafeInteger(value)&&value>0?value:null
 }
 function balance(parts){
  const sum=key=>parts.reduce((s,p)=>s+p[key],0)
  const stake=sum('stake'),known=sum('known'),pending=sum('pending')
  return {stake,known,pending,amount:pending?null:known,net:pending?null:known-stake}
 }
 function settlement(levels,price){
  const payments=levels.map(x=>unit(x,price))
  const pending=payments.filter(v=>v===null).length
  const known=payments.reduce((s,v)=>s+(v??0),0)
  return {payments,...balance([{stake:levels.length*2,known,pending}])}
 }
 async function prices(text){
  check(await sha(text)==='b2959fcf790f2684fd3d8e9cba6d17e13f0bb6d7de17058998fb0a933ba8cb9d')
  return new Map(JSON.parse(text).map(([code,p1m,p2m])=>[String(code),{p1m,p2m}]))
 }
 function award(record,draw,price){
  if(!record)return null
  const levels=record.tickets.map(t=>score(t,draw).level)
  const counts=prizes.map((_,i)=>levels.filter(k=>k===i).length)
  const labels=prizes.flatMap((name,i)=>i&&counts[i]?[name+(counts[i]>1?' ×'+counts[i]:'')]:[])
  return {...settlement(levels,price),levels,counts,labels,won:labels.length>0,total:levels.length-counts[0],top:counts.findIndex((n,i)=>i&&n>0)}
 }
 function matches(item,filter){
  if(filter==='all')return true
  if(filter==='none')return !item
  if(!item)return false
  if(filter==='win')return item.won
  if(filter==='miss')return !item.won
  return Boolean(item.counts[Number(filter)])
 }
 function index(hit,n){return n?hit/n/(5836380/17721088)*100:null}
 async function portfolios(text,expected){
  check(await sha(text)===expected)
  const source=JSON.parse(text),out=new Map()
  check(source.length===2724)
  for(const [code,tickets,blues] of source){
   check(/^\d{7}$/.test(code)&&!out.has(code)&&/^\d{10}$/.test(blues))
   out.set(code,{target:code,simulation:true,version:'V9.4',tickets:unpack(tickets)})
  }
  return out
 }
 function merge(...sources){
  const map=new Map()
  for(const rows of sources)for(const d of rows){
   check(typeof d.code==='string'&&/^\d{7}$/.test(d.code)&&/^\d{4}-\d\d-\d\d$/.test(d.date)&&d.date.slice(0,4)===d.code.slice(0,4)&&new Date(d.date).toISOString().slice(0,10)===d.date&&valid(d))
   const a=map.get(d.code)
   if(a)check(d.date===a.date&&d.red.join()===a.red.join()&&d.blue===a.blue)
   else map.set(d.code,d)
  }
  return [...map.values()].sort((a,b)=>b.code.localeCompare(a.code))
 }
 async function sha(text){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
 }
 // Reconstruct the published V9.4 finalization from the selected raw portfolio
 // and all 22 vote panels, without trusting the supplied group 0 or its summary.
 function finalize94({groups,chosen}){
  check(groups.length===28&&Number.isInteger(chosen)&&chosen>=0&&chosen<22)
  const panels=groups.slice(2,24).map(unpack)
  check(groups[24]===groups[2+chosen])
  const votes=Array(34).fill(0)
  for(const panel of panels){
   check(new Set(panel.map(t=>t.blue)).size===5)
   for(const t of panel)for(const x of t.red)votes[x]++
  }
  const q=panels[chosen]
  for(;;){
   // Count each conflicting pair once, for both ends of every shared red.
   const conflicts=q.map(()=>Array(34).fill(0))
   for(let i=0;i<5;i++)for(let j=0;j<i;j++){
    const common=q[i].red.filter(x=>q[j].red.includes(x))
    if(common.length>=2)for(const x of common){conflicts[i][x]++;conflicts[j][x]++}
   }
   const options=[]
   conflicts.forEach((row,i)=>row.forEach((n,x)=>{if(n)options.push({n,x,i})}))
   if(!options.length)break
   const {x,i}=options.sort((a,b)=>b.n-a.n||votes[a.x]-votes[b.x]||a.i-b.i||a.x-b.x)[0]
   const used=new Set(q.flatMap(t=>t.red))
   const y=votes.map((_,v)=>v).filter(v=>v&&!used.has(v)).sort((a,b)=>votes[b]-votes[a]||a-b)[0]
   q[i].red=q[i].red.map(v=>v===x?y:v).sort((a,b)=>a-b)
  }
  const packed=q.map(t=>t.red.concat(t.blue).map(pad).join('')).join('')
  check(packed===groups[0])
  return packed
 }
 async function verifyHash({hash,...record}){check(hash===await sha(JSON.stringify(record)))}
 const cutoff=date=>Date.parse(date+'T19:55:00+08:00')
 async function verify(db,c1,c2){
  const r=db.release13,f=db.tracking.summary,n=r.formal.n
  check(r.protocol==='SSQ-A1'&&JSON.stringify(models)===JSON.stringify(r.registry))
  check(['已锁定','等待上游留档','等待上期市场资料','超过锁定期限'].includes(r.status))
  check(r.through===db.draws.at(-1).code&&r.through===f.through&&Number.isFinite(Date.parse(f.checkedAt)))
  check(Number.isSafeInteger(n)&&n>=0&&r.locks.length===n+Number(!!r.next)&&r.releases.length===Math.floor(n/180))
  check(r.next?r.next===f.pending&&r.status==='已锁定':r.status!=='已锁定')
  const original=new Map(db.frozen.locks.map(x=>[x.target,x]))
  check(original.size===db.frozen.locks.length)
  for(const base of original.values())finalize94(base)
  const roster=r.extras?models.concat(extras):models.slice()
  if(r.upgrades){
   check(r.extras&&r.upgrades.length===r.locks.length-1&&r.upgrades.length>0)
   roster.push('R1')
  }else check(!Object.hasOwn(r.totals,'R1'))
  if(r.joint){
   check(r.upgrades&&r.joint.length===r.upgrades.length)
   roster.push('J3')
  }else check(!Object.hasOwn(r.totals,'J3'))
  if(r.extras)check(r.extras.length===r.locks.length)
  else check(!extras.some(k=>Object.hasOwn(r.totals,k)))
  const checked=new Map(),totals=Object.fromEntries(['formal',...roster].map(k=>[k,{hit:0,first:0,second:0}]))
  const offset=db.draws.findIndex(d=>d.code===c1.source)
  check(offset>=0&&offset+n+1===db.draws.length)
  let active=models[0],previous=null
  for(const [i,lock] of r.locks.entries()){
   const src=db.draws[offset+i],d=db.draws[offset+i+1],base=original.get(lock.target)
   check(lock.source===src.code&&base.source===src.code&&lock.version===active&&lock.previous===previous&&lock.originalHash===base.hash)
   check(/^\d{7}$/.test(lock.target)&&lock.target>lock.source&&lock.target===(d?.code||r.next))
   check(/^\d{4}-\d\d-\d\d$/.test(base.expected)&&base.expected>src.date&&Date.parse(lock.time)>=Date.parse(base.time)&&Date.parse(lock.time)<cutoff(base.expected))
   check(lock.groups.length===models.length&&lock.groups[0]===base.groups[0]&&lock.groups[1]===base.groups[1])
   if(!i)check(lock.target===c1.target&&lock.target===c2.target&&lock.groups[3]===c1.groups&&lock.groups[4]===c2.groups)
   await Promise.all([verifyHash(lock),verifyHash(base)])
   const extra=r.extras?.[i]
   if(r.extras){
    check(extra.parent===lock.hash&&extra.target===lock.target&&extra.groups.length===extras.length&&extra.previous===(r.extras[i-1]?.hash||null))
    const stamp=Date.parse(extra.time)
    check(stamp>=Date.parse(lock.time)&&stamp<cutoff(base.expected)&&(!d||stamp<cutoff(d.date)))
    await verifyHash(extra)
   }
   const sets=lock.groups.concat(extra?.groups||[]).map(unpack),index=roster.indexOf(active)
   const up=r.upgrades?.[i-1]
   if(r.upgrades&&i>0){
    check(up.target===lock.target&&up.parent===extra.hash&&up.previous===(r.upgrades[i-2]?.hash||null))
    const ts=Date.parse(up.time)
    check(ts>=Date.parse(extra.time)&&ts<cutoff(base.expected)&&(!d||ts<cutoff(d.date)))
    if(i===1)check(lock.target==='2026146'&&lock.hash==='6cba64c050a6bc3f4b3445a0e2ae4bc9e849823a0e49d66f47ee9849ed09061f'&&up.group==='0209101422300804060913243212011518252732050507151621261002071119293302')
    const updated=unpack(up.group)
    check(updated.every((v,j)=>v.blue===sets[5][j].blue&&updated.slice(0,j).every(t=>v.red.filter(x=>t.red.includes(x)).length<=1)))
    check(updated.reduce((s,v,j)=>s+v.red.filter(x=>!sets[5][j].red.includes(x)).length,0)<=1)
    await verifyHash(up);sets.push(updated)
   }
   const joint=r.joint?.[i-1]
   if(r.joint&&i>0){
    check(joint.target===lock.target&&joint.parent===up.hash&&joint.previous===(r.joint[i-2]?.hash||null))
    const ts=Date.parse(joint.time)
    check(ts>=Date.parse(up.time)&&ts<cutoff(base.expected)&&(!d||ts<cutoff(d.date)))
    if(i===1)check(joint.parent==='ede78effc178ade7cfbde503dab68944452747a42ce28845cb2afc6d71f14189'&&joint.group==='1718262831330801060713153205041112212425020510141922271202081620293010')
    const list=unpack(joint.group)
    check(new Set(list.flatMap(t=>t.red)).size===30)
    check(list.map(t=>t.blue).sort().join()===sets[5].map(t=>t.blue).sort().join())
    await verifyHash(joint);sets.push(list)
   }
   check(sets[index])
   previous=lock.hash
   const chosen=active==='J3'?{...lock,...joint,main:lock,extra,up}:active==='R1'?{...lock,...up,main:lock,extra}:extras.includes(active)?{...lock,...extra,main:lock}:lock
   checked.set(lock.target,{...chosen,...(d?{sets}:{}),tickets:sets[index],expected:base.expected})
   if(!d)continue
   check(Date.parse(lock.time)<cutoff(d.date))
   for(const k of ['formal',...roster]){
    if((k==='R1'&&!up)||(k==='J3'&&!joint))continue
    const results=sets[k==='formal'?index:roster.indexOf(k)].map(t=>score(t,d))
    totals[k].hit+=+results.some(t=>t.level)
    totals[k].first+=+results.some(t=>t.level===1)
    totals[k].second+=+results.some(t=>t.level===2)
   }
   if((i+1)%180===0){
    const change=r.releases[(i+1)/180-1]
    check(change.from===active&&roster.includes(change.to)&&change.end===lock.target)
    active=change.to
   }
  }
  check(r.active===active)
  for(const [key,total] of Object.entries(totals)){
   const s=key==='formal'?r.formal:r.totals[key]
   check(s.n===(['R1','J3'].includes(key)?n-1:n)&&Object.keys(total).every(k=>s[k]===total[k]))
  }
  // Keep the pre-launch comparison visible without adding it to the official sample.
  const old=original.get(c1.source),d=db.draws[offset]
  if(old&&Date.parse(old.time)<cutoff(d.date)&&db.tracking.series.some(x=>x.code===d.code)){
   await verifyHash(old)
   checked.set(d.code,{...old,tickets:unpack(old.groups[0]),legacy:true,version:models[0]})
  }
  return {r,roster,checked,current:checked.get(r.next)}
 }
 // Input is the verified, pre-draw ledger. No backtest rows participate.
 function paired(db,{r,roster,checked}){
  if(!r.joint)return null
  const names=['J3','R1'],ids=names.map(k=>roster.indexOf(k))
  check(ids.every(i=>i>=0))
  const draws=new Map(db.draws.map(d=>[d.code,d]))
  const periods=[]
  for(const lock of r.joint){
   if(lock.target===r.next)continue
   const draw=draws.get(lock.target),sets=checked.get(lock.target)?.sets
   check(draw&&sets)
   const scores=ids.map(i=>{
    const tickets=sets[i]
    check(tickets?.length===5)
    const result=award({tickets},draw,db.frozen.prices?.[draw.code])
    return {hit:+result.won,five:+tickets.some(t=>score(t,draw).red>=5),
     first:+!!result.counts[1],second:+!!result.counts[2],amount:result.amount}
   })
   periods.push({code:draw.code,scores})
  }
  const n=periods.length
  const sides=names.map((name,i)=>{
   const rows=periods.map(t=>t.scores[i])
   const count=key=>rows.reduce((s,t)=>s+t[key],0)
   const pending=rows.filter(t=>t.amount===null).length
   const hit=count('hit'),first=count('first'),second=count('second')
   const total=r.totals[name]
   check(total.n===n&&total.hit===hit&&total.first===first&&total.second===second)
   return {name,hit,first,second,five:count('five'),pending,
    amount:pending?null:count('amount'),covered:pending?null:rows.filter(t=>t.amount>=10).length}
  })
  const both=periods.filter(({scores:[a,b]})=>a.hit&&b.hit).length
  const [j,k]=sides
  return {start:r.joint[0].target,through:periods.at(-1)?.code||null,n,both,
   onlyJ3:j.hit-both,onlyR1:k.hit-both,neither:n-j.hit-k.hit+both,sides}
 }
 return {verify,finalize94,paired,models,extras,prizes,unit,settlement,balance,prices,award,matches,index,portfolios,merge,score,valid,unpack,parse,plain,pad}
})()
if(typeof module!=='undefined')module.exports=SSQ
