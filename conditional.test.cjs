'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fit,pick,replay,summary}=require('./lab/conditional.cjs')
const {data}=require('./lab/joint-data.cjs')

test('conditional prize: missing, constant and out-of-range training data',()=>{
  const a=Array.from({length:360},()=>({x:1,b:100000,special:false,g:1}))
  assert.throws(()=>fit(a.slice(1),false))
  assert.throws(()=>fit([...a,{...a[0],b:null}],false))
  const f=fit(a,true)
  assert.equal(f.amount(100),100000)
  assert.deepEqual(f.group,[100000,100000,100000])
  a[0]={...a[0],special:true,b:210000}
  assert.equal(fit(a,false).amount(1),100000)
  assert.ok(Math.abs(fit(a,true).amount(1)-110000)<1e-6)
})
test('same blue assignments and red intersections preserve prize coverage',()=>{
  for(const n of [5,50]){
    const [a,b]=pick('2013123',n,r=>r[0]**2)
    assert.notDeepEqual(a,b)
    const profile=q=>q.map((t,i)=>[t.blue,...q.slice(0,i).map(u=>t.red.filter(x=>u.red.includes(x)).length)])
    assert.deepEqual(profile(a),profile(b))
  }
})
test('reproduce prior study controls, verify all awards and exclude look-ahead',()=>{
  const rows=replay(data), s=summary(rows)
  assert.deepEqual([rows[0].code,rows.at(-1).code,s.n,rows.filter(x=>x.active).length],['2013123','2026144',1980,62])
  const read=file=>require('node:fs').readFileSync(__dirname+'/lab/'+file,'utf8')
  assert.equal(read('conditional.csv'),require('./lab/conditional.cjs').csv(rows)+'\n')
  assert.equal(read('conditional-results.js'),'const ConditionalResults='+JSON.stringify(s)+'\n')
  assert.deepEqual(s.all,[[86422,113256],[76370,102509],[72540,97584]])
  assert.deepEqual(s.wins,[11,10])
  assert.ok(s.portfolios.every(t=>t.positive===0&&t.peak<0))
  assert.deepEqual(s.portfolios.map(t=>[t.cost,t.gross,t.bonus,t.net,t.first,t.second]),[
    [19800,4810,75,-14915,0,0],[19800,5085,75,-14640,0,0],
    [198000,51575,795,-145630,0,0],[198000,44920,680,-152400,0,0]])
  const prefix=data.slice(0,data.findIndex(t=>t[0]===rows[0].code)+1)
  const copy=prefix.at(-1).slice()
  copy[2]*=2; copy[4]+=100; copy[6]+=12345
  prefix[prefix.length-1]=copy
  const [changed]=replay(prefix)
  assert.deepEqual(changed.forecast,rows[0].forecast)
  assert.deepEqual(changed.screen,rows[0].screen)
  assert.deepEqual(changed.awards,rows[0].awards)
})
