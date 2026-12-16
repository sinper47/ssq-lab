// Under iid fair draws each past-measurable ranking has the same distribution
// for (max of six red ranks, blue rank). Count a familywise crossing.
const fs=require('node:fs'),bins=require('./cuts.json'),N=17721088
let seed=0x441c5231
function rand(){seed=seed+0x6D2B79F5|0;let z=Math.imul(seed^seed>>>15,seed|1);z^=z+Math.imul(z^z>>>7,z|61);return ((z^z>>>14)>>>0)/4294967296}
const count=new Int32Array(152),max=new Uint8Array(134596)
for(let j=0,k=0;j<19;j++)while(k<bins[j*8].size)max[k++]=8*j
if(max[134595]!==144)throw Error()
let wide=0,narrow=0,point=0
for(let i=0;i<100000;i++){
 count.fill(0)
 for(let j=0;j<1496;j++){
   const num=Math.floor(rand()*N)
   if(num<1076768)count[max[num>>>3]+(num&7)]++
 }
 let big=false,small=false
 for(let r=0;r<152;r+=8){
   let sum=0
   for(let b=0;b<8;b++){
    const k=r+b;sum+=count[k];count[k]=sum+(r?count[k-8]:0)
    if(count[k]>=bins[k].cut){big=true;if(bins[k].chosen)small=true}
   }
 }
 if(big)wide++
 if(small)narrow++
 if(count[6*8+4]>=3)point++
}
const d={n:100000,wide,narrow,point}
fs.writeFileSync(__dirname+'/grid.json',JSON.stringify(d))
console.log(d)
