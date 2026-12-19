'use strict'
const assert = require('node:assert/strict')
const S = require('../records.js')
const sizes=[5,10,16,25,50]
function random(code, salt) {
  let seed=(Number(code)^salt)>>>0
  return n=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return Math.floor((seed>>>0)/4294967296*n)
  }
}
function shuffle(a,next){
  for(let i=a.length-1;i>0;i--){
    const j=next(i+1),tmp=a[j];a[j]=a[i];a[i]=tmp
  }
  return a
}
const balls=n=>Array.from({length:n},(_,i)=>i+1)
const overlap=(a,b)=>a.filter(v=>b.includes(v)).length

// Neither the actual draw nor current sales enter this function.
function expand(code,base){
  assert.match(code,/^\d{7}$/)
  assert.equal(base.length,5)
  const blues=base.map(t=>t.blue)
  assert.equal(new Set(blues).size,5)
  assert.ok(base.every((t,i)=>S.valid(t)&&base.slice(0,i).every(u=>overlap(t.red,u.red)<=1)))
  const redRng=random(code,0x738fc913),blueRng=random(code,0x98d732e7)
  const order=blues.concat(shuffle(balls(16).filter(b=>!blues.includes(b)),blueRng))
  while(order.length<50) order.push(...shuffle(balls(16),blueRng))
  const q=base.slice()
  const use=new Uint8Array(34)
  for(const t of base)for(const v of t.red)use[v]++
  // Choose the least used six after shuffling ties. Keep five-red neighborhoods disjoint.
  for(let i=5;i<50;i++){
    for(let k=0;;k++){
      if(k>=500)throw Error('无法生成互异的六红')
      const a=shuffle(balls(33),redRng)
      if(k<6)a.sort((u,v)=>use[u]-use[v])
      const red=a.slice(0,6).sort((u,v)=>u-v)
      if(q.some(t=>overlap(red,t.red)>3))continue
      q.push({red,blue:order[i]})
      red.forEach(v=>use[v]++)
      break
    }
  }
  return q
}
function fiveBlue(q){return q.map((t,i)=>({red:t.red,blue:q[i%5].blue}))}
function independent(code){
  const rand=random(code,0x6d04ee26)
  return Array.from({length:50},()=>({red:shuffle(balls(33),rand).slice(0,6).sort((a,b)=>a-b),blue:1+rand(16)}))
}
const pack=t=>t.red.concat(t.blue).map(S.pad).join('')

// Enumerate one fixed, pre-draw portfolio. Two floating tiers are counted separately.
// For cost thresholds, a first/second prize is assumed to exceed that portfolio's cost.
function enumerate(q){
  const masks=q.map(t=>Uint8Array.from({length:34},(_,j)=>+t.red.includes(j)))
  const blues=q.map(t=>t.blue-1),out=sizes.map(size=>({size,any:0,paid:0,profit:0,top4:0,top3:0,near:0,first:0,second:0}))
  const add=new Int32Array(16),r4=new Uint8Array(16),r5=new Uint8Array(16)
  const no=[0,0,0,0,10,200,2000],yes=[5,5,5,10,200,3000,3000]
  let total=0
  for(let a=1;a<=28;a++)for(let b=a+1;b<=29;b++)for(let c=b+1;c<=30;c++)
  for(let d=c+1;d<=31;d++)for(let e=d+1;e<=32;e++)for(let f=e+1;f<=33;f++){
    add.fill(0);r4.fill(0);r5.fill(0)
    let base=0,top=-1,near=false,j=0
    for(let i=0;i<50;i++){
      const m=masks[i],x=m[a]+m[b]+m[c]+m[d]+m[e]+m[f],bl=blues[i]
      base+=no[x];add[bl]+=yes[x]-no[x]
      if(x>=4)r4[bl]=1
      if(x>=5){near=true;r5[bl]=1}
      if(x===6)top=bl
      if(i+1!==sizes[j])continue
      const p=out[j++],cost=p.size*2
      if(top>=0){p.first++;p.second+=15}
      if(near)p.near+=16
      for(let v=0;v<16;v++){
        const y=base+add[v]
        p.any+=+(y>0);p.paid+=+(y>=cost);p.profit+=+(y>cost)
        p.top4+=near?1:r4[v];p.top3+=top>=0?1:r5[v]
      }
    }
    total+=16
  }
  assert.equal(total,17721088)
  for(const o of out){
    assert.deepEqual([o.first,o.second,o.near,o.top3],[o.size,15*o.size,2608*o.size,178*o.size])
    if(o.size>=16)assert.equal(o.any,total)
  }
  return out
}
module.exports={expand,fiveBlue,independent,enumerate,pack,sizes}
