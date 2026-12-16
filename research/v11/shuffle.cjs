const fs=require('fs'),a=require('./engine.js')(),data=require('./events.json')
const trials=[]
for(let i=1;i<=999;i++){
 trials.push(a.run(data,0,false,Math.imul(0x9e3779b1,i)))
 if(i%100===0)console.log(i)
}
fs.writeFileSync(__dirname+'/shuffle.json',JSON.stringify(trials))
