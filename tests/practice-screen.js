/* Checks the one practice screen (Carter, 2026-12-04): the metronome switch picks timed practice or your own pace, the
   whole piece at your own pace with problem spots on follows you anywhere, problem spots are logged in the background
   while practicing a section, the switches (live feedback, sheet size, piano plays) stay in step with setup, and the
   piano plays the other hand at your own pace. Run with: node tests/practice-screen.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("pianoSpots");localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:32,speed:60})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
const r=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),out={bad:[]},bad=t=>out.bad.push(t),w=ms=>new Promise(r=>setTimeout(r,ms)),ch=(id,v)=>{const e=q(id);if(typeof v==="boolean")e.checked=v;else e.value=v;e.dispatchEvent(new Event("change"))};
  /* measures are chosen by clicking the sheet (Carter, 2026-12-04) */
  const tap=m=>{document.querySelector('.pm[data-m="'+m+'"]').dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,button:0}));window.dispatchEvent(new PointerEvent("pointerup"))},pick=(a,b)=>{tap(a-1);tap(b-1)};
  const score=parseScore(library.get("minuet").xml),R=learn.spotter(buildTimeline(score,{hand:"right"}).notes).steps;
  /* own pace, whole piece, problem spots on: the spotter follows you from the middle */
  ch("metro2",false);ch("spot2",true);if(/Stop/.test(q("go").textContent))q("go").click();/* no Start: the app reads your playing all the time (Carter, 2026-12-08) */out.own=q("live-msg").textContent;
  const k0=R.findIndex(s=>s.m===16);for(let k=k0;k<k0+8;k++){for(const n of R[k].notes)practice.play(n.midi,60);await w(30)}
  out.found=q("live-msg").textContent;if(!/Found you/.test(out.found+q("beat").textContent))bad("whole piece at own pace didn't find the spot: "+out.found);
  practice.stop();await w(100);
  /* a section at own pace: Learn mode, problem spots logged in the background */
  pick(3,4);out.sect=q("sect").textContent;if(out.sect!=="Measures 3–4")bad("clicking measures 3 and 4 on the sheet didn't choose them: "+out.sect);(practice.stop(),q("go").click(),q("rmetro").checked=q("metro2").checked,q("rgo").click());out.section=q("beat").textContent;const sec=learn.follower(buildTimeline(score,{from:2,to:3,hand:"right"}).notes).steps;
  for(const s of sec){for(const n of s.notes){practice.play(n.midi+(n===sec[2].notes[0]?1:0),60);if(n===sec[2].notes[0])practice.play(n.midi,60)}await w(30)}
  /* starting over part way through wipes the old try's marks (Carter, 2026-12-04) */
  for(const s of sec.slice(0,4)){for(const n of s.notes)practice.play(n.midi,60);await w(30)}
  for(const s of sec.slice(0,2)){for(const n of s.notes)practice.play(n.midi,60);await w(30)}
  /* a small jump back keeps the marks before the spot and clears from it on (Carter, 2026-12-04); here the wrong-note marks */
  practice.stop();await w(100);(practice.stop(),q("go").click(),q("rmetro").checked=q("metro2").checked,q("rgo").click());await w(50);
  {const m3=sec.findIndex(s=>s.m===3),gm=m=>document.querySelectorAll('.pm[data-m="'+m+'"] .ghostName').length;
   for(let k=0;k<m3+1;k++){const s=sec[k];if(k===1)practice.play(s.notes[0].midi+1,60);for(const n of s.notes)practice.play(n.midi,60);await w(30)}
   practice.play(sec[m3+1].notes[0].midi+1,60);await w(30);const before=[gm(2),gm(3)];
   for(const k of [m3,m3+1]){for(const n of sec[k].notes)practice.play(n.midi,60);await w(30)}
   out.smallBack={before,after:[gm(2),gm(3)]};if(!(before[0]&&before[1]&&gm(2)&&!gm(3)))bad("small jump back didn't keep marks behind and clear from the spot")}
  out.marksAfterRestart=[...document.querySelectorAll(".pm")].filter(e=>e.style.boxShadow).length;if(out.marksAfterRestart)bad("starting over left the old run's measure colours");
  practice.stop();await w(100);const d=JSON.parse(localStorage.getItem("pianoSpots")||"{}")["minuet|right"];out.bgLogged=d&&Object.keys(d.m);
  if(!d||!d.m[2]||!d.m[2].wrong)bad("background problem spots didn't log the wrong note in measure 3");
  q("whole2").click();out.whole=q("sect").textContent;if(out.whole!=="Whole piece")bad("✕ didn't go back to the whole piece");
  ch("metro2",false);(practice.stop(),q("go").click(),q("rmetro").checked=q("metro2").checked,q("rgo").click());await w(50);tap(4);await w(50);out.clickWhilePlaying=[q("from").value,q("to").value,q("beat").textContent];if(q("from").value!=="5"||!/Measure 5/.test(q("beat").textContent))bad("clicking a measure while practicing didn't move there: "+out.clickWhilePlaying);
  /* a second tap while practicing ends the loop there (Carter, 2026-12-05): the restart after the first tap mustn't forget it */
  tap(6);await w(50);out.secondTap=[q("from").value,q("to").value];if(out.secondTap.join()!=="5,7")bad("second tap while practicing didn't end the loop there: "+out.secondTap);practice.stop();await w(50);q("whole2").click();
  /* tapping the one looped measure again takes the loop away (Carter, 2026-12-06) */
  tap(3);await w(50);tap(3);await w(50);out.untap=q("sect").textContent;if(out.untap!=="Whole piece")bad("tapping the looped measure again didn't take the loop away: "+out.untap);
  q("tpavg").click();out.spotsPanel=document.getElementById("prReview").innerText.slice(0,120);if(!/Problem spots/.test(out.spotsPanel))bad("Problem spots button shows nothing");
  /* switches stay in step with setup */
  ch("live2",false);ch("size2","1.2");ch("play2","left");out.sync=[q("live").checked,q("size").value,q("play").value];if(q("live").checked||q("size").value!=="1.2"||q("play").value!=="left")bad("switches not in step with setup");
  /* piano plays the left hand at your own pace (computer sound here): count strikes */
  let struck=0;const orig=pianoSound.voice;pianoSound.voice=ac=>({on:()=>struck++,stop(){}});pick(1,2);(practice.stop(),q("go").click(),q("rmetro").checked=q("metro2").checked,q("rgo").click());
  const s2=learn.follower(buildTimeline(score,{from:0,to:1,hand:"right"}).notes).steps;for(const s of s2){for(const n of s.notes)practice.play(n.midi,60);await w(20)}
  practice.stop();pianoSound.voice=orig;out.struck=struck;if(!struck)bad("the piano didn't play the left hand along");
  /* metronome on: timed practice starts with a count-in */
  ch("metro2",true);(practice.stop(),q("go").click(),q("rmetro").checked=q("metro2").checked,q("rgo").click());await w(50);out.timed=q("go").textContent;if(!/Stop/.test(out.timed))bad("metronome on didn't start timed practice");
  ch("metro2",false);await w(50);out.switched=[learn.active(),q("go").textContent];if(!learn.active())bad("switching the metronome off mid-run didn't carry on at own pace");practice.stop();
  return out});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("PAGE ERRORS",errs);const fail=r.bad.length||errs.length;console.log(fail?"FAIL":"OK");await b.close();process.exit(fail?1:0)})();
