'use strict'
function policy13(){
 const base=5836380/17721088
 const ids=Array.from({length:24},(_,i)=>i),sum=a=>a.reduce((s,x)=>s+x,0)
 function check(ok,msg){if(!ok)throw Error(msg)}
 function valid(t){
  return Array.isArray(t)&&t.length===7&&t.every((x,i)=>Number.isInteger(x)&&x>=1&&x<=(i===6?16:33))&&new Set(t.slice(0,6)).size===6
 }
 function unpack(s){
  check(typeof s==='string'&&/^\d{70}$/.test(s),'候选编码不完整')
  const t=s.match(/.{14}/g).map(x=>x.match(/../g).map(Number))
  check(t.every(valid),'候选号码不合法')
  return t
 }
 const pack=q=>q.map(t=>t.map(x=>String(x).padStart(2,'0')).join('')).join('')
 const isSpread=q=>new Set(q.map(t=>t[6])).size===5&&q.every((x,i)=>q.slice(0,i).every(y=>x.slice(0,6).filter(v=>y.slice(0,6).includes(v)).length<=1))
 function score(q,t){
  const r=t.slice(0,6),a=q.map(s=>s.slice(0,6).filter(x=>r.includes(x)).length),best=Math.max(...a),i=q.findIndex(s=>s[6]===t[6]),withBlue=i<0?-1:a[i]
  return {hit:+(best>=4||i>=0),blue:+(i>=0),r4:+(best>=4),r5:+(best>=5),p4:+(withBlue>=4),p5:+(withBlue>=5),first:+(withBlue===6),second:+(best===6&&withBlue!==6)}
 }
 function permutations(a){return a.length?a.flatMap(x=>permutations(a.filter(j=>j!==x)).map(v=>[x,...v])):[[]]}
 const perms=permutations([0,1,2,3,4])
 function choose(past){
  const choices=[]
  for(let i=0;i<24;i++){
   if(i===1||past.length!==180)continue
   let plus=0,minus=0,blocks=[0,0,0]
   for(let k=0;k<180;k++){
    const d=past[k].wins[i]-past[k].wins[1]
    blocks[Math.floor(k/60)]+=d
    plus+=+(d>0);minus+=+(d<0)
   }
   const net=plus-minus
   if(blocks.every(x=>x>=0)&&net>0&&net*net>4*(plus+minus))choices.push({i,plus,minus,blocks,weight:net*net/(plus+minus)})
  }
  choices.sort((a,b)=>b.weight-a.weight||a.i-b.i)
  return choices[0]||{i:1}
 }
 function arrange(q,mat){
  // Fixed row/column terms of the empirical independence residual cancel in any assignment.
  const weight=q.map(t=>q.map(u=>sum(t.slice(0,6).map(n=>mat[n][u[6]]))))
  let max=-Infinity,chosen
  for(const perm of perms){
   let v=0
   for(let j=0;j<5;j++)v+=weight[j][perm[j]]
   if(v>max){chosen=perm;max=v}
  }
  return q.map((t,i)=>t.slice(0,6).concat(q[chosen[i]][6]))
 }
 function machine(warm=[]){
  const state=warm.slice(-180)
  function predict(groups){
   check(groups.length===28,'F96-1 方案数量变化')
   const raw=groups.map(unpack),eligible=raw.map(isSpread)
   check(eligible[1],'V9.5 结构不符')
   const pool=ids.map(i=>eligible[i]?raw[i]:raw[1])
   const mat=Array.from({length:34},()=>Array(17).fill(0))
   for(const {draw} of state)for(const r of draw.slice(0,6))mat[r][draw[6]]++
   const trigger=choose(state),chosen=eligible[trigger.i]?trigger.i:1
   const orig=pool[1],alt=pool[chosen],main=arrange(alt,mat)
   return {trigger,chosen,pool,eligible:eligible.slice(0,24),arms:[main,orig,alt,arrange(orig,mat)],changed:pack(main)!==pack(alt)}
  }
  function add(p,draw){
   check(valid(draw),'开奖格式错误')
   const scores=p.arms.map(t=>score(t,draw)),c=p.pool.map(t=>score(t,draw)),wins=c.map(s=>s.hit)
   state.push({draw,wins});if(state.length>180)state.shift()
   return {scores,any:Math.max(...wins),six:+c.some(t=>t.first||t.second),one:+c.some(t=>t.first),two:+c.some(t=>t.second),wins}
  }
  return {predict,add,state}
 }
 function evidence(n,k){
  return sum([.02,.05,.10,.15].map(d=>Math.exp(Math.min(690,k*Math.log1p(d/base)+(n-k)*Math.log1p(-d/(1-base))))))/4
 }
 function goal(seq){
  const n=seq.length,k=sum(seq),required=Math.max(108,Math.ceil(n*3/5)),blocks=[]
  for(let i=n-180;i<n;i+=60)if(i>=0)blocks.push(sum(seq.slice(i,i+60)))
  const e=evidence(n,k)
  return {n,k,required,blocks,e,pass:n>=180&&k*5>=n*3&&blocks.every(h=>h>=20)&&e>=60}
 }
 return {machine,score,unpack,pack,goal,valid,isSpread,base,choose,check}
}
if(typeof module!=='undefined')module.exports=policy13
