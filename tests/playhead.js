/* Checks the playhead (Carter, 2026-12-06): with the metronome on (a BPM set), a bar runs across the measure showing
   where the music is, in Music practice and Sight reading, and goes away when the try stops.
   Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/playhead.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:4,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
const r=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),out={bad:[]},bad=t=>out.bad.push(t),w=ms=>new Promise(r=>setTimeout(r,ms)),ph=()=>document.querySelector("#songStage .playhead");
  q("metro2").checked=true;q("metro2").dispatchEvent(new Event("change"));(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(2400);
  const a=ph();if(!a||a.hidden)bad("no playhead after the count-in");const x1=a&&parseFloat(a.style.left);await w(400);const x2=a&&parseFloat(a.style.left);out.x=[x1,x2];
  if(!(x2>x1))bad("playhead didn't move right: "+x1+" → "+x2);
  (q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(300);if(ph())bad("playhead stayed after stop");
  return out});
const s=await p.evaluate(async()=>{const $=s=>document.querySelector(s),w=ms=>new Promise(r=>setTimeout(r,ms)),out={bad:[]};$('#goSight').click();$('#sr-ai').checked=false;$('#sr-open').click();await w(2500);
  $('#sr-metro2').checked=true;$('#sr-metro2').dispatchEvent(new Event('change'));$('#sr-metro').checked=true;$('#sr-look').value=0;$('#sr-go').click();await w(4600);
  const a=$('#srSheet .playhead');if(!a||a.hidden)out.bad.push("no playhead in sight reading");out.x=a&&a.style.left;$('#sr-go').click();await w(300);if($('#srSheet .playhead'))out.bad.push("sight playhead stayed after stop");return out});
if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
console.log(JSON.stringify({r,s,errs}));await b.close();process.exit(r.bad.length||s.bad.length||errs.length?1:0)})();
