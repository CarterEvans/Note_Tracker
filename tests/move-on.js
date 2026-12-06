/* Checks own pace moving on (Carter, 2026-12-06): playing your own version of a song (a written note left out or
   changed) no longer leaves the app waiting with every later chord counted wrong. Two notes that read as the next
   step(s) move it on; the notes left out are marked missed; a single stray note never moves it.
   Run with: node tests/move-on.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1200);
const r=await p.evaluate(()=>{const out={bad:[]},bad=t=>out.bad.push(t);
  /* a made-up section: [C3 C4 E4 G4] [D4 G4 B4] [C5] [B2 D4 G4] [E4] */
  const N=(at,m,midi,staff=1)=>({at,m,rel:at-m*3,midi,staff,dur:.5});
  const notes=[N(0,0,48,2),N(0,0,60),N(0,0,64),N(0,0,67),N(1,0,62),N(1,0,67),N(1,0,71),N(2,0,72),N(3,1,47,2),N(3,1,62),N(3,1,67),N(4,1,64)];
  const run=(keys)=>{let res=null;const ev=[];let t=0;const f=learn.follower(notes,{wait:()=>true,now:()=>t+=100,on:(k,x)=>ev.push(k),done:r=>{if(!res)res=r}});for(const k of keys)f.note(k);const at=f.current();f.stop();return{at:at?at.at:null,res,ev}};
  /* own version: the chord without its bass C3, then the next chord */
  let a=run([60,64,67,62,67,71,72]);out.a=a.at;if(a.at!==3)bad("left out the bass C3, played on: should be at step 3, is at "+a.at);
  if(a.res&&a.res.log[0].wrong.length)bad("notes of the next chord counted wrong: "+JSON.stringify(a.res.log[0].wrong));if(a.res&&JSON.stringify(a.res.log[0].skipped)!=="[48]")bad("the left-out bass C3 should be logged skipped: "+JSON.stringify(a.res&&a.res.log[0].skipped));
  {const j=learn.judge?learn.judge(a.res):null;if(j){const m0=j.measures.find(x=>x.m===0);out.judged=m0;if(!m0||m0.skipped!==1||m0.wrong)bad("judged: measure 1 should show 1 skipped, 0 wrong: "+JSON.stringify(m0))}}
  /* a changed note (E4 → Eb4) in the first chord, then on */
  let c=run([48,60,63,67,62,67,71]);out.c=c.at;if(c.at!==2)bad("changed note then the next chord: should be at step 2, is at "+c.at);
  /* one stray note that happens to be in the next chord: stays */
  let d=run([48,60,64,71]);out.d=d.at;if(d.at!==0)bad("one stray note moved it: at "+d.at);
  /* everything as written still works */
  let e=run([48,60,64,67,62,67,71,72,47,62,67,64]);out.e=e.res&&e.res.complete;if(!out.e)bad("playing as written didn't finish");
  return out});
console.log(JSON.stringify({r,errs}));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
