const fs=require('node:fs'),assert=require('node:assert/strict')
process.chdir(__dirname)
const raw=fs.readFileSync('dist/index.html','utf8'),s=raw.split('<script>')[1].split('</script>')[0]
const db=require('../reference/cloud.json')
let el={},document={getElementById:id=>id==='chart'?null:el[id]??={value:0,textContent:'',style:{},clientWidth:510,classList:{toggle(){}},showModal(){}},querySelectorAll:()=>[]},window={addEventListener(){}},cache={},localStorage={getItem:k=>cache[k],setItem:(k,v)=>cache[k]=v}, setInterval=()=>{}, location={hash:'',protocol:'https:'},fetch=async url=>({ok:true,json:async()=>url.includes('wangdaodao')?require('../data/raw/ssq-2026.json'):db})
try{eval(s+`
;(async()=>{
 boot()
 await new Promise(r=>setTimeout(r,25))
 assert.equal(route,'v11')
 assert.equal(rows.length,2263)
 const html=()=>el.view.innerHTML
 for(const t of ['跨时段复核','393 · 32.00%','413 · 33.63%','35.70%','31.89%','2026145 期等待开奖','13.21%','845 / 1,496','0.0372'])assert.ok(html().includes(t),t)
 for(const k of Object.keys(V11.groups)){
   range11(k)
   for(const v of ['hit','blue','p3','p4','jack']){
    metric11(v)
    for(const a of Object.keys(V11.names)){
     pick11(a)
     assert.ok(!/NaN|undefined|Infinity/.test(html()))
     assert.ok(html().includes(V11.names[a]))
    }
   }
 }
 const f=L11.forecast
 const draw={code:f.code,red:f.tickets[0][0],blue:f.tickets[0][1]}
 assert.equal(score11(draw).O1.jack,1)
 assert.equal(score11({code:f.code,red:C11.r.slice(0,6),blue:C11.b[0]}).range,1)
 assert.throws(()=>score11({...draw,code:'2026146'}))
 assert.deepEqual(score11(draw).X1,score11(draw).V95)
 rows.push(draw);paint();assert.ok(html().includes('已按本机开奖库核对'));rows.pop()
 location.hash='#v10';paint();assert.ok(html().includes('V10 D'))
 location.hash='#pick';paint();assert.ok(html().includes('V11'))
 location.hash='#monitor';paint();assert.ok(html().includes('已锁定'))
 console.log('PASS | V11 360 views, 2026145 settlement, V10 & original pick, monitor')
})().catch(e=>{console.error(e.message.slice(0,150),e.stack.slice(-530));process.exitCode=1})
`)}catch(e){console.error(e.message,e.stack.slice(-500));process.exitCode=1}
