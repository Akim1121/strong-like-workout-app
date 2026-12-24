const L=require('../lib.js'),{chromium}=require('playwright'),fs=require('fs'),http=require('http'),a=require('assert');
const ROOT=__dirname+'/../';fs.mkdirSync(__dirname+'/out',{recursive:true});
const D=L.DAY,now=Date.now(),sp=__dirname+'/out/';
const mk=(d,w,r)=>({id:'x'+d,t:now-d*D,name:'A',ex:[{n:'Bicep Curl (Machine)',s:[{w,r}]}]});
let s=L.sessions([mk(5,150,9)],'Bicep Curl (Machine)');a.equal(Math.round(s[0].e1),195);
for(const g of['strength','muscle','reps','stamina'])console.log(g,L.target(s,g,'lb',now,'Bicep Curl (Machine)'));
a.equal(L.verdict(L.sessions([30,20,10,1].map((d,i)=>mk(d,100+i*5,8)),'Bicep Curl (Machine)'),'e1',now).k,'up');
// synthetic Strong CSV
const p=n=>String(n).padStart(2,'0');let csv='Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n';
for(let i=0;i<40;i++){const d=new Date(now-(200-i*5)*D),ds=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} 18:10:0${i%10}`,n=i%2?'"Back & Biceps, Heavy"':'Shoulders and Traps';for(const[x,w]of i%2?[['Bicep Curl (Machine)',100+i],['Hip Adductor (Machine)',140],['Chest Press (Machine)',160-i]]:[['Leg Extension (Machine)',120+i],['Seated Row (Machine)',100]])for(let j=1;j<4;j++)csv+=`${ds},${n},1h 5m,${x},${j===1?'W':j-1},${w},${8+i%3},0,0,,,\n${ds},${n},1h 5m,${x},Rest Timer,0,0,0,120,,,\n`}
fs.writeFileSync(sp+'s.csv',csv);const P=L.parseStrong(csv,'lb');a.equal(P.length,40);a.equal(P[0].dur,3900);a.equal(P[0].ex[0].s.length,3);
const mock=`<script>{const S=window.__S={},subs=[];const snap=(id,v)=>({id,exists:!!v,data:()=>v,metadata:{fromCache:false}});const fire=()=>subs.forEach(f=>f());
const doc=p=>{if(p.split('/').length%2)throw TypeError(p);return{set:async v=>{if(JSON.stringify(v).length>262144)throw{code:'invalid_argument'};S[p]=v;setTimeout(fire)},delete:async()=>{delete S[p];setTimeout(fire)},onSnapshot(f){const g=()=>f(snap(p,S[p]));subs.push(g);setTimeout(g,50)}}};
const db={doc,collection(c){if(!(c.split('/').length%2))throw TypeError(c);return{onSnapshot(f){const g=()=>f({docs:Object.keys(S).filter(k=>k.startsWith(c+'/')).map(k=>snap(k.slice(c.length+1),S[k])),metadata:{fromCache:false}});subs.push(g);setTimeout(g,50)}}}};
window.claude={use:async n=>n==='db'?db:n==='user'?{id:async()=>'u1'}:null}}</script>`;
const srv=http.createServer((q,r)=>{const f=q.url.split('?')[0].slice(1)||'index.html';try{let b=fs.readFileSync(ROOT+f,'utf8');if(f==='index.html')b=b.replace('<script src="lib.js">',mock+'<script src="lib.js">');r.setHeader('content-type',f.endsWith('js')?'text/javascript':'text/html');r.end(b)}catch{r.statusCode=404;r.end()}}).listen(8123);
(async()=>{const b=await chromium.launch(),g=await b.newPage({viewport:{width:390,height:844}}),errs=[];g.on('pageerror',e=>errs.push(e.message));const shot=n=>g.screenshot({path:sp+n+'.png'}),ov=async n=>{const o=await g.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)console.log('OVERFLOW',n,o)};
await g.goto('http://localhost:8123/');await g.click('text=Get stronger');await shot('1');await g.click('text=Set my goal');await g.waitForTimeout(200);
await g.setInputFiles('#csv',sp+'s.csv');await g.waitForSelector('text=40 workouts ready');await g.click('button:text-is("Import")');await g.waitForTimeout(600);await shot('2');await ov('progress');
await g.click('.li:has-text("Bicep Curl")');await g.waitForTimeout(100);await shot('3');await ov('ex');
await g.click('nav >> text=Train');await shot('4');await ov('train');
await g.click('.card:has-text("Back & Biceps, Heavy") >> text=Start');await g.click('.ck >> nth=0');await g.waitForTimeout(400);await shot('5');await ov('active');
await g.click('text=Add exercise');await g.fill('#q','lat pull');await g.click('.li >> nth=0');a.equal(await g.locator('.ex').count(),4);
await g.fill('#w-3-0','100');await g.fill('#r-3-0','10');await g.click('.ex >> nth=3 >> .ck >> nth=0');await g.waitForTimeout(900);
const n=await g.evaluate(()=>Object.keys(__S));console.log(n);
await g.click('text=Finish');await g.waitForTimeout(300);await shot('6');
await g.click('nav >> text=History');a.match(await g.textContent('main'),/41 workouts/);await g.click('.li >> nth=1');await g.click('button:text-is("Edit")');await g.fill('#r-0-1','99');await g.click('.yel:text-is("Save")');await g.waitForTimeout(200);a.match(await g.textContent('main'),/× 99/);
await g.click('text=Delete');await g.waitForTimeout(100);a.match(await g.textContent('main'),/40 workouts/);await g.click('text=Undo');a.match(await g.textContent('main'),/41 workouts/);
await g.click('nav >> text=Goal');await g.selectOption('#tn','Bicep Curl (Machine)');await g.fill('#tw','200');await g.fill('#tr','5');await g.fill('#tb','2027-03-01');await g.click('text=Save target');await shot('7');
await g.emulateMedia({colorScheme:'dark'});await g.setViewportSize({width:1000,height:800});await shot('8');await g.setViewportSize({width:360,height:700});for(const t of['Train','Goal','History','Progress']){await g.click('nav >> text='+t);await ov(t)}
console.log('errors',errs);a.equal(errs.length,0);await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
