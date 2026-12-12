/* Checks the storage guard (2026-12-12): with localStorage full, a new piece still saves (oldest mxPlayed/mxLinks records
   are dropped to make room) and Time & sheet / Analysis show it. Run with: node tests/storage-guard.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1200);
/* fill storage: big mxPlayed, then filler until full */
await p.evaluate(()=>{const W=(k,v)=>storageGuard.raw(k,v),rec={k:"chord",d:1,x:"y".repeat(900)};W("mxPlayed",JSON.stringify(Array(2800).fill(rec)));W("mxLinks",JSON.stringify(Array(400).fill(rec)));
  let i=0;try{for(;i<400;i++)W("fill"+i,"z".repeat(50000))}catch(e){}for(let s=20000;s>=10;s=Math.floor(s/2)){try{for(;;)W("fill"+(i++),"z".repeat(s))}catch(e){}}});
await p.reload();await p.waitForTimeout(1200);
const r=await p.evaluate(async()=>{const bad=[],out={};out.before=JSON.parse(localStorage.getItem("mxPlayed")).length;
  go("free");await new Promise(r=>setTimeout(r,300));const t0=performance.now(),notes=[];for(let i=0;i<24;i++)notes.push({t:t0+i*600,midi:60+(i%3?4:0),left:0,dur:550,v:i%3?50:85});
  matrixTag.hear(notes,{src:"free",bpm:100,auto:true});matrixTag.end();await new Promise(r=>setTimeout(r,300));
  const ps=matrixTag.passages();out.saved=ps.length&&ps[ps.length-1].time?true:false;if(!out.saved)bad.push("piece not saved with storage full");
  out.after=JSON.parse(localStorage.getItem("mxPlayed")).length;if(!(out.after<out.before))bad.push("nothing freed");
  document.getElementById("timeTab").click();await new Promise(r=>setTimeout(r,200));out.time=document.getElementById("fpTimeText").innerText;if(!/BPM/.test(out.time))bad.push("Time & sheet empty");
  matrixTag.analysis.open();await new Promise(r=>setTimeout(r,300));out.ana=!!document.querySelector("#fpAna .anSheet svg ellipse");if(!out.ana)bad.push("Analysis has no sheet");
  return{bad,out}});
console.log(JSON.stringify({...r,errs}));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
