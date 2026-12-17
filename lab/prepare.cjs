'use strict'
// Reuse the same chronological baseline generator and cut points as V13. Never write its files.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
process.chdir(__dirname)
const source=fs.readFileSync('../monitor.cjs','utf8')
assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'1f40c56fb86ec8e387b1477b2f2006830ea226efc715db3567ca6aae493dd6a8')
function engine(early=false){
 const code=(early?source.replaceAll('yr>=2017','yr>=2009'):source)
  .replace('if(i===input.length)archive=','archive=')
  .replace('output.push({rec95,','output.push({base:pack(sets),alt:pack(alt.next),rec95,')
 return Function('require','module',code+'\nreturn {v94replay,warm96}')(require,{})
}
const data=require('../research/data/draws.json').map(({special,...d})=>d)
const old=require('../research/direction/早期样本.json').concat(data).filter(d=>d.code<'2016147')
const eng=engine()
const first=engine(true).v94replay(old.slice(0,120),old.slice(120),[]).output.slice(0,-1)
const next=eng.v94replay(eng.warm96,data,[]).output
const pending=next.pop(),frozen=require('../research/reference/cloud.json').frozen.locks.at(-1)
assert.deepEqual([pending.base,pending.alt],frozen.groups.slice(0,2))
assert.deepEqual([first.length,next.length],[1228,1496])
const v13=fs.readFileSync('../v13/results.csv','utf8').trim().split('\n').slice(1).map(t=>t.split(','))
const archive=first.concat(next).map(({code,base,alt,hit},i)=>{
 const ref=v13[i]
 assert.equal(ref[0],code);assert.equal(ref[24][1],String(+hit));assert.equal(ref[8],alt)
 assert.equal(base.replace(/(.{12})../g,'$1'),alt.replace(/(.{12})../g,'$1'))
 return [code,base,alt.match(/.{14}/g).map(t=>t.slice(12)).join('')]
})
fs.writeFileSync('portfolio.json','[\n'+archive.map(t=>JSON.stringify(t)).join(',\n')+'\n]\n')
console.log('PASS | 2724 aligned V9.4 and V9.5 portfolios')
