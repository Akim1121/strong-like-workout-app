// following the plan must never read as a decline
const L=require('../lib.js');let bad=0;
for(const g of['strength','muscle'])for(let w=50;w<=300;w+=10)for(let r=g==='strength'?4:8;r<=20;r++){const t=L.target([{t:Date.now(),top:{w,r}}],g,'lb',Date.now(),'Leg Press');if(L.e1(t.w,t.r)<L.e1(w,r)*.97){bad++;if(bad<5)console.log(g,w,r,t)}}
console.log('declines',bad);process.exit(bad?1:0)
