/* Checks the always-on reader (Carter, 2026-12-08): the practice screen reads and logs your playing without Start,
   Live feedback off still logs every note (no copies, no playhead drawn), and Start asks metronome + BPM for
   refinement practice; after it stops, the next note goes back to reading.
   Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/auto-read.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("pianoTimingLog");localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:4,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
const r=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),out={bad:[]},bad=t=>out.bad.push(t),w=ms=>new Promise(r=>setTimeout(r,ms)),ch=(id,v)=>{q(id).checked=v;q(id).dispatchEvent(new Event("change"))};
  out.open=[learn.active(),q("go").textContent];if(!learn.active()||!/Start/.test(q("go").textContent))bad("the screen should read your playing without Start: "+out.open);
  /* Live feedback off: nothing drawn, every note still logged */
  ch("live2",false);const score=parseScore(library.get("minuet").xml),st=learn.follower(buildTimeline(score,{from:0,to:3,hand:"right"}).notes).steps;let ph=false;
  for(let k=0;k<st.length;k++){for(const n of st[k].notes)practice.play(n.midi,60);await w(Math.round((st[k+1]?st[k+1].at-st[k].at:1)*500));const e=document.querySelector("#songStage .playhead");if(e&&!e.hidden&&getComputedStyle(e).display!=="none")ph=true}
  out.heads=document.querySelectorAll("#songStage .tmHead").length;if(out.heads)bad("Live feedback off still drew copies: "+out.heads);if(ph)bad("Live feedback off still showed the playhead");
  /* Start: metronome and BPM asked */
  q("go").click();out.prompt=!q("ref").hidden;if(!out.prompt)bad("Start didn't ask metronome and BPM");
  q("rmetro").checked=true;q("rmetro").dispatchEvent(new Event("change"));q("rbpm").value="90";q("rgo").click();await w(100);
  out.ref=[q("go").textContent,learn.active(),document.querySelector("#prKb .pr-bpm, .pr-bpm")?.textContent];if(!/Stop/.test(q("go").textContent)||learn.active())bad("refinement with the metronome didn't start: "+out.ref);
  out.log=Object.keys(JSON.parse(localStorage.getItem("pianoTimingLog")||"{}"));if(!out.log.some(k=>k.startsWith("own:")))bad("reading with Live feedback off didn't log the notes: "+out.log);
  q("go").click();await w(100);out.stopped=q("go").textContent;
  practice.play(74,60);await w(50);out.back=[learn.active(),q("go").textContent];if(!learn.active())bad("the next note after stopping should go back to reading");
  ch("live2",true);return out});
r.errs=errs;console.log(JSON.stringify(r,null,1));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
