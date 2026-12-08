/* Checks own-pace timing (Carter, 2026-12-06): with no metronome the tempo comes from a line fitted through your notes,
   a note played off proportion is marked early/late without bending the tempo, a slow-down played in proportion is a
   tempo change (not late notes), and on the practice screen Placement copies, the playhead and the log work at your
   own pace. Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/own-pace.js (needs Playwright). */
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');const ROOT=path.join(__dirname,'..');const bad=[];
{const sb={window:{},localStorage:{_:{},getItem(k){return this._[k]||null},setItem(k,v){this._[k]=v}},performance:{now:()=>0}};
 const TP=new Function('window','localStorage','performance',fs.readFileSync(path.join(ROOT,'timing-place.js'),'utf8')+';return timingPlace')(sb.window,sb.localStorage,sb.performance);
 const tl={notes:Array.from({length:40},(_,i)=>({at:i*.5}))};
 const run=times=>{const o=TP.ownPace(tl),fin=[];times.forEach((t,i)=>{for(const u of o.add({at:i*.5,m:Math.floor(i/6),notes:[{i}]},t,i))if(u.final)fin.push([u.notes[0].i,Math.round(u.ms),60000/u.msq])});return{fin,chg:o.changes,bpm:o.bpm()}};
 {const d1=TP.describe([125,120,130],250,0),d2=TP.describe([-80,90,-70,85],500,0),d3=TP.describe([5,-10,8],500,0),d4=TP.describe([0,150,-20,40],600,1);
  if(d1!=="about half a beat late on average (125 ms), dragged nearly every time")bad.push("describe late: "+d1);
  if(!/inconsistent/.test(d2))bad.push("describe early and late: "+d2);if(d3!=="on time on average, steady")bad.push("describe on time: "+d3);
  if(!/shaky/.test(d4)||!/way off 1 time/.test(d4))bad.push("describe shaky: "+d4)}
 let t=[];for(let i=0;i<20;i++)t.push(1000+i*300+(i===8?90:0));const a=run(t),n8=a.fin.find(x=>x[0]===8);
 if(!n8||Math.abs(n8[1]-90)>15)bad.push("a note 90 ms late should read about 90 ms late: "+JSON.stringify(n8));
 if(a.fin.some(x=>x[0]!==8&&Math.abs(x[1])>15))bad.push("its neighbours should read on time: "+JSON.stringify(a.fin));
 if(a.bpm!==100||a.chg.length)bad.push("steady 100 BPM: "+a.bpm+" "+JSON.stringify(a.chg));
 t=[];let c=1000;for(let i=0;i<30;i++){t.push(c);c+=i<12?300:353}const b=run(t);
 if(b.fin.some(x=>Math.abs(x[1])>20))bad.push("a slow-down in proportion shouldn't read as late notes: "+JSON.stringify(b.fin));
 {const o=TP.ownPace(tl);let c=1000;for(let i=0;i<24;i++){o.add({at:i*.5,m:Math.floor(i/6),notes:[{i}]},c,i);c+=i===11?2300:300}o.finish();
  if(o.pauses.length!==1||Math.abs(o.pauses[0].ms-2000)>60)bad.push("a 2 s hold-up should be one pause of about 2.0 s: "+JSON.stringify(o.pauses));
  if(o.bpm()!==100)bad.push("a pause must stay out of the tempo: "+o.bpm());
  if(o.finals.length!==24)bad.push("every note should get its verdict, including the ones just before the pause and at the end: "+o.finals.length);
  if(o.finals.some(x=>Math.abs(x.ms)>15))bad.push("notes around a pause read on time: "+JSON.stringify(o.finals.map(x=>Math.round(x.ms))))}
 if(b.chg.length!==1||b.chg[0].from!==100||Math.abs(b.chg[0].to-85)>1)bad.push("slow-down 100→85 should be one tempo change: "+JSON.stringify(b.chg))}
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("pianoTimingLog");localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:4,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
const r=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),out={bad:[]},w=ms=>new Promise(r=>setTimeout(r,ms)),ch=(id,v)=>{q(id).checked=v;q(id).dispatchEvent(new Event("change"))};
  ch("metro2",false);ch("spot2",false);ch("live2",true);(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(100);
  const score=parseScore(library.get("minuet").xml),st=learn.follower(buildTimeline(score,{from:0,to:3,hand:"right"}).notes).steps;
  let seen=false;for(let k=0;k<st.length;k++){for(const n of st[k].notes)practice.play(n.midi,60);await w(Math.round((st[k+1]?st[k+1].at-st[k].at:1)*600));const ph=document.querySelector("#songStage .playhead");if(ph&&!ph.hidden)seen=true}
  out.heads=document.querySelectorAll("#songStage .tmHead").length;out.playhead=seen;(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(200);out.msg=q("live-msg").textContent;
  const d=JSON.parse(localStorage.getItem("pianoTimingLog")||"{}");out.keys=Object.keys(d);out.bpms=d["own:piece:minuet"]?Object.keys(d["own:piece:minuet"].b):[];out.firstKeys=d["own:piece:minuet"]?Object.keys(Object.values(d["own:piece:minuet"].b)[0]).slice(0,4):[];out.step0=st[0].notes.map(n=>timingPlace.noteKey(n));{const b=d["own:piece:minuet"]?d["own:piece:minuet"].b:{},all=new Set(Object.values(b).flatMap(o=>Object.keys(o)));for(const k of out.step0)if(!all.has(k))out.bad.push("first note "+k+" not logged")}
  {const x='<score-partwise><part-list><score-part id="P1"/></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><note><pitch><step>A</step><alter>-1</alter><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>';const n=buildTimeline(parseScore(x),{}).notes[0];out.flat=n&&n.sp;if(!n||!n.sp||n.sp.l!=="A"||n.sp.a!==-1)out.bad.push("A-flat not kept as written: "+JSON.stringify(n&&n.sp))}
  if(!out.heads)out.bad.push("no placement copies at own pace");if(!seen)out.bad.push("no playhead at own pace");if(!out.bpms.length)out.bad.push("nothing logged at own pace");else if(Math.abs(+out.bpms[0]-100)>10)out.bad.push("played at 100 BPM, logged "+out.bpms[0]);
  /* tempo showing (Carter, 2026-12-06): Results get a tempo line after Stop */
  out.chart=!!document.querySelector("#prReview .tempoChart svg circle");if(!out.chart)out.bad.push("no tempo line in Results after an own-pace try");
  {const tl2=buildTimeline(score,{hand:"right"}),o=timingPlace.ownPace(tl2);let c=performance.now();const S=learn.follower(tl2.notes).steps;
    for(let i=0;i<Math.min(30,S.length);i++){o.add(S[i],c,i);c+=(S[i+1]?S[i+1].at-S[i].at:1)*(i<12?600:706)}o.finish();
    out.chg=o.changes;if(o.changes.length!==1||o.changes[0].end===undefined)out.bad.push("slow-down should give one change with an end measure: "+JSON.stringify(o.changes));
    localStorage.removeItem("pianoTimingLog");for(let r=0;r<2;r++)timingPlace.logOwn("own:piece:minuet",o,timingPlace.grid(tl2));
    const u=timingPlace.usual("own:piece:minuet");out.usual=u.map(x=>x.m+":"+x.pct);if(!u.some(x=>Math.abs(x.pct)<3)||!u.some(x=>x.pct>=15))out.bad.push("usual tempo per measure should show the slower and faster measures: "+out.usual);
    q("tpavg").click();await w(300);out.avgBands=[...document.querySelectorAll("#songStage .tempoBand .tbLabel")].map(e=>e.textContent);
    if(!out.avgBands.some(t=>/usually ↗ \d+% faster/.test(t)))out.bad.push("Average view should label measures you usually take faster: "+out.avgBands);
    q("tpavg").click();await w(200);if(document.querySelector("#songStage .tempoBand"))out.bad.push("bands should go when the average view closes")}
  /* whole piece with problem spots on: the spotter finds you; the notes it used to find you count too (Carter: "the very first note is not being registered") */
  localStorage.removeItem("pianoTimingLog");q("whole2").click();await w(300);ch("spot2",true);(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(200);
  const st2=learn.follower(buildTimeline(score,{hand:"right"}).notes).steps;
  for(let k=0;k<Math.min(14,st2.length);k++){for(const n of st2[k].notes)practice.play(n.midi,60);await w(Math.round((st2[k+1]?st2[k+1].at-st2[k].at:1)*600))}
  (q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(200);const d2=JSON.parse(localStorage.getItem("pianoTimingLog")||"{}"),b2=d2["own:piece:minuet"]?d2["own:piece:minuet"].b:{},all2=new Set(Object.values(b2).flatMap(o=>Object.keys(o)));
  out.spotKeys=all2.size;for(const k of st2[0].notes.map(n=>timingPlace.noteKey(n)))if(!all2.has(k))out.bad.push("spotter: first note "+k+" not logged ("+all2.size+" logged)");
  /* one hand: highlights cover only that hand's staff (Carter, 2026-12-06) */
  {const hgt=()=>{const r=document.querySelector("#songStage .range");return r?r.offsetHeight:0};const sel=v=>{q("hand2").value=v;q("hand2").dispatchEvent(new Event("change"))};
    q("from").value=2;q("to").value=3;sel("both");await w(200);const hb=hgt();sel("right");await w(200);const hr=hgt();sel("left");await w(200);const hl=hgt();out.staffH=[hb,hr,hl];
    if(!(hb&&hr&&hl&&hr<hb*.75&&hl<hb*.75))out.bad.push("one hand should highlight only its staff: "+out.staffH)}
  return out});
console.log(JSON.stringify({unit:bad,r,errs}));await br.close();process.exit(bad.length||r.bad.length||errs.length?1:0)})();
