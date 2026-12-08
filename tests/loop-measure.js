/* Looping one measure at your own pace (Carter, 2026-12-04: looping measure 1 gave off accuracy): the background problem
   spotter must treat each new time through as the loop starting again, not as the music written after it, so playing
   measure 1 (or 3) cleanly three times logs three clean times through that measure and nothing anywhere else.
   Run with: node tests/loop-measure.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\/(?!app\.test)/,r=>r.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const out={bad:[]};
for(const hand of ["right","both"])for(const M of [1,3]){const r=await p.evaluate(async([hand,M])=>{localStorage.removeItem("pianoSpots");localStorage.removeItem("pianoLearn");await music.goTo("minuet",{hand,from:M,to:M,speed:60});
  const q=id=>document.getElementById("pr-"+id),w=ms=>new Promise(r=>setTimeout(r,ms));q("open").click();await w(800);q("metro2").checked=false;q("metro2").dispatchEvent(new Event("change"));(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));
  const score=parseScore(library.get("minuet").xml),st=learn.follower(buildTimeline(score,{from:M-1,to:M-1,hand}).notes).steps;
  for(let pass=0;pass<3;pass++)for(const s of st){for(const n of s.notes)practice.play(n.midi,60);await w(120)}
  (q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(200);const d=JSON.parse(localStorage.getItem("pianoSpots")||"{}")["minuet|"+hand];
  return Object.entries(d.m).map(([m,x])=>(+m+1)+":"+x.plays+"/"+(x.wrong+x.missed))},[hand,M]);
  out[hand+" m"+M]=r;if(r.join()!==M+":3/0")out.bad.push(hand+" hand, looping measure "+M+": "+r.join(" "))}
console.log(JSON.stringify(out,null,1));if(errs.length)console.log("PAGE ERRORS",errs);const fail=out.bad.length||errs.length;console.log(fail?"FAIL":"OK");await b.close();process.exit(fail?1:0)})();
