'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const digest=f=>crypto.createHash('sha256').update(read(f)).digest('hex')
async function run(db){
 const study=JSON.parse(read('study.js').split('=')[1]),lock=JSON.parse(read('lock.json'))
 assert.deepEqual(lock,study.lock)
 assert.equal(lock.model,digest('engine.js'));assert.equal(lock.spec,digest('plan.json'))
 assert.equal(lock.q2.model,digest('neighbors.js'));assert.equal(lock.q2.spec,digest('q2.json'))
 return require('./audit.js')(require('./engine.js')(),study,require('./neighbors.js'),db)
}
module.exports=run
if(require.main===module){
 const raw=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):read('../cloud.json')
 run(JSON.parse(raw)).then(x=>{
  const {entries,pending,...rest}=x
  console.log(JSON.stringify({...rest,pending:pending?.target||null,last:entries.at(-1)?.target||null},null,2))
 }).catch(e=>{console.error('V13 暂停核验',e.message);process.exitCode=1})
}
