/* Falling notes (Carter, 2026-12-05): the practice screen can show notes falling onto the keys instead of sheet music.
   Checks the switch, that notes are drawn over the right keys, that they wait for you at your own pace and move on as
   you play, that they fall in time with the metronome on, and that tapping a bar loops it.
   Run with: node tests/falling-notes.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1366,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\/(?!app\.test)/,r=>r.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{localStorage.removeItem("prView");const out={bad:[]},bad=t=>out.bad.push(t),w=ms=>new Promise(r=>setTimeout(r,ms)),q=id=>document.getElementById("pr-"+id),ch=(id,v)=>{const e=q(id);if(typeof v==="boolean")e.checked=v;else e.value=v;e.dispatchEvent(new Event("change"))};
  await music.goTo("minuet",{hand:"right",from:1,to:32,speed:60});q("open").click();await w(1200);
  document.getElementById("prView").click();await w(300);const cv=document.getElementById("fallCanvas");
  out.on=[falling.on(),!!cv&&!cv.hidden,document.getElementById("sheetBox").style.visibility,document.getElementById("prView").textContent];
  if(!falling.on()||!cv||cv.hidden)bad("the falling notes view didn't open");out.idleShown=falling.stats().shown;if(!out.idleShown)bad("no notes drawn before starting");
  /* own pace: the notes wait, then move on as you play */
  ch("metro2",false);(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(300);const p0=falling.stats().pos;
  const score=parseScore(library.get("minuet").xml),st=learn.spotter(buildTimeline(score,{hand:"right"}).notes).steps;
  await w(500);const pWait=falling.stats().pos;for(const s of st.slice(0,6)){for(const n of s.notes)practice.play(n.midi,60);await w(60)}await w(500);const p1=falling.stats().pos;
  out.ownPace=[p0,pWait,p1];if(Math.abs(pWait-p0)>.01)bad("notes moved while waiting at your own pace");if(!(p1>p0+1))bad("notes didn't move on as you played: "+out.ownPace);
  (q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(200);
  /* metronome on: they fall in time */
  ch("metro2",true);(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(600);const t1=falling.stats().pos;await w(1000);const t2=falling.stats().pos;out.timed=[t1,t2];
  if(!(t2>t1+1))bad("notes didn't fall with the metronome: "+out.timed);(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(300);
  /* tap a bar to loop it */
  const rc=cv.getBoundingClientRect(),bars=buildTimeline(score,{hand:"both"}).bars,ppb=rc.height/8,cur=falling.stats().pos||0;
  const yb=rc.top+rc.height-4-((bars[1].at+.5)-cur)*ppb;cv.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,clientX:rc.left+200,clientY:yb}));await w(100);
  out.tapped=[q("from").value,q("to").value];if(q("from").value!=="2"||q("to").value!=="2")bad("tapping bar 2 didn't loop it: "+out.tapped);
  /* listening: the notes move at a steady rate with the playback (no easing) */
  q("whole2").click();await w(50);document.getElementById("pr-lsound").value="computer";q("listen").click();
  for(let i=0;i<60&&!(learn.listening()&&learn.listenPos()>0);i++)await w(100);
  const L=[];for(let i=0;i<4;i++){await w(250);L.push([falling.stats().pos,learn.listenPos()])}learn.stopListen();await w(100);
  out.listen=L.map(x=>x.map(v=>+(+v).toFixed(2)));const steps=L.slice(1).map((x,i)=>x[0]-L[i][0]);
  if(!L.every(([a,b])=>Math.abs(a-b)<.15))bad("falling notes don't follow the listening playback: "+JSON.stringify(out.listen));
  if(!(Math.min(...steps)>.2&&Math.max(...steps)-Math.min(...steps)<.25))bad("falling notes don't move at a steady rate while listening: "+steps);
  /* the scroll bar on the right: drag it halfway, let go, and practice starts from that measure */
  {const r=cv.getBoundingClientRect(),x=r.right-9,ev=(t,y)=>cv.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:x,clientY:y,pointerId:1}));
   ev("pointerdown",r.top+10);ev("pointermove",r.top+r.height*.5);await w(80);const mid=falling.stats().pos;ev("pointerup",r.top+r.height*.5);await w(100);
   out.scrolled=[mid,q("from").value,q("to").value];if(!(+q("from").value>8&&+q("from").value<26&&q("to").value==="32"))bad("dragging the scroll bar halfway didn't start from the middle: "+out.scrolled)}
  /* pedal marks become down/up spans */
  {const xml=`<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><direction><direction-type><pedal type="start"/></direction-type></direction><note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration></note><direction><direction-type><pedal type="change"/></direction-type></direction><note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration></note><direction><direction-type><pedal type="stop"/></direction-type></direction><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration></note></measure></part></score-partwise>`;
   out.pedals=buildTimeline(parseScore(xml)).pedals;if(JSON.stringify(out.pedals)!=="[[0,2],[2,3]]")bad("pedal marks read wrong: "+JSON.stringify(out.pedals))}
  document.getElementById("prView").click();await w(200);out.off=[falling.on(),document.getElementById("sheetBox").style.visibility];if(falling.on()||document.getElementById("sheetBox").style.visibility)bad("switching back didn't show the sheet");
  return out});
await p.evaluate(()=>{document.getElementById("prView").click()});await p.waitForTimeout(400);await p.screenshot({path:'/tmp/falling.png'});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("PAGE ERRORS",errs);const fail=r.bad.length||errs.length;console.log(fail?"FAIL":"OK");await b.close();process.exit(fail?1:0)})();
