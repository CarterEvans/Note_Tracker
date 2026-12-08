/* Checks that marks stay once placed (Carter, 2026-12-08): looping one measure at your own pace, finishing a time through
   doesn't wipe the green marks, and every note gets its timing copy at the end of the time through (not only the first
   and last). Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/marks-stay.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('**/*supabase*/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("prPrefs");localStorage.removeItem("pianoTimingLog");await music.goTo("minuet",{hand:"right",from:2,to:2,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
const r=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),out={bad:[]},bad=t=>out.bad.push(t),w=ms=>new Promise(r=>setTimeout(r,ms));
  q("live2").checked=true;q("live2").dispatchEvent(new Event("change"));
  const sc=parseScore(library.get("minuet").xml),st=learn.follower(buildTimeline(sc,{from:1,to:1,hand:"right"}).notes).steps;out.steps=st.length;
  const green=()=>[...document.querySelectorAll("#sheetBox path")].filter(p=>/26, 156, 88/.test(p.style.fill)).length;
  for(let k=0;k<st.length;k++){for(const n of st[k].notes)practice.play(n.midi,60);await w(400)}
  out.msg=q("live-msg").textContent;out.green=green();
  for(const n of st[0].notes)practice.play(n.midi,60);await w(200);out.afterRestart=green();if(out.afterRestart>=out.green)bad("the old marks should clear when the next time round starts: "+out.green+" → "+out.afterRestart);
  for(let k=1;k<st.length;k++){for(const n of st[k].notes)practice.play(n.midi,60);await w(400)}
  /* a 3-note loop needs a second time round before there's a tempo (4 notes); the loop carries the tempo across */
  out.copies=new Set([...document.querySelectorAll(".tmHead")].map(e=>e.dataset.tk)).size;
  if(!/run/i.test(out.msg))bad("the time through didn't finish: "+out.msg);
  if(!out.green)bad("green marks were wiped at the end of the time through");
  if(out.copies<st.length)bad("every note should have its timing copy: "+out.copies+" of "+st.length);
  /* the first note of the next time round clears the old marks (Carter, 2026-12-08) */
  out.copies2=out.copies;return out});
r.errs=errs;console.log(JSON.stringify(r));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
