'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const A=require('./release.cjs'),M=require('../monitor.cjs'),P=require('../v13/engine.js')()
const clone=structuredClone,archive=require('../research/reference/cloud.json')
const now=new Date('2026-12-17T01:00:00Z'),blank=new Map()
const parse=f=>JSON.parse(read(f).replace(/^[^=]*=/,''))
const B=parse('study.js'),C=parse('c2.js')
async function run(){
 const db=clone(archive),r=await A.refresh(db,blank,now)
 assert.equal(r.next,'2026145');assert.equal(r.active,'V9.4')
 assert.equal(r.formal.n,0);assert.equal(r.allHit,false)
 db.release13=r
 assert.deepEqual(await A.refresh(db,blank,new Date(+now+50000)),r)
 const change=clone(db)
 change.release13.locks[0].groups[3]=r.locks[0].groups[4]
 await assert.rejects(A.refresh(change,blank,now))
 const late=await A.refresh(archive,blank,new Date('2026-12-17T11:55:00Z'))
 assert.equal(late.next,null);assert.equal(late.locks.length,0)
 const base=()=>Array.from({length:180},(_,i)=>({hit:+(i%3===0),first:0,second:0}))
 const series=Object.fromEntries(r.registry.map(k=>[k,base()]))
 const decide=()=>A.select(series,r.active,1).to
 assert.equal(decide(),'V9.4')
 const win=base().map(x=>({...x,hit:1}))
 series['V14-C2']=win;assert.equal(decide(),'V14-C2')
 for(const field of ['first','second']){
  series['V9.5'][0][field]=1;assert.equal(decide(),'V9.4')
  series['V9.5'][0][field]=0
 }
 series['V14-C2']=win.slice(0,120).concat(base().slice(-60));assert.equal(decide(),'V9.4')
 series['V14-C2']=base().map((x,i)=>i%60===1?{...x,hit:1}:x);assert.equal(decide(),'V9.4')
 series['V9.5']=win;assert.equal(decide(),'V9.5')
 assert.equal(A.select(series,'V9.5',2).to,'V9.5')
 assert.throws(()=>A.compare(win.slice(1),win,1))
 const src=read('report.html').split('<script>')[1].split('</script>')[0],nodes={}
 const view=Function('document','location','fetch','LAB14','C2','SSQ',src+';return {paint,refresh,verify,render}')(
  {getElementById:k=>nodes[k]??={}},{protocol:'https:'},async()=>({ok:true,json:async()=>db}),B,C,require('../records.js'))
 for(const k of ['all','last','early','late']){
  view.paint(k)
  assert.ok(nodes.board.innerHTML.includes('一等奖'))
  assert.ok(!/NaN|undefined|Infinity/.test(nodes.board.innerHTML))
 }
 await view.refresh()
 assert.ok(nodes.live.innerHTML.includes('2026145'))
 await assert.rejects(view.verify(change))
 const root=read('../classic.html'),extract=(start,end)=>root.split('function '+start)[1].split('function '+end)[0]
 const render=Function('cloud','rows','f','ticketList','function valid'+extract('valid(','validateEntry(').split('\n')[0].replace(/^/,'(')+'\nfunction monUnpack('+extract('monUnpack(','monExport(')+'\nfunction labEntry14('+extract('labEntry14(','picker(')+'\nreturn labEntry14()')
 assert.ok(render(db,db.draws,{target:r.next},q=>q.length+' tested').includes('5 tested'))
 assert.ok(!render(db,db.draws,{target:'2026146'},()=>1).includes('已锁定'))
 for(const same of [true,false]){
  const x=clone(db),lock=x.frozen.locks.at(-1),draw=P.unpack(C.lock.groups)[0]
  const d={code:lock.target,date:lock.expected,red:draw.slice(0,6),blue:same?draw[6]:draw[6]%16+1}
  x.draws.push(d);x.tracking.summary.through=d.code;x.tracking.summary.pending=null;x.tracking.series.push(M.matchRow(d,lock))
  const result=await A.refresh(x,blank,now)
  assert.equal(result.formal.n,1)
  assert.equal(result.totals['V14-C2'].first,+same);assert.equal(result.totals['V14-C2'].second,+!same)
  assert.equal(result.formal.hit,x.tracking.series.at(-1).scores[0][0])
  const gap=clone(x);gap.release13.locks=[]
  await assert.rejects(A.refresh(gap,blank,now))
  const {hash,...body}=lock
  Object.assign(body,{source:d.code,target:'2026146',time:'2026-12-17T15:00:00Z',expected:'2026-12-20'})
  x.frozen.locks.push({...body,hash:M.sha(body)});x.tracking.summary.pending=body.target
  const time=new Date('2026-12-17T15:03:00Z')
  assert.equal((await A.refresh(x,blank,time)).status,'等待上期市场资料')
  const meta=new Map([[d.code,{date:d.date,reds:d.red,blues:[d.blue],sales:300000000,pool:1000000000,p1c:4,p2c:39}]])
  x.release13=await A.refresh(x,meta,time)
  assert.equal(x.release13.next,body.target)
  assert.equal(x.release13.locks[1].previous,r.locks[0].hash)
  assert.deepEqual(await A.refresh(x,blank,time),x.release13)
  assert.equal((await view.verify(x)).formal.n,1)
  meta.get(d.code).sales++
  await assert.rejects(A.refresh(x,meta,time))
 }
 console.log('PASS | release gate, strict 180 draws, ties, block, both prizes, shifts, lock chain, missing/late/conflicting data, five UI views')
}
run().catch(e=>{console.error(e);process.exitCode=1})
