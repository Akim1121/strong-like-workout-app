{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const ls={get(k,d){try{return JSON.parse(localStorage.getItem('lift.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('lift.'+k,JSON.stringify(v))}catch{}}};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const dev=ls.get('dev')||uid();ls.set('dev',dev);
// Data. "out" holds every change not yet confirmed by the server, so a dead zone in the gym loses nothing.
let db=null,base='',out=ls.get('out',{}),remote={cfg:ls.get('cfg',null),active:null,workouts:{},templates:{}},loaded={cfg:false,workouts:false},mode='load',syncErr='',flushing=false;
let cfg=null,ws=[],where={},tpls=[],act=null;
let view='train',arg=null,draft=null,q='',mus='',metric=null,imp=null,sum=null,ob={goal:'',unit:'lb',days:3},undoFn=null,tt,pick=null;
const lists={w:'workouts',t:'templates'};
function derive(){
 cfg=out.cfg||remote.cfg;
 const all=k=>{const o={...remote[lists[k]]};for(const p in out)if(p.startsWith(k+'/')){const id=p.slice(2);if(out[p])o[id]=out[p];else delete o[id]}return o};
 ws=[];where={};const W=all('w'),seen=new Set();for(const d in W)for(const w of W[d].items||[])if(!seen.has(w.id)){seen.add(w.id);ws.push(w);where[w.id]=d}
 ws.sort((a,b)=>a.t-b.t);const T=all('t');tpls=Object.keys(T).map(id=>({id,...T[id]})).sort((a,b)=>a.name.localeCompare(b.name));
 const a=out.active&&(!remote.active||out.active.at>=remote.active.at)?out.active:remote.active;act=a&&!a.none?a:null;docs=W}
let docs={};
function put(path,data){out[path]=data;ls.set('out',out);if(path==='cfg')ls.set('cfg',data);derive();soon(path==='active'?700:0)}
let ft;function soon(ms){clearTimeout(ft);ft=setTimeout(flush,ms)}
const ref=p=>p==='cfg'?db.doc(base+'/settings'):p==='active'?db.doc(base+'/active'):db.doc(base+'/lists/'+lists[p[0]]+'/'+p.slice(2));
async function flush(){if(!db||flushing)return;flushing=true;
 try{for(const p of Object.keys(out)){const v=out[p];if(p==='active'&&remote.active&&remote.active.at>v.at){delete out[p];continue}
  if(v)await ref(p).set(JSON.parse(JSON.stringify(v)));else await ref(p).delete();
  if(p==='cfg'||p==='active')remote[p]=v;else if(v)remote[lists[p[0]]][p.slice(2)]=v;else delete remote[lists[p[0]]][p.slice(2)];
  if(out[p]===v)delete out[p];ls.set('out',out)}syncErr=''}
 catch(e){syncErr=e?.code==='quota_exceeded'?'Storage is full. New changes are saved on this device only.':'Not synced yet. Changes are safe on this device and will retry.';clearTimeout(ft);ft=setTimeout(flush,15000)}
 flushing=false;status();if(!syncErr&&Object.keys(out).length)soon(300)}
function status(){const m=mode==='local'?'Sync isn’t available here. Workouts are saved in this browser only.':mode==='slow'?'Can’t reach your saved data yet. Still trying.':syncErr;$('sync').hidden=!m;$('sync').textContent=m}
const busy=()=>{const e=document.activeElement;return e&&/INPUT|TEXTAREA|SELECT/.test(e.tagName)&&$('app').contains(e)};
function changed(){derive();if(!busy())render()}
async function connect(){
 const slow=setTimeout(()=>{if(mode==='load'){mode='slow';status()}},10000);
 let d=null,u=null,id=null;try{[d,u]=await Promise.all([claude.use('db'),claude.use('user')]);id=await u?.id()}catch{}
 if(!d||!id){clearTimeout(slow);mode='local';loaded={cfg:true,workouts:true};status();changed();return}
 db=d;base='data/users/'+id;
 const ok=k=>{loaded[k]=true;if(loaded.cfg&&loaded.workouts){clearTimeout(slow);mode='on';status()}};
 const dead=()=>{syncErr='Sync stopped. Reload the page to reconnect. Changes are safe on this device.';status()};
 ref('cfg').onSnapshot(s=>{if(s.exists){remote.cfg=s.data();ls.set('cfg',remote.cfg)}if(!s.metadata.fromCache)ok('cfg');changed()},dead);
 ref('active').onSnapshot(s=>{if(!s.exists)return;const r=s.data();if(r.dev===dev&&act&&r.at<=act.at)return;remote.active=r;changed()},dead);
 for(const k in lists)db.collection(base+'/lists/'+lists[k]).onSnapshot(s=>{const o={};s.docs.forEach(x=>o[x.id]=x.data());if(s.metadata.fromCache&&!s.docs.length)return;remote[lists[k]]=o;if(k==='w'&&!s.metadata.fromCache)ok('workouts');changed()},dead);
 flush()}
// Helpers
const goal=()=>GOALS[cfg?.goal]||GOALS.muscle,gk=()=>GOALS[cfg?.goal]?cfg.goal:'muscle',U=()=>cfg?.unit||'lb';
const f1=n=>(Math.round(n*10)/10).toLocaleString(),mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const dt=(t,o={month:'short',day:'numeric'})=>new Date(t).toLocaleDateString(undefined,new Date(t).getFullYear()===new Date().getFullYear()?o:{...o,year:'numeric'});
const ago=t=>{const a=new Date(),b=new Date(t);a.setHours(12,0,0,0);b.setHours(12,0,0,0);const d=Math.round((a-b)/DAY);return d<=0?'today':d===1?'yesterday':d+' days ago'};
const setTxt=(n,s)=>timed(n)?s.r+' s':s.w?`${f1(s.w)} × ${s.r}`:s.r+' reps';
const mName={e1:'Estimated max',reps:'Reps at current weight',total:'Total reps',vol:'Volume'};
const tag=v=>`<span class="tag ${v.k}">${esc(v.label)}</span>`;
const restOf=n=>cfg?.rest?.[n]||goal().rest;
const setCfg=o=>put('cfg',{...cfg,...o});
const saveAct=()=>{act.at=Date.now();act.dev=dev;put('active',act)};
function toast(m,undo){undoFn=undo||null;const t=$('toast');t.hidden=false;t.firstElementChild.textContent=m;t.lastElementChild.hidden=!undo;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?7000:3800)}
function go(v,a=null){view=v;arg=a;metric=null;q='';mus='';history.replaceState(null,'','#'+(['train','progress','history','goal'].includes(v)?v:'train'));render();scrollTo(0,0)}
// Views
function barbell(done,aim){const n=Math.max(aim,1),cols=['#ffc629','#e23b45','#fff','#35b36b'];let s='';
 for(let i=0;i<Math.min(n,7);i++){const h=170-i*14,on=i<done,x=74+i*31;for(const side of[1,-1]){const X=side>0?400+x:400-x-26,c=cols[i%4];
  s+=on?`<rect x="${X}" y="${110-h/2}" width="26" height="${h}" rx="7" fill="${c}"/><rect x="${X+(side>0?18:0)}" y="${110-h/2}" width="8" height="${h}" rx="4" fill="#0002"/>`:`<rect x="${X+1.5}" y="${111.5-h/2}" width="23" height="${h-3}" rx="6" fill="none" stroke="#ffffff80" stroke-width="3" stroke-dasharray="7 6"/>`}}
 return`<svg viewBox="70 10 660 200" role="img" aria-label="Barbell with ${done} of ${n} plates loaded"><rect x="70" y="103" width="660" height="14" rx="3" fill="#cfd6e4"/><rect x="70" y="111" width="660" height="6" fill="#9ba6bd"/><rect x="456" y="96" width="14" height="28" rx="3" fill="#e9edf5"/><rect x="330" y="96" width="14" height="28" rx="3" fill="#e9edf5"/>${s}</svg>`}
const V={
load:()=>`<div class="wrap"><section><h1>Lift log</h1><p class="sub">Opening your saved workouts…</p></section></div>`,
setup:()=>`<div class="wrap"><section><h1>What are you training for?</h1><p class="sub" style="margin:8px 0 18px">This sets your reps, rest and targets. You can change it any time.</p>${goalOpts(ob.goal)}
 <div class="two"><label>Workouts a week you’ll really do<select id="obdays" data-c="obdays">${[1,2,3,4,5,6,7].map(n=>`<option ${n===ob.days?'selected':''}>${n}</option>`).join('')}</select></label><label>Weights in<select id="obunit" data-c="obunit"><option value="lb">Pounds</option><option value="kg" ${ob.unit==='kg'?'selected':''}>Kilograms</option></select></label></div>
 <button class="pri big" style="margin-top:20px" data-a="obsave" ${ob.goal?'':'disabled'}>${ob.goal?'Set my goal':'Pick a goal first'}</button></section></div>`,
train(){const now=Date.now(),wk=ws.filter(w=>w.t>=weekStart(now)).length,aim=cfg.days||3,last=ws[ws.length-1];
 const card=(t,mine)=>{const l=[...ws].reverse().find(w=>w.name===t.name);return`<div class="card"><h3>${esc(t.name)}</h3><p class="sub">${esc(t.ex.map(x=>x.n).join(', '))}${l?`<br>Last done ${ago(l.t)}`:''}</p><div class="row"><button class="pri grow" data-a="start" data-id="${esc(t.id)}">Start</button><button data-a="${mine?'tedit':'tcopy'}" data-id="${esc(t.id)}">${mine?'Edit':'Customize'}</button></div></div>`};
 return`<div class="hero"><div class="wrap"><h1>${wk} of ${aim} workout${aim>1?'s':''} this week</h1><p>${last?`Last one was ${ago(last.t)}. `:'Each workout loads a plate. '}Goal: ${goal().t.toLowerCase()}.</p></div>${barbell(wk,aim)}</div><div class="wrap">
 <section>${act?`<button class="yel big" data-a="resume">Resume ${esc(act.name)}</button>`:`<button class="pri big" data-a="start">Start an empty workout</button>`}</section>
 ${!ws.length&&loaded.workouts?`<section class="card"><h3>Bring your Strong history</h3><p>In Strong, open Profile, then settings, and look for the export option. Save the CSV file, then choose it here. Your trends start with everything you’ve already logged.</p><div>${fileBtn}</div></section>`:''}
 <section><div class="row sp"><h2>My templates</h2><button class="txt" data-a="tnew">New template</button></div>${tpls.length?`<div class="grid" style="margin-top:8px">${tpls.map(t=>card(t,1)).join('')}</div>`:'<p class="sub">None yet. Customize a preset below, or save any finished workout as a template.</p>'}</section>
 <section><h2>Presets</h2><div class="grid">${PRESETS.map(t=>card(t)).join('')}</div></section></div>`},
active(){const now=Date.now();return`<div class="bar"><div class="wrap row sp"><button class="txt" data-a="tab" data-v="train">Back</button><b class="num" id="el" style="font-size:22px">${act.edit?'Editing':''}</b><button class="yel" data-a="finish">${act.edit?'Save':'Finish'}</button></div></div><div class="wrap">
 <label>Workout name<input id="aname" data-i="aname" value="${esc(act.name)}"></label>
 ${act.ex.map((x,i)=>{const ss=sessions(ws.filter(w=>w.id!==act.edit),x.n),l=ss[ss.length-1],tg=act.edit?null:target(ss,gk(),U(),now,x.n),T=timed(x.n);let wi=-1;
 return`<div class="ex"><div class="row sp"><button class="txt" style="padding-left:0;text-align:left" data-a="exopen" data-n="${esc(x.n)}"><h3>${esc(x.n)}</h3></button><div class="row"><button data-a="exup" data-i="${i}" aria-label="Move ${esc(x.n)} up" ${i?'':'disabled'}>↑</button><button class="bad" data-a="exdel" data-i="${i}">Remove</button></div></div>
 ${act.edit?'':`<div class="tip">${tg?esc(tg.why):'First time logging this. Pick a weight you control for '+goal().lo+' or more reps.'}</div>`}
 <div class="set h"><span>Set</span><span>Last time</span><span>${T?'Added '+U():U()}</span><span>${T?'Seconds':'Reps'}</span><span>Done</span></div>
 ${x.s.map((s,j)=>{if(!s.k)wi++;const p=s.k?null:l?.sets[wi],g=plan(x,j,tg);return`<div class="set ${s.d?'done':''}"><button data-a="warm" data-i="${i}" data-j="${j}" aria-label="${s.k?'Warm-up set. Tap for working set':'Set '+(wi+1)+'. Tap for warm-up'}">${s.k?'W':wi+1}</button><span class="sub">${p?setTxt(x.n,p):'–'}</span><input id="w-${i}-${j}" data-i="w" data-x="${i}" data-j="${j}" inputmode="decimal" aria-label="Weight" value="${esc(s.w??'')}" placeholder="${g?g.w||'0':''}"><input id="r-${i}-${j}" data-i="r" data-x="${i}" data-j="${j}" inputmode="numeric" aria-label="${T?'Seconds':'Reps'}" value="${esc(s.r??'')}" placeholder="${g?g.r:''}"><button class="ck" data-a="check" data-i="${i}" data-j="${j}" aria-pressed="${!!s.d}" aria-label="Set done">✓</button></div>`}).join('')}
 <div class="row" style="margin-top:8px"><button data-a="addset" data-i="${i}">Add set</button><button data-a="delset" data-i="${i}">Remove last</button><button data-a="addwarm" data-i="${i}">Add warm-up</button>${act.edit?'':`<select id="rs-${i}" data-c="rest" data-n="${esc(x.n)}" style="width:auto" aria-label="Rest time">${[...new Set([30,45,60,75,90,105,120,150,180,210,240,300,restOf(x.n)])].sort((a,b)=>a-b).map(s=>`<option value="${s}" ${s===restOf(x.n)?'selected':''}>Rest ${mmss(s)}</option>`).join('')}</select>`}</div></div>`}).join('')}
 <section><button class="big" data-a="pick">Add exercise</button><label>Notes<textarea id="anote" data-i="note" rows="2">${esc(act.note)}</textarea></label><p class="sub" style="margin-top:12px">Grey numbers are targets, not records. Only sets you tick are saved. After your top set, the rest are planned about 10% lighter.</p><button class="txt bad" data-a="discard">${act.edit?'Cancel editing':'Discard workout'}</button></section></div>`},
pick(){const last=[...new Set([...ws].reverse().flatMap(w=>w.ex.map(x=>x.n)))],all=[...new Set([...last,...Object.keys(cfg?.custom||{}),...Object.keys(MUSCLE)])];
 return`<div class="bar"><div class="wrap"><div class="row"><button class="txt" data-a="pickback">Back</button><input class="grow" id="q" data-i="q" placeholder="Search exercises" aria-label="Search exercises" value="${esc(q)}"></div><div class="chips">${['',...MUSCLES].map(m=>`<button data-a="mus" data-v="${m}" aria-pressed="${m===mus}">${m||'All'}</button>`).join('')}</div></div></div><div class="wrap" id="res">${results(all)}</div>`},
sum(){const s=sum;return`<div class="hero" style="padding-bottom:26px"><div class="wrap"><h1>${esc(s.w.name)}: done</h1><p>${s.sets} working set${s.sets===1?'':'s'}${s.w.dur?` in ${Math.max(1,Math.round(s.w.dur/60))} min`:''}. ${s.prs?`${s.prs} new record${s.prs>1?'s':''}.`:'No new records today.'}</p></div></div><div class="wrap"><section><h2>Against last time</h2><div class="list">${s.rows.map(r=>`<div><div class="row sp"><b>${esc(r.n)}</b><span class="tag ${r.k}">${esc(r.label)}</span></div><p class="sub">${esc(r.txt)}</p></div>`).join('')}</div></section><section class="row"><button class="pri" data-a="tab" data-v="progress">See progress</button><button data-a="totpl" data-id="${esc(s.w.id)}">Save as template</button></section></div>`},
progress(){const now=Date.now();if(!ws.length)return`<div class="wrap"><section><h1>No workouts yet</h1><p class="sub" style="margin:8px 0 16px">Import your Strong history to see trends right away. Otherwise a lift needs 4 sessions over at least 2 weeks before I call a trend.</p>${fileBtn}</section></div>`;
 const names=[...new Set([...ws].reverse().flatMap(w=>w.ex.map(x=>x.n)))],L=names.map(n=>{const ss=sessions(ws,n);return{n,ss,v:verdict(ss,goal().metric,now)}}).filter(l=>l.ss.length);
 const rec=L.filter(l=>now-l.ss[l.ss.length-1].t<90*DAY),c=k=>rec.filter(l=>l.v.k===k).length,wk=weeks(ws,now,12),first=ws[0].t,span=Math.max(1,Math.min(4,(now-first)/(7*DAY))),avg=ws.filter(w=>now-w.t<28*DAY).length/span,aim=cfg.days||3;
 const head=c('up')+c('flat')+c('down')?`${c('up')} up, ${c('flat')} flat, ${c('down')} down`:'Too early to call',mx=Math.max(...wk.map(w=>w.c),aim,1),ms=muscleSets(ws,now,cfg.custom),mk=MUSCLES.filter(m=>m!=='Other'&&m!=='Cardio');
 const ord={down:0,flat:1,up:2,none:3};rec.sort((a,b)=>ord[a.v.k]-ord[b.v.k]);
 return`<div class="hero" style="padding-bottom:26px"><div class="wrap"><h1>${head}</h1><p>${now-first<14*DAY?'Keep logging. Trends need 4 sessions over at least 2 weeks.':avg<aim*.75?`You planned ${aim} workouts a week and averaged ${f1(avg)} over the last 4. Fix that before you change anything else.`:`You averaged ${f1(avg)} workouts a week over the last 4. That’s ${avg>=aim?'on plan':'close to plan'}.`}</p></div></div><div class="wrap">${targetBox(now)}
 <section><h2>Your lifts, last 90 days</h2>${rec.map(l=>`<button class="li" data-a="exopen" data-n="${esc(l.n)}"><span class="row sp"><b>${esc(l.n)}</b>${tag(l.v)}</span><span class="sub">Last: ${setTxt(l.n,l.ss[l.ss.length-1].top)}, ${ago(l.ss[l.ss.length-1].t)}</span></button>`).join('')||'<p class="sub">Nothing logged in the last 90 days.</p>'}</section>
 <div class="two"><section><h2>Sets per muscle, weekly average</h2>${mk.map(m=>{const v=ms[m]||0;return`<div class="hb"><span>${m}</span><div class="tr"><i style="width:${Math.min(100,v*5)}%"></i></div><span>${f1(v)}</span></div>`}).join('')}<p class="sub" style="margin-top:10px">Last 4 weeks. The dashed line is 10 sets, a common rule of thumb for growth. Each set counts for its main muscle only.</p></section>
 <section><h2>Workouts per week</h2><div class="wk">${wk.map(w=>`<div title="Week of ${dt(w.t)}: ${w.c}">${w.c||''}<i style="height:${w.c/mx*92}px"></i></div>`).join('')}</div><div class="row sp sub"><span>${dt(wk[0].t)}</span><span>This week</span></div></section></div>
 ${L.length>rec.length?`<section><h2>Dropped for 90 days or more</h2>${L.filter(l=>!rec.includes(l)).slice(0,20).map(l=>`<button class="li" data-a="exopen" data-n="${esc(l.n)}"><b>${esc(l.n)}</b> <span class="sub">${dt(l.ss[l.ss.length-1].t)}</span></button>`).join('')}</section>`:''}</div>`},
ex(){const n=arg.n,now=Date.now(),ss=sessions(ws,n),m=metric||(timed(n)?'reps':goal().metric),v=verdict(ss,m,now),tg=target(ss,gk(),U(),now,n),mu=muscleOf(n,cfg.custom),best=ss.length?ss.reduce((a,b)=>b.e1>a.e1?b:a):0,hv=ss.length?ss.reduce((a,b)=>b.top.w>a.top.w?b:a):0;
 return`<div class="wrap"><section><button class="txt" style="padding-left:0" data-a="back">Back</button><h1>${esc(n)}</h1>${ss.length?`<div class="row" style="margin:10px 0">${tag(v)}</div><p>${esc(advice(v,gk()))}</p>${tg?`<div class="tip"><b>Next time: ${esc(setTxt(n,tg))}</b><br>${esc(tg.why)}</div>`:''}
 <div class="chips" style="margin-top:14px">${(timed(n)?['reps']:['e1','reps','total','vol']).map(k=>`<button data-a="metric" data-v="${k}" aria-pressed="${k===m}">${timed(n)?'Seconds':mName[k]}</button>`).join('')}</div><div id="cap"></div><div class="chart"><svg id="ch" role="img" aria-label="${mName[m]} over time. Every session is listed below."></svg></div>
 ${m==='e1'?'<p class="sub">Estimated one-rep max from your best set. It gets rough above 12 reps.</p>':m==='vol'?'<p class="sub">Volume rises when you add sets, so it does not show strength by itself.</p>':''}
 </section><section><h2>Records</h2><div class="list">${best.e1?`<div class="row sp"><span>Best estimated max</span><b>${f1(best.e1)} ${U()} <span class="sub">(${setTxt(n,best.best)}, ${dt(best.t)})</span></b></div><div class="row sp"><span>Heaviest set</span><b>${setTxt(n,hv.top)} <span class="sub">${dt(hv.t)}</span></b></div>`:`<div class="row sp"><span>Best set</span><b>${Math.max(...ss.map(s=>s.maxr))} ${timed(n)?'seconds':'reps'}</b></div>`}</div></section>
 <section><h2>Every session</h2><div class="list">${[...ss].reverse().slice(0,60).map(s=>`<div class="row sp"><span>${dt(s.t)}</span><span>${s.sets.map(z=>setTxt(n,z)).join(', ')}</span></div>`).join('')}</div></section>`:'<p class="sub">You haven’t logged this one yet.</p></section>'}
 <section><label>Main muscle<select id="exm" data-c="exm">${MUSCLES.map(x=>`<option ${x===mu?'selected':''}>${x}</option>`).join('')}</select></label></section></div>`},
history(){return`<div class="wrap"><section><h1>History</h1><p class="sub" style="margin:6px 0 14px">${ws.length} workout${ws.length===1?'':'s'} logged</p>${[...ws].reverse().slice(0,arg?.n||40).map(w=>`<button class="li" data-a="wopen" data-id="${esc(w.id)}"><span class="row sp"><b>${esc(w.name)}</b><span class="sub">${dt(w.t,{weekday:'short',month:'short',day:'numeric'})}</span></span><span class="sub">${esc(w.ex.map(x=>x.n).join(', '))}</span></button>`).join('')}${ws.length>(arg?.n||40)?`<button class="big" style="margin-top:14px" data-a="more">Show more</button>`:''}</section></div>`},
w(){const w=ws.find(x=>x.id===arg.id);if(!w)return V.history();return`<div class="wrap"><section><button class="txt" style="padding-left:0" data-a="tab" data-v="history">Back</button><h1>${esc(w.name)}</h1><p class="sub">${dt(w.t,{weekday:'long',month:'long',day:'numeric'})}${w.dur?`, ${Math.round(w.dur/60)} minutes`:''}</p>${w.note?`<div class="tip">${esc(w.note)}</div>`:''}<div class="list" style="margin-top:14px">${w.ex.map(x=>`<div><b>${esc(x.n)}</b><br><span class="sub">${x.s.map(s=>(s.k?'warm-up ':'')+setTxt(x.n,s)).join(', ')}</span></div>`).join('')}</div></section><section class="row"><button class="pri" data-a="again" data-id="${esc(w.id)}">Do it again</button><button data-a="wedit" data-id="${esc(w.id)}">Edit</button><button data-a="totpl" data-id="${esc(w.id)}">Save as template</button><button class="bad" data-a="wdel" data-id="${esc(w.id)}">Delete</button></section></div>`},
goal(){const t=cfg.target||{},opts=[...new Set([...ws].reverse().flatMap(w=>w.ex.map(x=>x.n)).concat(Object.keys(MUSCLE)))].filter(n=>!timed(n));return`<div class="wrap"><section><h1>Your goal</h1><p class="sub" style="margin:6px 0 16px">Changing it updates every target and rest time.</p>${goalOpts(cfg.goal)}<label>Workouts a week<select id="days" data-c="days">${[1,2,3,4,5,6,7].map(n=>`<option ${n===(cfg.days||3)?'selected':''}>${n}</option>`).join('')}</select></label></section>
 <section><h2>One lift to aim at</h2><p class="sub">Name a weight, reps and date. Progress shows whether your pace gets you there.</p><label>Lift<select id="tn">${opts.map(n=>`<option ${n===t.n?'selected':''}>${esc(n)}</option>`).join('')}</select></label><div class="row"><label class="grow">Weight (${U()})<input id="tw" inputmode="decimal" value="${esc(t.w??'')}"></label><label class="grow">Reps<input id="tr" inputmode="numeric" value="${esc(t.r??'')}"></label></div><label>By<input id="tb" type="date" value="${esc(t.by??'')}"></label><div class="row" style="margin-top:14px"><button class="pri" data-a="tsave">Save target</button>${t.n?'<button class="bad" data-a="tclear">Remove target</button>':''}</div></section>
 <section><h2>Your data</h2><p class="sub" style="margin-bottom:12px">Importing again is safe. Workouts you already have are skipped.</p><div class="row">${fileBtn}<button data-a="export" ${ws.length?'':'hidden'}>Export CSV</button></div>${ws.length?'':`<label>Weights in<select id="unit" data-c="unit"><option value="lb">Pounds</option><option value="kg" ${U()==='kg'?'selected':''}>Kilograms</option></select></label>`}</section></div>`},
imp(){const w=imp.new;return`<div class="wrap"><section><h1>${w.length?`${w.length} workouts ready to import`:'Nothing new to import'}</h1>${w.length?`<p style="margin:10px 0">${w.reduce((a,b)=>a+b.ex.reduce((c,x)=>c+x.s.length,0),0).toLocaleString()} sets, from ${dt(w[0].t,{month:'short',day:'numeric',year:'numeric'})} to ${dt(w[w.length-1].t,{month:'short',day:'numeric',year:'numeric'})}.${imp.dup?` ${imp.dup} you already have will be skipped.`:''}</p>${imp.tp.length?`<p class="sub">Templates to create from your latest sessions: ${esc(imp.tp.map(t=>t.name).join(', '))}.</p>`:''}`:`<p>All ${imp.dup} workouts in this file are already here.</p>`}<div class="row" style="margin-top:18px">${w.length?'<button class="pri" data-a="impgo">Import</button>':''}<button data-a="tab" data-v="train">${w.length?'Cancel':'Back'}</button></div></section></div>`},
tpl(){return`<div class="wrap"><section><h1>${draft.id?'Edit template':'New template'}</h1><label>Name<input id="dn" data-i="dn" value="${esc(draft.name)}" placeholder="Chest & Biceps"></label><div class="list" style="margin-top:16px">${draft.ex.map((x,i)=>`<div class="row"><b class="grow">${esc(x.n)}</b><select id="ds-${i}" data-c="ds" data-i="${i}" style="width:auto" aria-label="Sets">${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}" ${n===x.sets?'selected':''}>${n} set${n>1?'s':''}</option>`).join('')}</select><button data-a="dup" data-i="${i}" ${i?'':'disabled'} aria-label="Move up">↑</button><button class="bad" data-a="ddel" data-i="${i}">Remove</button></div>`).join('')||'<p class="sub">Add the exercises you want in this workout.</p>'}</div><button class="big" style="margin-top:14px" data-a="pick">Add exercise</button><div class="row" style="margin-top:18px"><button class="pri" data-a="dsave">Save template</button><button data-a="tab" data-v="train">Cancel</button>${draft.id?'<button class="bad" data-a="dkill">Delete</button>':''}</div></section></div>`}};
const fileBtn='<label class="file pri">Import Strong CSV<input type="file" id="csv" accept=".csv,text/csv,text/plain"></label>';
function goalOpts(k){return Object.entries(GOALS).map(([g,o])=>`<button class="opt" data-a="goal" data-v="${g}" aria-pressed="${g===k}"><b>${o.t}</b><span>${o.d}</span></button>`).join('')}
function results(all){const t=q.trim().toLowerCase().split(/\s+/),r=all.filter(n=>(!mus||muscleOf(n,cfg.custom)===mus)&&t.every(w=>n.toLowerCase().includes(w))),ex=q.trim()&&!all.some(n=>n.toLowerCase()===q.trim().toLowerCase());
 return r.slice(0,150).map(n=>`<button class="li" data-a="choose" data-n="${esc(n)}"><b>${esc(n)}</b> <span class="sub">${muscleOf(n,cfg.custom)}</span></button>`).join('')+(ex?`<section><button class="pri" data-a="create">Create “${esc(q.trim())}”</button><p class="sub">${mus?'Main muscle: '+mus:'Its muscle is guessed from the name. You can change it on its page.'}</p></section>`:'')}
function targetBox(now){const t=cfg.target;if(!t?.n)return`<section class="card"><h3>Aim at one lift</h3><p class="sub">Set a weight and a date, and this shows whether you’ll make it.</p><div><button data-a="tab" data-v="goal">Set a target</button></div></section>`;
 const ss=sessions(ws,t.n),bw=!t.w,val=s=>bw?s.maxr:s.e1,goalV=bw?t.r:e1(t.w,t.r),hit=ss.some(s=>s.sets.some(z=>z.w>=t.w&&z.r>=t.r)),rec=ss.filter(s=>now-s.t<90*DAY),cur=rec.length?Math.max(...rec.map(val)):0,by=t.by?+new Date(t.by+'T12:00'):0;let m;
 if(hit)m='Done. You’ve hit it. Set a harder one.';else if(rec.length<4||rec[rec.length-1].t-rec[0].t<14*DAY)m='Not enough recent sessions to project a date. It takes 4 over at least 2 weeks.';
 else{const f=fit(rec.map(s=>({t:s.t,v:val(s)}))),n=f.at(now),d=f.m>0?now+Math.max(0,goalV-n)/f.m:Infinity;m=d-now>730*DAY?'At your current pace you won’t get there. The trend is flat or falling.':`At your current pace: around ${dt(d)}.${by?d<=by?' That’s in time.':` That’s about ${Math.max(1,Math.ceil((d-by)/(7*DAY)))} weeks late.`:''}`}
 return`<section><div class="row sp"><h2>${esc(t.n)}: ${t.w?f1(t.w)+' '+U()+' × '+t.r:t.r+' reps'}</h2><span class="sub">${by?'by '+dt(by):''}</span></div><div class="meter"><i style="width:${hit?100:Math.min(99,cur/goalV*100)}%"></i></div><p>${m}</p>${hit?'':`<p class="sub">Best in 90 days: ${f1(cur)} ${bw?'reps':U()+' estimated max'}. Target: ${f1(goalV)}.</p>`}</section>`}
// Top set gets the target; later sets are back-offs about 10% lighter. Warm-ups are 50% then 75%.
function plan(x,j,tg){if(!tg)return null;const s=x.s[j];if(s.k){const k=x.s.slice(0,j).filter(z=>z.k).length;return tg.w?{w:Math.max(0,rnd(tg.w*(k?0.75:0.5),U())),r:k?4:8}:{w:0,r:5}}
 return x.s.slice(0,j).some(z=>!z.k)&&tg.w&&!timed(x.n)&&gk()!=='reps'?{w:Math.max(step(U()),rnd(tg.w*.9,U())),r:tg.r}:tg}
function render(){if(!cfg){view==='setup'||(view=loaded.cfg?'setup':'load')}else if(view==='setup'||view==='load')view='train';
 if(view==='active'&&!act)view='train';if(view==='tpl'&&!draft)view='train';if(view==='sum'&&!sum)view='train';if(view==='imp'&&!imp)view='train';
 $('app').innerHTML=V[view]();const tabs=[['train','Train'],['progress','Progress'],['history','History'],['goal','Goal']],cur={active:'train',tpl:'train',sum:'train',imp:'train',ex:'progress',w:'history',pick:'train'}[view]||view;
 $('nav').hidden=!cfg;$('nav').innerHTML=tabs.map(([v,l])=>`<button data-a="tab" data-v="${v}" ${v===cur?'aria-current="page"':''}>${l}</button>`).join('');if(view==='ex')draw();tick()}
function draw(){const svg=$('ch');if(!svg)return;const n=arg.n,m=metric||(timed(n)?'reps':goal().metric),p=series(sessions(ws,n),m).slice(-80),W=svg.clientWidth||340,H=230,L=46,R=14,T=14,B=28,cap=$('cap'),bw=m==='e1'&&!p.some(q=>q.s.e1),un=timed(n)?'s':m==='e1'&&!bw||m==='vol'?U():'reps';
 if(!p.length)return;let lo=Math.min(...p.map(q=>q.v)),hi=Math.max(...p.map(q=>q.v));const raw=Math.max((hi-lo)/3,hi*.03,1),mag=10**Math.floor(Math.log10(raw)),st=[1,2,5,10].map(k=>k*mag).find(k=>k>=raw);lo=Math.max(0,Math.floor(lo/st)*st);hi=Math.ceil(hi/st)*st;if(hi===lo)hi+=st;
 const t0=p[0].t,t1=p[p.length-1].t,x=t=>t1===t0?(L+W-R)/2:L+(t-t0)/(t1-t0)*(W-L-R),y=v=>T+(hi-v)/(hi-lo)*(H-T-B);let s='';
 for(let v=lo;v<=hi+st/9;v+=st)s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v>=1e4?f1(v/1e3)+'k':f1(v)}</text>`;
 s+=`<text x="${t1===t0?x(t0):L}" y="${H-6}" ${t1===t0?'text-anchor="middle"':''}>${dt(t0)}</text>`+(t1===t0?'':`<text x="${W-R}" y="${H-6}" text-anchor="end">${dt(t1)}</text>`);
 s+=`<polyline fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round" points="${p.map(q=>x(q.t)+','+y(q.v)).join(' ')}"/>`+(p.length<30?p:[p[p.length-1]]).map(q=>`<circle cx="${x(q.t)}" cy="${y(q.v)}" r="4" fill="var(--blue)" stroke="var(--bg)" stroke-width="2"/>`).join('')+'<g id="cur"></g>';svg.innerHTML=s;
 const show=q=>{cap.textContent=`${dt(q.t)}: ${f1(q.v)} ${un}, from ${m==='e1'?setTxt(n,q.s.best):q.s.sets.length+' set'+(q.s.sets.length>1?'s':'')}`;$('cur').innerHTML=`<line x1="${x(q.t)}" x2="${x(q.t)}" y1="${T}" y2="${H-B}" stroke="var(--sub)"/><circle cx="${x(q.t)}" cy="${y(q.v)}" r="6" fill="var(--yel)" stroke="var(--ink)" stroke-width="2"/>`};show(p[p.length-1]);
 svg.onpointermove=svg.onpointerdown=e=>{const X=e.clientX-svg.getBoundingClientRect().left;show(p.reduce((a,b)=>Math.abs(x(b.t)-X)<Math.abs(x(a.t)-X)?b:a))}}
// Rest timer: stores an end time, so it stays right after the phone sleeps.
let ac=null,rang=0;
function beep(){try{for(const d of[0,.25,.5]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.25;o.connect(g).connect(ac.destination);o.start(ac.currentTime+d);o.stop(ac.currentTime+d+.15)}}catch{}try{navigator.vibrate?.([200,100,200])}catch{}}
function tick(){const el=$('el'),now=Date.now();if(el&&act&&!act.edit)el.textContent=mmss(Math.max(0,Math.floor((now-act.t)/1000)));
 const r=$('rest'),e=act?.end;if(!e||now-e>6e5){r.hidden=true;return}r.hidden=false;const left=Math.ceil((e-now)/1000);r.classList.toggle('over',left<=0);r.querySelector('.fill').style.width=left>0?Math.min(100,(1-(e-now)/(act.len*1000))*100)+'%':0;$('rt').textContent=left>0?mmss(left):left>-3?'Go':`Go, ${mmss(-left)} over`;if(left<=0&&rang!==e){rang=e;if(left>-3)beep()}}
setInterval(tick,250);
let wl=null;async function awake(){try{if(act&&view==='active'&&!document.hidden&&(!wl||wl.released))wl=await navigator.wakeLock?.request('screen')}catch{}}
// Actions
function begin(name,ex){act={id:uid(),t:Date.now(),name,ex:ex.map(x=>({n:x.n,s:Array.from({length:x.sets||3},()=>({}))})),note:'',at:0};saveAct();go('active')}
const nm=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)&&n>=0?n:0};
function saveW(w,id){const d=where[id];if(d&&docs[d])put('w/'+d,{items:docs[d].items.map(x=>x.id===id?w:x)});else put('w/'+w.id,{items:[w]})}
function newTpl(name,ex){const id=uid();put('t/'+id,{name,ex});return id}
function finish(){const done=act.ex.map(x=>({n:x.n,s:x.s.filter(s=>s.d).map(s=>({w:nm(s.w),r:Math.round(nm(s.r)),...(s.k?{k:'w'}:{})}))})).filter(x=>x.s.length);
 if(!done.length)return toast('Tick at least one set first.');
 const w={id:act.edit||act.id,t:act.t,name:act.name.trim()||'Workout',dur:act.edit?act.dur||0:Math.round((Date.now()-act.t)/1000),ex:done,...(act.note?{note:act.note}:{})},before=ws.filter(x=>x.id!==w.id),edit=act.edit;
 let prs=0;const rows=done.filter(x=>work(x).length).map(x=>{const ss=sessions(before,x.n),c=sessions([w],x.n)[0],l=ss[ss.length-1];if(!l)return{n:x.n,k:'',label:'First time',txt:`Top set ${setTxt(x.n,c.top)}. That’s your baseline.`};
  const v=s=>c.e1&&l.e1?s.e1:s.maxr,pr=v(c)>Math.max(...ss.map(v))+.01,p=Math.round((v(c)/v(l)-1)*100);if(pr)prs++;const same=c.sets.length===l.sets.length;
  return{n:x.n,k:p>0?'up':p<0?'down':'',label:pr?'New record':p>0?`Up ${p}%`:p<0?`Down ${-p}%`:'Same',txt:`Best set ${setTxt(x.n,c.best)}, last time ${setTxt(x.n,l.best)}. ${same?c.vol&&l.vol?`Volume ${f1(c.vol)} against ${f1(l.vol)} ${U()}.`:'':`Volume isn’t comparable: ${c.sets.length} set${c.sets.length>1?'s':''} against ${l.sets.length}.`}`}});
 saveW(w,edit);put('active',{none:true,at:Date.now(),dev});if(edit)return go('w',{id:w.id});sum={w,rows,prs,sets:done.reduce((a,x)=>a+work(x).length,0)};go('sum')}
const A={
tab:d=>go(d.v),undo(){$('toast').hidden=true;undoFn?.();undoFn=null},
goal(d){if(!cfg){ob.goal=d.v;return render()}setCfg({goal:d.v});render();toast(GOALS[d.v].t+' it is. Targets updated.')},
obsave(){put('cfg',{goal:ob.goal,days:ob.days,unit:ob.unit});go('train')},
start(d){if(act)return toast('Finish or discard the workout in progress first.');const t=[...tpls,...PRESETS].find(x=>x.id===d.id);begin(t?.name||'Workout',t?.ex||[])},
resume:()=>go('active'),
again(d){if(act)return toast('Finish or discard the workout in progress first.');const w=ws.find(x=>x.id===d.id);begin(w.name,w.ex.map(x=>({n:x.n,sets:work(x).length||1})))},
check(d){const x=act.ex[d.i],s=x.s[d.j];if(!s.d){const tg=act.edit?null:target(sessions(ws,x.n),gk(),U(),Date.now(),x.n),g=plan(x,+d.j,tg);if((s.r??'')===''&&g)s.r=g.r;if((s.w??'')===''&&g)s.w=g.w||0;if(!nm(s.r))return toast(timed(x.n)?'Enter the seconds first.':'Enter your reps first.');s.d=1;
  if(!act.edit){try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume()}catch{}act.len=s.k?60:restOf(x.n);act.end=Date.now()+act.len*1000;awake()}}else delete s.d;saveAct();render()},
warm(d){const s=act.ex[d.i].s[d.j];if(s.k)delete s.k;else s.k='w';saveAct();render()},
addset(d){const x=act.ex[d.i],l=x.s[x.s.length-1];x.s.push(l&&!l.k&&(l.r??'')!==''?{w:l.w,r:l.r}:{});saveAct();render()},
delset(d){const x=act.ex[d.i],s=x.s.pop();if(!s)return;saveAct();render();toast('Set removed.',()=>{x.s.push(s);saveAct();render()})},
addwarm(d){const x=act.ex[d.i];x.s.splice(x.s.filter(s=>s.k).length,0,{k:'w'});saveAct();render()},
exup(d){const e=act.ex,i=+d.i;[e[i-1],e[i]]=[e[i],e[i-1]];saveAct();render()},
exdel(d){const i=+d.i,x=act.ex.splice(i,1)[0];saveAct();render();toast(x.n+' removed.',()=>{act.ex.splice(i,0,x);saveAct();render()})},
rest(d){act.end=Math.max(Date.now(),Math.max(act.end,Date.now())+ +d.v*1000);act.len=Math.max(act.len,(act.end-Date.now())/1000);saveAct();tick()},
skip(){delete act.end;saveAct();tick()},finish,
discard(){const a=act;put('active',{none:true,at:Date.now(),dev});go('train');toast(a.edit?'Changes dropped.':'Workout discarded.',()=>{act=a;saveAct();go('active')})},
pick(){pick=view;go('pick')},pickback:()=>go(pick),mus(d){mus=d.v;render()},
choose(d){if(pick==='tpl')draft.ex.push({n:d.n,sets:3});else{act.ex.push({n:d.n,s:[{},{},{}]});saveAct()}go(pick);scrollTo(0,document.body.scrollHeight)},
create(){const n=q.trim().slice(0,80);setCfg({custom:{...cfg.custom,[n]:mus||muscleOf(n)}});A.choose({n})},
exopen(d){go('ex',{n:d.n,from:view,fa:arg})},back:()=>go(arg.from||'progress',arg.fa),metric(d){metric=d.v;render()},
wopen:d=>go('w',{id:d.id}),more(){arg={n:(arg?.n||40)+60};render()},
wedit(d){if(act)return toast('Finish or discard the workout in progress first.');const w=ws.find(x=>x.id===d.id);act={edit:w.id,t:w.t,dur:w.dur,name:w.name,note:w.note||'',ex:w.ex.map(x=>({n:x.n,s:x.s.map(s=>({...s,d:1}))}))};saveAct();go('active')},
wdel(d){const k=where[d.id],old=docs[k],left=old.items.filter(x=>x.id!==d.id);put('w/'+k,left.length?{items:left}:null);go('history');toast('Workout deleted.',()=>{put('w/'+k,old);render()})},
totpl(d){const w=ws.find(x=>x.id===d.id);newTpl(w.name,w.ex.map(x=>({n:x.n,sets:Math.max(1,Math.min(8,work(x).length))})));toast('Saved to My templates.')},
tnew(){draft={name:'',ex:[]};go('tpl')},tedit(d){draft=JSON.parse(JSON.stringify(tpls.find(t=>t.id===d.id)));go('tpl')},tcopy(d){const p=PRESETS.find(t=>t.id===d.id);draft={name:p.name,ex:p.ex.map(x=>({...x}))};go('tpl')},
dup(d){const e=draft.ex,i=+d.i;[e[i-1],e[i]]=[e[i],e[i-1]];render()},ddel(d){draft.ex.splice(+d.i,1);render()},
dsave(){if(!draft.name.trim())return toast('Give it a name.');if(!draft.ex.length)return toast('Add at least one exercise.');put('t/'+(draft.id||uid()),{name:draft.name.trim(),ex:draft.ex});draft=null;go('train')},
dkill(){const{id,...t}=draft;put('t/'+id,null);draft=null;go('train');toast('Template deleted.',()=>{put('t/'+id,t);render()})},
tsave(){const w=nm($('tw').value),r=Math.round(nm($('tr').value));if(!r)return toast('Enter the reps you want.');setCfg({target:{n:$('tn').value,w,r,by:$('tb').value}});go('progress')},
tclear(){const t=cfg.target;setCfg({target:null});render();toast('Target removed.',()=>{setCfg({target:t});render()})},
impgo(){let chunk=[],size=0;const push=()=>{if(chunk.length)put('w/i'+uid(),{items:chunk});chunk=[];size=0};for(const w of imp.new){const n=JSON.stringify(w).length*1.1;if(size+n>9e4)push();chunk.push(w);size+=n}push();imp.tp.forEach(t=>newTpl(t.name,t.ex));const n=imp.new.length;imp=null;go('progress');toast(n+' workouts imported.')},
async export(){const rows=[['Date','Workout Name','Duration','Exercise Name','Set Order',`Weight (${U()})`,'Reps','Seconds','Workout Notes']],p=n=>String(n).padStart(2,'0');for(const w of ws){const d=new Date(w.t);for(const x of w.ex){let i=0;for(const s of x.s)rows.push([`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,w.name,Math.round((w.dur||0)/60)+'m',x.n,s.k?'W':++i,s.w,timed(x.n)?0:s.r,timed(x.n)?s.r:0,w.note||''])}}
 try{const dl=await claude.use('downloads');if(!dl)return toast('Downloads aren’t available here.');await dl.save({filename:'lift-log.csv',data:rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')})}catch{toast('Export cancelled.')}}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset)});
document.addEventListener('input',e=>{const d=e.target.dataset,v=e.target.value;if(d.i==='w'||d.i==='r'){act.ex[d.x].s[d.j][d.i]=v;saveAct()}else if(d.i==='aname'){act.name=v;saveAct()}else if(d.i==='note'){act.note=v;saveAct()}else if(d.i==='dn')draft.name=v;else if(d.i==='q'){q=v;const last=[...new Set([...ws].reverse().flatMap(w=>w.ex.map(x=>x.n)))];$('res').innerHTML=results([...new Set([...last,...Object.keys(cfg.custom||{}),...Object.keys(MUSCLE)])])}});
document.addEventListener('change',async e=>{const t=e.target,d=t.dataset;
 if(t.id==='csv'){const f=t.files[0];if(!f)return;if(mode!=='on'&&mode!=='local')return toast('Wait until your saved data has loaded.');try{const all=parseStrong(await f.text(),U()),have=new Set(ws.map(w=>w.t+'|'+w.name)),n=all.filter(w=>!have.has(w.t+'|'+w.name));if(!all.length)throw Error('No sets found in that file.');const ids=new Set(ws.map(w=>w.id));n.forEach(w=>{while(ids.has(w.id))w.id+='x';ids.add(w.id)});imp={new:n,dup:all.length-n.length,tp:templatesFrom(n,Date.now()).filter(x=>!tpls.some(y=>y.name===x.name))};go('imp')}catch(x){toast(x.message||'Couldn’t read that file.')}t.value='';return}
 if(d.c==='rest'){setCfg({rest:{...cfg.rest,[d.n]:+t.value}})}else if(d.c==='ds')draft.ex[d.i].sets=+t.value;else if(d.c==='days')setCfg({days:+t.value});else if(d.c==='unit'){setCfg({unit:t.value});t.blur();render()}else if(d.c==='exm'){setCfg({custom:{...cfg.custom,[arg.n]:t.value}});toast('Muscle updated.')}else if(d.c==='obdays')ob.days=+t.value;else if(d.c==='obunit')ob.unit=t.value});
document.addEventListener('focusin',e=>{if(e.target.matches('.set input'))e.target.select()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();awake();if(Object.keys(out).length)flush()}});
addEventListener('online',flush);addEventListener('resize',()=>{if(view==='ex')draw()});addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(cfg&&['train','progress','history','goal'].includes(h)&&h!==view)go(h)});
function boot(s={}){if(s.view){({view,arg,draft,q,mus,metric,sum,pick,ob}=s)}else{const h=location.hash.slice(1);if(['train','progress','history','goal'].includes(h))view=h}
 derive();if(!s.view&&act)view='active';render();connect()}
const hot=self.claude?.hot;hot?.snapshot(()=>({view,arg,draft,q,mus,metric,sum,pick,ob}));
if(hot?.ready)hot.ready(d=>boot(d||{}));else boot(hot?.data||{});
}
