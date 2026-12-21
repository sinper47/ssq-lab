'use strict'
// V16.9 paper layouts only. A new file may be written for a pending issue,
// but completed draws can never enter the prospective sample retroactively.
const fs=require('node:fs'),assert=require('node:assert/strict')
const db=require('../cloud.json'),S=require('../records.js'),D=require('./fusion-data.cjs')
const F=require('./fusion.js'),Q=require('./value-shapes.cjs'),P=require('./tie-policy.cjs')
const first=require('./value-forward.cjs')
const dir=__dirname+'/tie-locks',keys=['base','test']
const grid=fn=>P.objects(P.sizes,n=>P.objects(keys,k=>fn(n,k)))
const hash=t=>D.digest(JSON.stringify(t))
function render(data,target,time,previous){
 const index=data.release13.locks.findIndex(t=>t.target===target)
 const extra=data.release13.extras[index],base=data.release13.locks[index]
 const expected=data.frozen.locks.find(t=>t.target===target)?.expected
 assert.ok(extra&&base&&expected)
 const cutoff=Date.parse(expected+'T19:55:00+08:00')
 assert.ok(Date.parse(time)>=Date.parse(extra.time)&&Date.parse(time)<cutoff,'超出研究留档时间')
 const order=F.rank(target,F.current(data,index,S),F.initial())
 const tickets=grid((n,k)=>D.pack(Q.layout(order,P.forms[n][k])))
 return {target,source:base.source,time,expected,parent:extra.hash,previous,stake:0,tickets}
}
function append(data,records,time){
 const {next,through}=data.release13
 assert.ok(records.length>0&&records.length<180,'已达复核节点或缺少起始记录')
 const last=records.at(-1)
 assert.ok(next&&next>last.target&&through===data.draws.at(-1).code&&through<next,'无新待开奖期可封存')
 const result=render(data,next,time,hash(last))
 assert.equal(result.source,through)
 return result
}
function check(data,initial,files){
 const root=render(data,initial.target,initial.time,null)
 assert.equal(root.parent,initial.parent)
 for(const n of P.sizes)for(const k of keys)assert.equal(initial.tickets[n][k],root.tickets[n][k])
 const records=[initial]
 for(const lock of files){
  const last=records.at(-1)
  assert.ok(lock.target>last.target&&records.length<initial.limit)
  assert.deepEqual(lock,render(data,lock.target,lock.time,hash(last)))
  records.push(lock)
 }
 return records
}
function summary(data,records){
 const byCode=new Map(records.map(t=>[t.target,t]))
 const pending=records.filter(t=>t.target>data.release13.through).map(t=>t.target)
 const missing=[],unpriced=[],results=grid(()=>({n:0,stake:0,hit:0,paid:0,profit:0,five:0,first:0,second:0,gross:0,net:0,fixedNet:0}))
 let settled=0
 for(const d of data.draws){
  if(d.code<records[0].target)continue
  if(records.length===180&&d.code>records.at(-1).target)break
  const l=byCode.get(d.code)
  if(!l){missing.push(d.code);continue}
  assert.ok(Date.parse(l.time)<Date.parse(d.date+'T19:55:00+08:00'))
  const price=data.frozen.prices[d.code]
  let incomplete=false
  const day=grid((n,k)=>{
   const tickets=l.tickets[n][k].match(/.{70}/g).flatMap(raw=>S.unpack(raw))
   assert.equal(tickets.length,n)
   const r=S.award({tickets},d,price)
   if(r.pending)incomplete=true
   return {...r,five:tickets.some(t=>S.score(t,d).red>=5)}
  })
  if(incomplete){unpriced.push(d.code);continue}
  settled++
  for(const n of P.sizes)for(const k of keys){
   const a=results[n][k],r=day[n][k]
   a.n++;a.stake+=r.stake;a.gross+=r.amount;a.net+=r.net
   a.hit+=+r.won;a.five+=+r.five;a.first+=+(r.counts[1]>0);a.second+=+(r.counts[2]>0)
   a.paid+=+(r.net>=0);a.profit+=+(r.net>0)
   a.fixedNet+=r.levels.reduce((s,v)=>s+(v>2?S.unit(v,price):0),0)-r.stake
  }
 }
 return {start:records[0].target,limit:180,locked:records.length,settled,pending,missing,unpriced,actualStake:0,
  state:settled===180?'到达纸面复核节点':'仅观察常规奖',results}
}
function load(data){
 const prior=data.performance??[]
 assert.ok(Array.isArray(prior))
 const files=fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(name=>{
  const row=JSON.parse(fs.readFileSync(dir+'/'+name,'utf8'))
  assert.equal(name,row.target+'.json')
  return row
 }):[]
 const byCode=new Map(prior.map(t=>[t.target,t]))
 assert.equal(byCode.size,prior.length)
 assert.ok(prior.every((t,i)=>!i||t.target>prior[i-1].target))
 for(const row of files){
  if(byCode.has(row.target))assert.deepEqual(byCode.get(row.target),row)
  else byCode.set(row.target,row)
 }
 return [...byCode.values()].sort((a,b)=>a.target.localeCompare(b.target))
}
async function main(){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--seal')
 await require('../verify.cjs').audit(db)
 const files=load(db)
 const records=check(db,first.read(),files)
 if(args.length){
  const next=append(db,records,new Date().toISOString())
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(dir+'/'+next.target+'.json',JSON.stringify(next,null,2)+'\n',{flag:'wx'})
  records.push(next)
 }
 console.log(JSON.stringify(summary(db,records),null,2))
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={check,append,summary,load}
