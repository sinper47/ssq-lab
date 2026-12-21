'use strict'
// Rebuild all five inputs to the two large simulated prizes with the history cut off before the draw.
const assert=require('node:assert/strict')
const D=require('./fusion-data.cjs'),P=require('../v13/engine.js')(),C=require('./cases.js')()
const F=require('./focus.js'),S=require('../records.js'),R=require('./value-trial.cjs')
const source=D.read('../monitor.cjs')
assert.equal(D.digest(source),'b2fc3f22a2ebaf38b7f85f7aad82c3171da9e09325dc16aa6d9f4ad6d7af9162')
const history=D.read('../v13/results.csv').trim().split('\n').slice(1).map(s=>s.split(','))
const panels=D.panels()
for(const code of ['2023103','2025064']){
 const {v94replay,warm96,pack}=Function('require','module',source+'\nreturn {v94replay,warm96,pack}')(require,{})
 const recent=require('../research/data/draws.json').filter(d=>d.code<code)
 const {archive,next}=v94replay(warm96,recent,[])
 assert.equal(next.target,code)
 const raw=archive.groups.map(pack)
 const [base,alt]=raw.map(P.unpack)
 const warm=history.filter(r=>r[0]<code).slice(-180).map(r=>({
  draw:r[1].match(/../g).map(Number),wins:r.find(x=>/^W[01]+$/.test(x)).slice(1).split('').map(Number)
 }))
 const p=P.machine(warm).predict(raw).arms[0]
 const events=require('../research/v11/events.json').filter(r=>r[0]<code)
 const rows=C.prepare(events,{words:require('./states.json').words.slice(0,4*events.length),through:events.at(-1)[0]})
 const c=C.card(rows,rows.length).tickets
 const tracker=F.tracker()
 for(const {groups,d} of panels.filter(t=>t.d.code<code).slice(-180)){
  const hit=q=>+q.some(t=>S.score(t,d).level>0)
  tracker.observe(d.red,hit(groups[1])-hit(groups[0]))
 }
 const b=tracker.predict(base,alt).arms[2]
 const rebuilt=[base,alt,p,c,b].map(q=>S.unpack(P.pack(q)))
 const {d,groups}=panels.find(t=>t.d.code===code)
 assert.deepEqual(rebuilt,groups)
 const q=R.groupsFor(code,rebuilt,R.candidates(require('./value-results.json').search))[50].test
 assert.deepEqual(q.filter(t=>S.score(t,d).level===2).map(t=>t.red),[d.red])
 console.log('前缀复算',recent.at(-1).code,'→',code,'五组输入及二等奖一致')
}
