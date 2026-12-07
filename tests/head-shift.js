/* Checks (Carter, 2026-12-07): when notes a step apart share a stem, the engraver puts one head on the other side; the
   timing copy of each note must line up with its own head. Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/head-shift.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const bad=[],N=(s,o,chord)=>`<note>${chord?"<chord/>":""}<pitch><step>${s}</step><octave>${o}</octave></pitch><duration>2</duration><type>half</type></note>`;
  const x=`<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${N("E",4)}${N("F",4,1)}${N("A",4,1)}${N("G",4)}</measure></part></score-partwise>`;
  const box=document.createElement("div");box.style.width="900px";box.id="hsBox";box.className="osmd";document.body.prepend(box);const sc=parseScore(x),v=await showSheet(box,x,sc);if(!v.osmd)return{bad:["no OSMD"]};
  const mk=(midi,l)=>({m:0,rel:0,staff:1,midi,sp:{l,a:0,o:4},off:0,q:0,n:1,grid:null});setTiming(v,[mk(64,"E"),mk(65,"F"),mk(69,"A")]);
  const heads=[...box.querySelectorAll(".tmHead")].map(e=>e.getBoundingClientRect()),eng=[...box.querySelectorAll(".vf-notehead")].map(h=>h.getBoundingClientRect());
  const cx=r=>Math.round(r.left+r.width/2);const out={copies:heads.map(cx),engraved:eng.map(cx)};
  if(heads.length!==3)bad.push("expected 3 copies");else{const e=out.copies[0],f=out.copies[1],a=out.copies[2];
    if(f-e<6)bad.push("F (a step above E) should sit to the right like its engraved head: "+out.copies);if(Math.abs(a-e)>2)bad.push("A stays with E: "+out.copies);
    const ef=out.engraved[1]-out.engraved[0];if(Math.abs((f-e)-ef)>3)bad.push("copy shift should match the engraved shift: "+(f-e)+" vs "+ef);for(let i=0;i<3;i++)if(Math.abs(out.copies[i]-out.engraved[i])>7)bad.push("copy "+i+" should sit on its engraved head: "+out.copies[i]+" vs "+out.engraved[i])}
  window.scrollTo(0,0);return{bad,out}});
console.log(JSON.stringify({...r,errs}));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
