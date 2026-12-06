/* Checks the shield on the per-note timing average (Carter, 2026-12-06): slips under a shield count only a share,
   a pattern (health to 0) counts fully, clean plays heal, idle weeks fade, BPMs kept apart, slips shown grey.
   Run with: node tests/timing-shield.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1200);
const r=await p.evaluate(()=>{const out={bad:[]},bad=t=>out.bad.push(t),TP=timingPlace,D=864e5;localStorage.removeItem("pianoTimingLog");
  const n={m:0,rel:0,staff:1,midi:60},k=TP.noteKey(n),g={step:.0625,edge:.5,smallest:.5};let t=Date.now()-100*D;
  const play=(src,bpm,ms)=>{t+=60000;TP.log(src,bpm,[{n,ms}],g,t)},av=(src,bpm)=>TP.averages(src,bpm).get(k);
  /* 20 clean in a row → level 4; one bad stop barely moves it */
  for(let i=0;i<20;i++)play("s:a",100,5);let a=av("s:a",100);out.l4=[a.level,a.health];if(a.level!==4||a.health!==6)bad("20 clean should be level 4, health 6: "+JSON.stringify(out.l4));
  play("s:a",100,250);a=av("s:a",100);out.oneSlip=a;if(a.slips!==1)bad("one slip expected");if(a.off>20)bad("one slip at level 4 moved the average too much: "+a.off);
  if(!/1 slip/.test(TP.problemNotes("s:a",100,{notes:[n]}).map(x=>x.text).join()+(TP.slipText(a))))bad("slip text missing");
  play("s:a",100,5);play("s:a",100,5);a=av("s:a",100);if(a.health!==6)bad("two clean plays should heal back to full: "+a.health);
  /* a pattern: way off again and again breaks it, then they count fully */
  for(let i=0;i<3;i++)play("s:a",100,400);a=av("s:a",100);out.pattern=a;if(a.level!==0)bad("3 way-off plays should break level 4 (health 6): level "+a.level);if(a.slips!==1)bad("the old one-off stays a slip, the pattern counts fully: "+a.slips);
  if(a.off<30)bad("the pattern should show in the average: "+a.off);
  /* level 1: 3 significant slips in a row break it */
  for(let i=0;i<3;i++)play("s:b",100,0);a=av("s:b",100);if(a.level!==1||a.health!==3)bad("3 clean should be level 1");
  play("s:b",100,80);play("s:b",100,80);a=av("s:b",100);if(a.level!==1||a.slips!==2)bad("2 significant slips shouldn't break level 1: "+JSON.stringify([a.level,a.slips,a.health]));
  play("s:b",100,80);a=av("s:b",100);if(a.level!==0||a.slips!==0||a.off<40)bad("3rd significant slip should break level 1 and count all three: "+JSON.stringify([a.level,a.slips,a.off]));
  /* small slips cost half */
  for(let i=0;i<3;i++)play("s:c",100,0);for(let i=0;i<5;i++)play("s:c",100,45);a=av("s:c",100);if(a.level!==1||Math.abs(a.health-.5)>1e-6)bad("5 small slips at level 1 should leave 0.5 health: "+a.health);
  /* idle: 3 weeks off at level 2 (health 4) costs 3, a 5th week drops to level 1 */
  for(let i=0;i<5;i++)play("s:d",100,0);t+=21*D;play("s:d",100,0);a=av("s:d",100);out.idle=[a.level,a.health];if(a.level!==2||Math.abs(a.health-1.5)>.01)bad("3 idle weeks at level 2: "+JSON.stringify(out.idle));
  t+=14*D;play("s:d",100,0);a=av("s:d",100);out.idle2=[a.level,a.health];if(a.level!==1)bad("idle to 0 should drop one level: "+JSON.stringify(out.idle2));
  /* BPMs apart: a streak at 120 doesn't protect 100 */
  for(let i=0;i<20;i++)play("s:e",120,0);play("s:e",100,250);a=av("s:e",100);if(a.slips||a.off!==250)bad("120 BPM streak protected 100 BPM: "+JSON.stringify(a));
  return out});
r.errs=errs;console.log(JSON.stringify(r,null,1));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
