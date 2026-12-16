/* Checks Free play sheet music (Carter, 2026-12-06): time signature guessed from the playing (incl. 6/8), the metronome's
   tempo and time signature used as they are, a one-tap fix that redraws and is kept, and the sheet drawn after a piece.
   Run with: node tests/free-sheet.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const A=timeRead.analyse,bad=[],out={},N=(t,midi,dur,v=60,left=0)=>({t,midi,dur,v,left});
  /* 6/8: dotted-quarter beats at 80 BPM (750 ms), eighths in threes, first of each bar louder */
  {const ns=[];for(let i=0;i<36;i++)ns.push(N(i*250,60+(i%3)*4,230,i%6===0?90:i%3===0?70:50));const a=A(ns,[]);out.c68=[a.sig,a.bpm,a.meter];
    if(a.sig!=="6/8")bad.push("6/8 not found: "+JSON.stringify(out.c68));else if(Math.abs(a.bpm-80)>4)bad.push("6/8 tempo should be the dotted quarter (80): "+a.bpm)}
  /* 3/4 stays 3/4; forcing 4/4 and 6/8 */
  {const ns=[];for(let i=0;i<24;i++)ns.push(N(i*600,60,550,i%3?50:85));const a=A(ns,[]);out.c34=a.sig;if(a.sig!=="3/4")bad.push("3/4: "+a.sig);
    const f=A(ns,[],{meter:4});if(f.sig!=="4/4"||!f.forced)bad.push("forcing 4/4: "+f.sig);
    const g=A(ns,[],{meter:"6/8"});if(g.sig!=="6/8")bad.push("forcing 6/8: "+g.sig);
    const sh=timeRead.sheet(ns,[],a);out.sh=[sh.beats,sh.den,sh.ev.length];if(sh.beats!==3||sh.den!==4||sh.ev.length!==48)bad.push("sheet events for 3/4: "+out.sh)}
  /* metronome on: its tempo and time signature as they are, even with no accents and a little rushing */
  {const ns=[];for(let i=0;i<16;i++)ns.push(N(100+i*500-(i%2?20:0),62,450,60));const a=A(ns,[],{metro:true,bpm:120,beats:3,t0:100});out.metro=[a.sig,a.bpm,a.metro];
    if(a.sig!=="3/4"||a.bpm!==120||!a.metro)bad.push("metronome on should use its 120 BPM 3/4: "+out.metro)}
  /* a rolled chord with an octave (keys 15-45 ms apart) then a quick arpeggio: the chord stays one chord on the sheet (Carter, 2026-12-09) */
  {const ns=[[0,66,1086,0],[20,62,1134,0],[38,35,189,1],[53,71,1108,0],[69,74,1094,0],[83,47,204,1],[535,54,580,1],[1047,59,735,1],[1585,62,407,1]].map(([t,m,d,l])=>N(t,m,d,70,l));
    const a=A(ns,[]),sh=timeRead.sheet(ns,[],a),on=sh.ev.filter(e=>e[1]===1&&[66,62,35,71,74,47].includes(e[2])&&e[0]<300).map(e=>e[0]);out.roll=[a.bpm,on];
    if(new Set(on).size!==1)bad.push("rolled chord split on the sheet: "+JSON.stringify(out.roll))}
  /* through Free play: a piece played, then 8 s of silence ends it and the sheet shows */
  go("free");await new Promise(r=>setTimeout(r,300));const t0=performance.now();
  const notes=[];for(let i=0;i<24;i++)notes.push({t:t0+i*600,midi:60+(i%3?4:0),left:0,dur:550,v:i%3?50:85});
  matrixTag.hear(notes,{src:"free",bpm:100,auto:true});matrixTag.end();await new Promise(r=>setTimeout(r,200));
  /* it lives in its own tab next to Identification (Carter, 2026-12-07), not under the chord readout */
  document.getElementById("timeTab").click();await new Promise(r=>setTimeout(r,100));out.tabOpen=!document.getElementById("fpTimed").hidden&&document.getElementById("sheet").hidden;if(!out.tabOpen)bad.push("Time & sheet tab didn't open");
  if(/🎼|Time \(whole piece\)/.test(document.getElementById("mxRead").innerText))bad.push("the time guess is still under the readout");
  out.text=document.getElementById("fpTimeText").innerText;if(!/BPM/.test(out.text))bad.push("tab has no whole-piece time summary: "+out.text);
  /* a key played on Home still goes through (on() must not throw) */
  try{on(60,80);off(60)}catch(e){bad.push("playing a key on Home threw: "+e.message)}
  /* the Notation tab is gone (Carter, 2026-12-16: Raw timeline does it better) */
  if(document.getElementById("staffTab"))bad.push("Notation tab is still on Home");
  document.getElementById("identTab").click();await new Promise(r=>setTimeout(r,100));out.identBack=!document.getElementById("fpIdent").hidden&&document.getElementById("fpTimed").hidden&&document.getElementById("sheet").hidden;if(!out.identBack)bad.push("Identification tab didn't switch");
  document.getElementById("timeTab").click();await new Promise(r=>setTimeout(r,100));
  const el=document.querySelector("#fpTimed");out.head=el&&el.querySelector(".fpSheetHead")?el.querySelector(".fpSheetHead").innerText:"";
  out.svg=el?el.querySelectorAll(".fpSheet svg ellipse").length:0;if(!/3\/4/.test(out.head)||!out.svg)bad.push("no sheet after the piece: "+out.head+" "+out.svg);
  /* one tap to correct: 6/8 */
  const b68=el&&el.querySelector('[data-sig="6/8"]');if(b68){b68.click();await new Promise(r=>setTimeout(r,100))}
  out.head2=(document.querySelector("#fpTimed .fpSheetHead")||{}).innerText||document.querySelector("#fpTimed").innerHTML.slice(0,200);if(!/6\/8/.test(out.head2)||!/your choice/.test(out.head2))bad.push("tapping 6/8 didn't redraw: "+out.head2);
  const kept=JSON.parse(localStorage.getItem("mxPassages")||"[]").pop();out.kept=kept&&kept.meterFix;if(out.kept!=="6/8")bad.push("the choice wasn't kept with the piece: "+out.kept);
  const auto_=document.querySelector('#fpTimed [data-sig=""]');if(auto_){auto_.click();await new Promise(r=>setTimeout(r,100))}
  out.head3=(document.querySelector("#fpTimed .fpSheetHead")||{}).innerText||"";if(!/3\/4/.test(out.head3))bad.push("back to the app's guess: "+out.head3);
  return{bad,out}});
console.log(JSON.stringify({...r,errs}));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
