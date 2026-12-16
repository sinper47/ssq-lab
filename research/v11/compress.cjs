const fs=require('node:fs'),data=require('./events.json'),a=require('./engine.js')()
const vm=require('node:vm')
const source=fs.readFileSync(__dirname+'/engine.js','utf8').replace('return {run,pool,','return {rng,shuffle,run,pool,')
const {rng,shuffle}=vm.runInNewContext(source+';orderResearch()', {Math,Array,Int32Array,Float64Array,Number})
const sim=[]
for(let rep=1000;rep<=10998;rep++){
 const rnd=rng(Math.imul(0x9e3779b1,rep)),machine=a.factory(),counts=[0,0,0,0,0]
 for(let i=0;i<data.length;i++){
  const [code,r,b,conflict]=data[i]
  if(i>=a.start){
   const q=machine.predict(code),bi=q.b.indexOf(b)
   if(bi>=0){
    let end=0
    for(const t of r){const j=q.r.indexOf(t);if(j===-1){end=99;break}if(j>end)end=j}
    if(end<24){
     counts[0]++
     if(bi<5){counts[1]++;if(end<20)counts[2]++;if(end<16)counts[3]++;if(end<12)counts[4]++}
    }
   }
  }
  machine.update(shuffle(r.slice(),rnd),b,conflict)
 }
 sim.push(counts)
 if(rep%2000===0)console.log(rep)
}
fs.writeFileSync(__dirname+'/compress.json',JSON.stringify(sim))
