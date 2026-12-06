/* Checks time-analysis.js and "save only after the piece is over" (Carter's time rules, 2026-12-05).
   Run with: node tests/time-analysis.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const A=timeRead.analyse,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const Q=600,N=(t,midi,dur,v=60,left=0)=>({t,midi,dur,v,left});
  /* 1. quarters at 100 BPM in 3/4: beat 1 louder */
  {const ns=[];for(let i=0;i<24;i++)ns.push(N(i*Q,60+(i%3?4:0),550,i%3?50:85));const a=A(ns,[]);
    want("3/4 from velocity",[a.meter,a.pickup],[3,0]);ok("tempo 100",Math.abs(a.bpm-100)<=2,a.bpm);want("8 bars",a.bars.length,8);
    want("quarters",[...new Set(a.notes.map(n=>n.name))],["q"]);want("legato-ish held %",a.notes[0].held,92);want("no rests",a.rests.length,0)}
  /* 2. 4/4 with a one-beat pickup: accents on beats 2, 6, 10 ... */
  {const ns=[];for(let i=0;i<21;i++)ns.push(N(i*Q,62,500,(i-1)%4===0?90:55));const a=A(ns,[]);want("4/4 with a pickup of 1",[a.meter,a.pickup],[4,1])}
  /* 3. equal velocity: chord changes every 4 beats decide the bars */
  {const ns=[];for(let i=0;i<16;i++)ns.push(N(i*Q,60,500,60));const a=A(ns,[],{chordTimes:[2*Q,6*Q,10*Q,14*Q]});want("bars from chord changes",[a.meter,a.pickup],[4,2])}
  /* 4. staccato quarters are quarters, not eighth + rest; a full beat of silence is a rest */
  {const ns=[];for(let i=0;i<8;i++)ns.push(N(i*Q,64,200,i%4?55:85));ns.push(N(8*Q,64,250,85),N(10*Q,64,500,55),N(11*Q,64,500,55),N(12*Q,64,500,85));const a=A(ns,[]);
    want("staccato stays a quarter",a.notes.slice(0,8).map(n=>n.name),Array(8).fill("q"));ok("staccato held about 33%",a.notes[0].held<=40,a.notes[0].held);
    want("a beat and more of silence is a rest",a.rests.map(x=>x.name),["q"]);want("…the short note fills to the beat",a.notes[8].name,"q")}
  /* 5. the same silence with the pedal down is not a rest */
  {const ns=[N(0,60,500),N(Q,62,500),N(2*Q,64,200),N(4*Q,65,500),N(5*Q,67,500),N(6*Q,65,500),N(7*Q,64,500)];const a=A(ns,[[0,1],[3000,0]]);want("pedal down: no rest",a.rests.length,0);want("…the note is a half",a.notes[2].name,"h")}
  /* 6. a rolled chord is one press, timed from its first key; every key kept */
  {const ns=[N(0,48,1100,70,1),N(18,52,1080,60,1),N(40,55,1060,60,1),N(1200,48,1100,70,1),N(1215,52,1080,60,1),N(1230,55,1060,60,1),N(2400,48,1100,70,1),N(3600,48,1100,70,1)];const a=A(ns,[],{bpm:100});
    want("one note per chord",a.notes.length,4);want("roll spread and gaps",[a.rolls[0].spread,a.rolls[0].gaps],[40,[18,22]]);want("half notes",a.notes.map(n=>n.name),["h","h","h","h"])}
  /* 7. a key held into the next chord is its own (tied) note; the chord ends when the next starts */
  {const ns=[N(0,48,2400,70,1),N(0,52,550,60,1),N(0,55,550,60,1),N(600,53,550,60,1),N(600,57,550,60,1),N(1200,52,550,60,1),N(1200,55,550,60,1),N(1800,53,550,60,1)];const a=A(ns,[],{bpm:100});
    want("held bass tied",a.notes[0].tied,[48]);ok("held note logged",a.held.length===1&&a.held[0].midi===48,a.held)}
  /* 8. pedal: C E G broken then B under the pedal = Cmaj7 built with the pedal; C then C# D under the pedal = clash */
  {const ns=[N(0,48,300),N(Q,52,300),N(2*Q,55,300),N(3*Q,59,300),N(4*Q,60,300)];const a=A(ns,[[0,1],[5*Q,0]],{bpm:100});
    ok("pedal-built chords",a.pedal.chords.map(c=>c.name).includes("C")&&a.pedal.chords.map(c=>c.name).includes("Cmaj7"),a.pedal.chords);want("no clash",a.pedal.clashes.length,0)}
  {const ns=[N(0,60,300),N(Q,61,300),N(2*Q,62,300),N(3*Q,63,300)];const a=A(ns,[[0,1],[4*Q,0]],{bpm:100});ok("cluster clash",a.pedal.clashes.length>=1&&a.pedal.clashes[0].kind==="cluster",a.pedal.clashes)}
  {const ns=[N(0,48,500),N(0,52,500),N(0,55,500),N(2*Q,50,500),N(2*Q,53,500),N(2*Q,57,500),N(4*Q,48,500)];const a=A(ns,[[0,1],[5*Q,0]],{bpm:100});ok("chord blur",a.pedal.clashes.some(c=>c.kind==="chord blur"),a.pedal.clashes)}
  /* 9. slowing down: every beat's tempo logged, bar changes found */
  {const ns=[];let t=0;for(let i=0;i<24;i++){ns.push(N(t,60,400,i%4?55:85));t+=i<12?600:750}const a=A(ns,[]);
    want("tempo per beat logged",a.tempo.length>=22,true);ok("slows down",a.changes.some(c=>c.pct<=-8),a.changes);ok("range",a.range[0]<=82&&a.range[1]>=98,a.range)}
  /* 10. nothing goes into Patterns/Statistics while playing; everything after the piece ends */
  {const T=matrixTag;T.reset();localStorage.removeItem("mxPlayed");localStorage.removeItem("mxLinks");localStorage.removeItem("mxPassages");
    const before=(stats.data().plays||[]).length,B=3e7,ch=(t,ms,lh)=>[...ms.map(m2=>({t:B+t,midi:m2,left:0,dur:null,v:60})),{t:B+t+5,midi:lh,left:1,dur:null,v:70}];
    T.hear(ch(0,[60,64,67],48),{src:"free",bpm:100});T.pedal(true,performance.now());T.hear(ch(1200,[60,65,69],41),{src:"free",bpm:100});T.hear(ch(2400,[59,62,67],43),{src:"free",bpm:100});
    T.holdPlays([{date:Date.now(),src:"free",p:"test",r:"q",hand:"right",n:3,hit:3,on:3,key:"C major",root:"C"}]);
    T.release(60,B+1000);
    want("nothing saved while playing",[(JSON.parse(localStorage.getItem("mxPlayed")||"[]")).length,(JSON.parse(localStorage.getItem("mxLinks")||"[]")).length,(stats.data().plays||[]).length-before],[0,0,0]);
    ok("the chord guess is shown instantly",/Chord: /.test(document.querySelector("#mxRead .c")?.textContent||""),document.querySelector("#mxRead .c")?.textContent);
    ok("no (so far)",!/so far/.test(document.getElementById("mxRead")?.textContent||""));
    const y=T.end();want("after the piece: chords saved",JSON.parse(localStorage.getItem("mxPlayed")).filter(x=>x.k==="chord").length,3);want("links saved",JSON.parse(localStorage.getItem("mxLinks")).length,2);
    want("pattern plays counted at the end",(stats.data().plays||[]).length-before,1);
    const ps=T.passages()[0];ok("time analysis kept",!!ps.time&&ps.time.notes.length>0,ps.time);want("release kept",ps.notes[0][2],1000);ok("pedal press kept",ps.ped.length>=1&&ps.ped[0][1]===1,ps.ped);
    ok("Time line shown",/Time \(whole piece\)/.test(document.getElementById("mxRead")?.textContent||""));T.reset()}
  /* 11. random playing never throws */
  for(let k=0;k<200;k++){const ns=[];let t=0;for(let i=0;i<40;i++){t+=[90,150,300,600,900,2500][Math.random()*6|0];const c=1+(Math.random()*3|0);for(let j=0;j<c;j++)ns.push(N(t+j*12,36+(Math.random()*50|0),Math.random()<.1?null:50+Math.random()*900,30+(Math.random()*80|0),Math.random()<.4?1:0))}
    const ped=[];let pt=0;for(let i=0;i<6;i++){pt+=Math.random()*4000;ped.push([pt,i%2?0:1])}
    try{const a=A(ns,ped);if(a&&!timeRead.text(a))fails.push("empty text")}catch(e){fails.push("random: "+e.message);break}}
  return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
