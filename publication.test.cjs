'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test')
const versions=require('./versions.js')
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8')
test('release log is newest first, version and paper are available from the main workspace',()=>{
 const seen=new Set(),index=read('index.html')
 assert.ok(versions.length>=35)
 for(const [i,[id,date,title,detail,commit]] of versions.entries()){
  assert.ok(!seen.has(id)&&title&&detail)
  assert.match(date,/^\d{4}-\d\d-\d\d$/)
  if(i)assert.ok(date<=versions[i-1][1])
  if(commit)assert.match(commit,/^[a-f0-9]{7,40}$/)
  seen.add(id)
 }
 assert.match(index,/id="version"[^>]+data-do="versions"/)
 for(const file of ['versions.js','workspace.css','workspace.js','records.js'])assert.ok(index.includes(file+'?v='+versions[0][0].slice(1)))
 assert.ok(index.indexOf('versions.js')<index.indexOf('workspace.js'))
 assert.match(index,/href="lab\/paper.html"/)
})
test('public paper has internal navigation, paired results, downloads and moderated comments',()=>{
 const paper=read('lab/paper.html')
 assert.equal(paper.match(/<table>/g).length,8)
 assert.equal(paper.match(/<sup id="n/g).length,15)
 for(const [,target] of paper.matchAll(/href="#([^"]+)"/g))assert.ok(paper.includes('id="'+target+'"'))
 for(const file of ['paper.css','paper.js','paper.docx','paper.pdf','joint.csv']){
  assert.ok(paper.includes(file));assert.ok(fs.statSync(__dirname+'/lab/'+file).size>0)
 }
 assert.ok(paper.includes('957')&&paper.includes('947')&&paper.includes('2,965'))
 assert.ok(paper.includes('审核通过')&&paper.includes('id="comments"'))
 const client=read('lab/paper.js')
 assert.ok(!/innerHTML|SSQ_MODERATION_KEY|\/moderation|\.insertAdjacentHTML/.test(client))
})
