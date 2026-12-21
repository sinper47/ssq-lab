'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test')
const S=require('./records.js'),d=require('./cloud.json'),A=require('./lab/stable-five.js'),R=require('./lab/v94-red.js')
const track=require('./lab/stable-track.js'),lock=require('./lab/stable-lock.json'),study=require('./lab/stable-study.cjs')
const ids=['study','c2'].map(x=>JSON.parse(fs.readFileSync(__dirname+'/lab/'+x+'.js','utf8').split('=')[1]).lock)
test('assignment matches exhaustive search, including ties and extra columns',()=>{
 const brute=(m,i=0,mask=0)=>i===m.length?0:Math.min(...m[i].map((x,j)=>mask&(1<<j)?Infinity:x+brute(m,i+1,mask|(1<<j))))
 for(let n=1;n<=5;n++)for(let s=0;s<15;s++){
  const m=Array.from({length:n},(_,i)=>Array.from({length:n+s%3},(_,j)=>(s*(i+3)*(j+1)+i*i+j)%7))
  const x=A.assign(m)
  assert.equal(new Set(x).size,n)
  assert.equal(x.reduce((t,j,i)=>t+m[i][j],0),brute(m))
 }
})
test('permuting the same five tickets never changes turnover or mutates input',()=>{
 const p=S.unpack(lock.seed),q=S.unpack(lock.tickets),copy=structuredClone([p,q])
 const a=A.align(p,p.slice().reverse())
 assert.equal(a.red+a.blue,0)
 assert.deepEqual(a.tickets,p)
 assert.deepEqual(A.next(p,p),p)
 const t=A.next(p,q)
 assert.deepEqual(t,q)
 assert.deepEqual([p,q],copy)
 assert.throws(()=>A.next(p.slice(1),q))
 assert.throws(()=>A.next(p,q.map(t=>({...t,blue:1}))))
})
test('omission starts at zero on a hit, 50-draw counts exclude the 51st draw',()=>{
 const h=Array.from({length:51},(_,i)=>({blue:i===0?3:i%2+1}))
 assert.deepEqual(study.features(h,3,false),[{v:1,count:25,age:0},{v:2,count:25,age:1},{v:3,count:0,age:50}])
})
test('opening, pending top prize and gap checks use only the registered pair',async()=>{
 const st=await S.verify(d,...ids)
 track(d,st,S,A,R,lock)
 const x=structuredClone(d),start=x.frozen.locks.find(t=>t.target===lock.start)
 x.frozen.locks=x.frozen.locks.filter(t=>t.target<=lock.start)
 x.draws=x.draws.filter(t=>t.code<lock.start)
 const state={...st,r:{next:lock.start}}
 const a=track(x,state,S,A,R,lock)
 assert.equal(a.pairs.length,0)
 assert.deepEqual(a.pending.stable,S.unpack(lock.tickets))
 for(const bad of [{prior:'x'},{limit:179},{time:lock.expected+'T19:55:00+08:00'},{tickets:lock.seed}])
  assert.throws(()=>track(x,state,S,A,R,{...lock,...bad}))
 x.draws.push({code:lock.start,date:lock.expected,...a.pending.stable[0]})
 delete x.frozen.prices[lock.start]
 state.r.next=null
 const b=track(x,state,S,A,R,lock)
 assert.equal(b.pending,null)
 assert.equal(b.pairs.length,1)
 assert.ok(b.pairs[0].stable.five)
 assert.equal(b.pairs[0].stable.net,null)
 assert.equal(b.pairs[0].stable.pending,1)
 assert.equal(b.pairs[0].stable.top,1)
 const future={...start,target:'2026148',source:lock.start,expected:'2026-12-24',time:'2026-12-23T00:00:00Z'}
 state.r.next=future.target
 state.checked=new Map(st.checked).set(future.target,{})
 x.frozen.locks.push(future)
 const c=track(x,state,S,A,R,lock)
 assert.deepEqual(c.pending.stable,A.next(a.pending.stable,a.pending.base))
 future.source='2026146'
 assert.throws(()=>track(x,state,S,A,R,lock))
})
