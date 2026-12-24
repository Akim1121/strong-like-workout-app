// Pure data and analysis: no DOM. Tested by test/.
const MUSCLES=['Chest','Back','Shoulders','Traps','Biceps','Triceps','Forearms','Quads','Hamstrings','Glutes','Hips','Calves','Core','Cardio','Other'];
const LIB={
Chest:'Bench Press (Barbell)|Bench Press (Dumbbell)|Bench Press (Smith Machine)|Incline Bench Press (Barbell)|Incline Bench Press (Dumbbell)|Decline Bench Press (Barbell)|Chest Press (Machine)|Incline Chest Press (Machine)|Chest Fly (Dumbbell)|Cable Crossover|Pec Deck (Machine)|Push Up|Chest Dip',
Back:'Deadlift (Barbell)|Bent Over Row (Barbell)|Bent Over One Arm Row (Dumbbell)|Seated Row (Cable)|Seated Row (Machine)|T Bar Row|Lat Pulldown (Cable)|Lat Pulldown (Machine)|Pull Up|Chin Up|Straight Arm Pulldown (Cable)|Back Extension|Back Extension (Machine)|Rack Pull (Barbell)',
Shoulders:'Overhead Press (Barbell)|Overhead Press (Dumbbell)|Shoulder Press (Machine)|Arnold Press (Dumbbell)|Lateral Raise (Dumbbell)|Lateral Raise (Cable)|Lateral Raise (Machine)|Front Raise (Dumbbell)|Reverse Fly (Dumbbell)|Reverse Fly (Machine)|Face Pull (Cable)|Upright Row (Barbell)',
Traps:'Shrug (Barbell)|Shrug (Dumbbell)|Shrug (Machine)',
Biceps:'Bicep Curl (Barbell)|Bicep Curl (Dumbbell)|Bicep Curl (Cable)|Bicep Curl (Machine)|Hammer Curl (Dumbbell)|Hammer Curl (Cable)|Preacher Curl (Barbell)|Preacher Curl (Machine)|Incline Curl (Dumbbell)|Concentration Curl (Dumbbell)',
Triceps:'Triceps Pushdown (Cable)|Triceps Extension (Dumbbell)|Triceps Extension (Cable)|Triceps Extension (Machine)|Skullcrusher (Barbell)|Bench Press - Close Grip (Barbell)|Triceps Dip|Seated Dip (Machine)',
Forearms:'Wrist Curl (Barbell)|Reverse Curl (Barbell)|Dead Hang',
Quads:'Squat (Barbell)|Squat (Smith Machine)|Front Squat (Barbell)|Goblet Squat (Dumbbell)|Hack Squat (Machine)|Leg Press|Leg Extension (Machine)|Lunge (Dumbbell)|Bulgarian Split Squat (Dumbbell)|Step Up (Dumbbell)',
Hamstrings:'Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)|Lying Leg Curl (Machine)|Seated Leg Curl (Machine)|Good Morning (Barbell)',
Glutes:'Hip Thrust (Barbell)|Hip Thrust (Machine)|Glute Bridge|Glute Kickback (Cable)|Glute Kickback (Machine)',
Hips:'Hip Adductor (Machine)|Hip Abductor (Machine)',
Calves:'Standing Calf Raise (Machine)|Standing Calf Raise (Dumbbell)|Seated Calf Raise (Machine)|Calf Press on Leg Press',
Core:'Plank|Side Plank|Crunch|Crunch (Machine)|Cable Crunch|Hanging Leg Raise|Flat Leg Raise|Russian Twist|Ab Wheel|Torso Rotation (Machine)'};
const MUSCLE={};for(const m in LIB)LIB[m]=LIB[m].split('|'),LIB[m].forEach(n=>MUSCLE[n]=m);
const PRESETS=[
['Chest & Biceps','Bench Press (Barbell)|Incline Bench Press (Dumbbell)|Chest Fly (Dumbbell)|Bicep Curl (Barbell)|Hammer Curl (Dumbbell)'],
['Back & Biceps','Lat Pulldown (Cable)|Seated Row (Cable)|Bent Over One Arm Row (Dumbbell)|Bicep Curl (Machine)|Hammer Curl (Dumbbell)'],
['Chest & Triceps','Bench Press (Dumbbell)|Chest Press (Machine)|Cable Crossover|Triceps Pushdown (Cable)|Triceps Extension (Dumbbell)'],
['Shoulders & Traps','Overhead Press (Dumbbell)|Lateral Raise (Dumbbell)|Reverse Fly (Machine)|Face Pull (Cable)|Shrug (Dumbbell)'],
['Legs','Squat (Barbell)|Leg Press|Romanian Deadlift (Barbell)|Leg Extension (Machine)|Seated Leg Curl (Machine)|Standing Calf Raise (Machine)'],
['Full body','Squat (Barbell)|Bench Press (Barbell)|Seated Row (Cable)|Overhead Press (Dumbbell)|Romanian Deadlift (Dumbbell)|Plank'],
['Full body, machines','Leg Press|Chest Press (Machine)|Lat Pulldown (Machine)|Shoulder Press (Machine)|Seated Leg Curl (Machine)|Crunch (Machine)'],
['Core','Plank|Cable Crunch|Hanging Leg Raise|Russian Twist']
].map(([name,x])=>({id:'p-'+name,name,ex:x.split('|').map(n=>({n,sets:3}))}));
const GOALS={
strength:{t:'Get stronger',d:'Heavy sets of 4 to 6. Rest 3 minutes. Add weight whenever you reach 6.',lo:4,hi:6,rest:180,metric:'e1'},
muscle:{t:'Build muscle',d:'Sets of 8 to 12. Rest 2 minutes. Add reps, then weight.',lo:8,hi:12,rest:120,metric:'e1'},
reps:{t:'Do more reps',d:'Keep the weight the same and beat your reps. Rest 2 minutes.',lo:1,hi:25,rest:120,metric:'reps'},
stamina:{t:'Build stamina',d:'Lighter sets of 15 to 20. Rest 1 minute. This is muscle endurance, not cardio.',lo:15,hi:20,rest:60,metric:'total'}};
const DAY=864e5;
function muscleOf(n,custom){if(custom&&custom[n])return custom[n];if(MUSCLE[n])return MUSCLE[n];
 const t=[['Cardio',/run|treadmill|cycling|bike|ellipt|rowing|stair|walk|swim|cardio/i],['Hips',/adduct|abduct/i],['Hamstrings',/leg curl|romanian|stiff|hamstring|good morning/i],['Calves',/calf|calves/i],['Glutes',/glute|hip thrust|kickback/i],['Triceps',/tricep|skull|pushdown|close grip/i],['Forearms',/wrist|forearm|reverse curl|grip|hang$/i],['Biceps',/curl|bicep/i],['Traps',/shrug|trap/i],['Quads',/squat|leg press|leg ext|lunge|quad|step.?up/i],['Core',/plank|crunch|sit.?up|\bab\b|abs|leg raise|knee raise|twist|torso|core/i],['Shoulders',/shoulder|overhead|lateral raise|front raise|military|reverse fly|face pull|delt|arnold|upright/i],['Chest',/chest|bench|fly|pec|push.?up|dip/i],['Back',/row|pulldown|pull.?up|chin|lat|deadlift|back|rack pull/i]];
 for(const[m,r]of t)if(r.test(n))return m;return'Other'}
const timed=n=>/plank|dead hang|wall sit/i.test(n)||muscleOf(n)==='Cardio';
// Epley estimate. Rough above about 12 reps, and capped at 20 so a typo or a burnout set can't fake a record.
const e1=(w,r)=>!w||!r?0:r===1?w:w*(1+Math.min(r,20)/30);
const step=u=>u==='kg'?2.5:5;
const rnd=(w,u)=>Math.round(w/step(u))*step(u);
const work=x=>x.s.filter(s=>!s.k&&s.r>0);
// Every session of one lift, oldest first. Only completed working sets are ever stored.
function sessions(ws,n){const out=[];for(const w of ws)for(const x of w.ex){if(x.n!==n)continue;const s=work(x);if(!s.length)continue;
 const top=s.reduce((a,b)=>b.w>a.w||(b.w===a.w&&b.r>a.r)?b:a),best=s.reduce((a,b)=>e1(b.w,b.r)>e1(a.w,a.r)?b:a);
 out.push({t:w.t,id:w.id,sets:s,top,best,e1:e1(best.w,best.r),maxr:Math.max(...s.map(z=>z.r)),total:s.reduce((a,b)=>a+b.r,0),vol:s.reduce((a,b)=>a+b.w*b.r,0)})}
 return out.sort((a,b)=>a.t-b.t)}
// Points for one measure. "reps" compares like with like: only sets at or above the latest top weight.
function series(ss,metric){if(!ss.length)return[];const ref=ss[ss.length-1].top.w;
 if(metric==='e1'&&!ss.some(s=>s.e1))metric='reps';
 return ss.map(s=>({t:s.t,s,v:metric==='e1'?s.e1:metric==='vol'?s.vol:metric==='total'?s.total:Math.max(0,...s.sets.filter(z=>z.w>=ref).map(z=>z.r))})).filter(p=>p.v>0)}
function fit(p){const n=p.length,mx=p.reduce((a,b)=>a+b.t,0)/n,my=p.reduce((a,b)=>a+b.v,0)/n;let a=0,b=0;for(const q of p)a+=(q.t-mx)*(q.v-my),b+=(q.t-mx)**2;const m=b?a/b:0;return{m,at:t=>my+m*(t-mx)}}
function verdict(ss,metric,now){const all=series(ss,metric),p=all.filter(q=>now-q.t<90*DAY);
 if(p.length<4||p[p.length-1].t-p[0].t<14*DAY)return{k:'none',n:p.length,label:p.length<4?`${4-p.length} more session${p.length===3?'':'s'} needed`:'Needs 2 weeks of data'};
 const f=fit(p),a=f.at(p[0].t),z=f.at(p[p.length-1].t),pct=a>0?Math.round((z/a-1)*100):0,weeks=Math.max(2,Math.round((p[p.length-1].t-p[0].t)/(7*DAY)));
 const k=pct>=3?'up':pct<=-3?'down':'flat';
 return{k,pct,weeks,f,label:k==='up'?`Up ${pct}% in ${weeks} weeks`:k==='down'?`Down ${-pct}% in ${weeks} weeks`:`Flat for ${weeks} weeks`}}
// What to try next, from the last session and the goal.
function target(ss,goal,unit,now,n){const g=GOALS[goal],l=ss[ss.length-1];if(!l)return null;const{w,r}=l.top,st=step(unit),match=W=>Math.max(g.lo,Math.min(Math.max(g.hi,r-1),Math.ceil((e1(w,r)/W-1)*30-1e-9))),days=Math.round((now-l.t)/DAY);
 if(timed(n))return{w,r:r+5,why:`Last time: ${r} seconds. Go for 5 more.`};
 if(!w)return{w:0,r:r+1,why:`Last time your best was ${r} reps. Get one more.`};
 if(days>21){const d=Math.max(st,rnd(w*.9,unit));return{w:d,r,why:`It has been ${days} days. Go about 10% lighter today, then build back.`}}
 if(goal==='reps')return r>=g.hi?{w:w+st,r:15,why:`${r} reps is plenty at ${w}. Add weight and start again at 15.`}:{w,r:r+1,why:`Beat last time: ${w} × ${r}. One more rep.`};
 if(r>g.hi+2){const d=Math.max(w+st,rnd(w*1.1,unit));return{w:d,r:Math.max(g.lo,Math.ceil((e1(w,r)/d-1)*30-1e-9)),why:`${w} × ${r} is lighter than this goal needs. Step the weight up and match your strength.`}}
 if(r>=g.hi)return{w:w+st,r:match(w+st),why:`You reached ${r} reps at ${w}. Time to add weight.`};
 if(r<g.lo-1){const d=Math.max(st,Math.min(w-st,rnd(e1(w,r)/(1+g.lo/30),unit)));return d<w&&d>0?{w:d,r:match(d),why:`${w} × ${r} is too heavy for this goal. Go lighter for more reps.`}:{w,r:r+1,why:`Beat last time: ${w} × ${r}. One more rep.`}}
 return{w,r:r+1,why:`Beat last time: ${w} × ${r}. One more rep.`}}
function advice(v,goal){return v.k==='up'?'Keep doing what you’re doing.':v.k==='down'?'You’re losing ground. Check sleep, food and how often you train this before changing the exercise.':v.k==='flat'?(goal==='reps'?'Stalled. Drop the weight 10%, beat your reps there, then come back.':goal==='stamina'?'Stalled. Add one set, or shorten rest by 15 seconds.':'Stalled. Add one hard set a week, or take 10% off for a week and build back up.'):'Too early to call a trend.'}
const weekStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return+d};
function weeks(ws,now,n){const out=[];const d=new Date(weekStart(now));for(let i=n-1;i>=0;i--){const a=new Date(d);a.setDate(a.getDate()-7*i);const b=new Date(a);b.setDate(b.getDate()+7);out.push({t:+a,c:ws.filter(w=>w.t>=a&&w.t<b).length})}return out}
function muscleSets(ws,now,custom,days=28){const o={};for(const w of ws)if(now-w.t<days*DAY&&w.t<=now)for(const x of w.ex){const m=muscleOf(x.n,custom);o[m]=(o[m]||0)+work(x).length}for(const m in o)o[m]=o[m]/(days/7);return o}
function parseCSV(text){text=text.replace(/^\uFEFF/,'');const head=text.slice(0,text.indexOf('\n')),d=(head.match(/;/g)||[]).length>(head.match(/,/g)||[]).length?';':',';
 const rows=[];let row=[],c='',q=false;for(let i=0;i<text.length;i++){const ch=text[i];if(q){if(ch==='"'){if(text[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===d){row.push(c);c=''}else if(ch==='\n'){row.push(c);rows.push(row);row=[];c=''}else if(ch!=='\r')c+=ch}
 if(c||row.length){row.push(c);rows.push(row)}return rows}
function parseStrong(text,unit){const rows=parseCSV(text),h=(rows.shift()||[]).map(x=>x.trim().toLowerCase()),col=(...r)=>h.findIndex(x=>r.some(y=>y.test(x)));
 const D=col(/^date/),N=col(/^workout name/),X=col(/^exercise name/),O=col(/^set order/),W=col(/^weight(?! unit)/),U=col(/^weight unit/),R=col(/^reps/),S=col(/^seconds/),M=col(/^duration/);
 if(D<0||X<0||R<0||W<0)throw Error('This doesn’t look like a Strong export. It needs Date, Exercise Name, Weight and Reps columns.');
 const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)&&n>0?n:0},by=new Map();
 for(const r of rows){if(r.length<4)continue;const o=O<0?'1':(r[O]||'').trim();if(/rest|note/i.test(o))continue;
  const m=(r[D]||'').match(/(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/),t=m?+new Date(+m[1],m[2]-1,+m[3],+(m[4]||12),+(m[5]||0),+(m[6]||0)):Date.parse(r[D]);if(!isFinite(t))continue;
  const reps=Math.round(num(r[R])),sec=Math.round(num(S<0?0:r[S])),n=(r[X]||'').trim();if(!n||!(reps||sec))continue;
  const from=(U>=0&&/kg/i.test(r[U]))||(U<0&&/kg/.test(h[W]))?'kg':(U>=0&&/lb/i.test(r[U]))||(U<0&&/lb/.test(h[W]))?'lb':unit;
  let w=num(r[W]);if(from!==unit)w=from==='kg'?w*2.20462:w/2.20462;w=Math.round(w*10)/10;
  const name=(N<0?'':r[N].trim())||'Workout',key=t+'|'+name;let k=by.get(key);
  if(!k){const du=M<0?'':r[M]||'',hm=du.match(/(\d+)\s*h/),mm=du.match(/(\d+)\s*m/);by.set(key,k={id:'s'+t.toString(36),t,name,dur:hm||mm?(+(hm?.[1]||0)*60+ +(mm?.[1]||0))*60:Math.round(num(du)),ex:[]})}
  let x=k.ex.find(z=>z.n===n);if(!x)k.ex.push(x={n,s:[]});const z={w,r:reps||sec};if(/^w/i.test(o))z.k='w';x.s.push(z)}
 return[...by.values()].sort((a,b)=>a.t-b.t)}
function templatesFrom(ws,now){const o=new Map();for(const w of ws)if(now-w.t<183*DAY){const e=o.get(w.name)||{c:0};e.c++;e.w=w;o.set(w.name,e)}
 return[...o].filter(([,e])=>e.c>1).sort((a,b)=>b[1].w.t-a[1].w.t).slice(0,8).map(([name,e])=>({name,ex:e.w.ex.map(x=>({n:x.n,sets:Math.max(1,Math.min(8,work(x).length))}))}))}
if(typeof module!=='undefined')module.exports={e1,sessions,series,verdict,target,parseStrong,templatesFrom,muscleOf,muscleSets,weeks,PRESETS,MUSCLE,DAY};
