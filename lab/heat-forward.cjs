'use strict'
// Read only the archived data blob at the fetched main revision. Never execute remote code.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {audit}=require('../verify.cjs'),{progress}=require('./pairs-progress.cjs')
const lock=require('./top-forward.json'),other=require('./margin-forward.json')
function readMain(){
 const git=(...args)=>execFileSync('git',args,{cwd:__dirname,encoding:'utf8',maxBuffer:32*1024*1024})
 const revision=git('rev-parse','--verify','refs/remotes/origin/main^{commit}').trim()
 return {revision,db:JSON.parse(git('show',revision+':cloud.json'))}
}
async function check(db){
 assert.equal(lock.start,other.first)
 const original=db.release13.locks.find(t=>t.target===lock.start)
 assert.ok(original?.hash===lock.parent&&original.hash===other.parent,'起点不符，暂停观察')
 const state=await audit(db)
 const {through,checkedAt,feeds,active,next,tickets}=state
 assert.ok(through>=lock.source&&feeds.length===2&&feeds.every(t=>t.ok&&t.through===through),
  '开奖数据源尚未对齐，暂停观察')
 const report=progress(db)
 return {through,checkedAt,active,next,tickets,...report}
}
async function main(){
 const args=process.argv.slice(2)
 assert.ok(!args.length||args.length===1&&args[0]==='--stdin')
 const {revision,db}=args.length?{revision:null,db:JSON.parse(require('node:fs').readFileSync(0,'utf8'))}:readMain()
 console.log(JSON.stringify({revision,...await check(db)},null,2))
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={check}
