/* Checks two fixes from Carter's Benny and the Jets test (2026-12-08):
   1. repeated chords: a chord played with a note left out doesn't keep the follower stuck; the next strike of the same
      chord moves on and later chords are marked.
   2. speed: a played note redraws only its own timing mark, and note-head positions are read once, not on every note.
   Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/repeated-chords.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('**/*supabase*/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const out={bad:[]},bad=t=>out.bad.push(t);let clock=0;const ok=[],ev=[];
  /* 8 C chords, then 8 D minor chords, eighths, right hand */
  const notes=[];for(let k=0;k<16;k++){const c=k<8?[60,64,67]:[62,65,69];for(const midi of c)notes.push({at:k*.5,dur:.5,midi,staff:1,m:Math.floor(k/8),rel:(k%8)*.5})}
  const sp=learn.spotter(notes,{now:()=>clock,on:(k,x)=>{ev.push(k);if(k==="ok")ok.push(x)}});
  const play=keys=>{for(const m of keys){sp.note(m);clock+=10}clock+=250};
  for(let k=0;k<16;k++){const c=k<8?[60,64,67]:[62,65,69];play(k===2||k===5?c.slice(0,2):c)}
  out.ok=ok.length;out.at=sp.at();out.missed=ev.filter(x=>x==="missed").length;
  /* 46 keys played (2 chords with a note left out): all of them marked */
  if(out.ok!==46)bad("every key played should be marked: "+out.ok+" of 46");if(out.missed!==2)bad("the two chords with a note left out should be logged missed once each: "+out.missed);
  if(out.at!==null)bad("should have reached the end: "+JSON.stringify(out.at));return out});
await p.evaluate(async()=>{localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:4,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
r.speed=await p.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));let reads=0,draws=0;const g=Element.prototype.getBoundingClientRect,dt=window.drawTiming;window.drawTiming=function(...a){draws++;return dt.apply(this,a)};
  const score=parseScore(library.get("minuet").xml),st=learn.follower(buildTimeline(score,{from:0,to:3,hand:"right"}).notes).steps;
  practice.play(st[0].notes[0].midi,60);await w(150);
  Element.prototype.getBoundingClientRect=function(){if(this.classList&&this.classList.contains("vf-notehead"))reads++;return g.call(this)};
  const t0=performance.now();for(let k=1;k<12;k++){for(const n of st[k].notes)practice.play(n.midi,60);await w(120)}const ms=performance.now()-t0-11*120;
  Element.prototype.getBoundingClientRect=g;window.drawTiming=dt;return{reads,draws,ms:Math.round(ms),marks:document.querySelectorAll(".tmHead").length}});
if(r.speed.reads>0)r.bad.push("note heads re-read while playing: "+r.speed.reads);if(r.speed.draws>40)r.bad.push("each played note redrew every timing mark: "+r.speed.draws+" draws for 11 notes");if(r.speed.ms>400)r.bad.push("11 notes took "+r.speed.ms+" ms of work");
r.errs=errs;console.log(JSON.stringify(r));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
