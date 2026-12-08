/* Checks timing placement (Carter, 2026-12-06): the grid is 1/8 of the piece's smallest division, a copy stops at the
   edge but the exact ms is logged and marked past the edge, the log is kept per exact BPM, and the two buttons
   (⏱ Placement, 📊 Average) are never on together, the average view only when not playing.
   Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/timing-place.js (needs Playwright with Chromium;
   the sheet needs OSMD, which the test can't fetch from the CDN). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='warning')errs.push(m.text())});
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("pianoTimingLog");localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:4,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
const r=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),out={bad:[]},bad=t=>out.bad.push(t),w=ms=>new Promise(r=>setTimeout(r,ms));
  const TP=timingPlace;
  /* grid and edge from a made-up timeline: eighths (0.5) → grid 1/16 of a quarter, edge 0.5 */
  const tl={notes:[{at:0,dur:1,staff:1},{at:1,dur:.5,staff:1},{at:1.5,dur:.5,staff:1}],bars:[{type:4}]};
  const g=TP.grid(tl);out.g=g;if(g.smallest!==.5||Math.abs(g.step-.0625)>1e-9||g.edge!==.5)bad("grid/edge wrong: "+JSON.stringify(g));
  const a=TP.place(.1,g);if(Math.abs(a.q-.125)>1e-9||a.past)bad("0.1 quarter late should snap to 0.125: "+JSON.stringify(a));
  const c=TP.place(-.9,g);if(c.q!==-.5||!c.past)bad("0.9 early should stop at the edge, marked past: "+JSON.stringify(c));
  /* quarters only: edge is half a beat */
  if(TP.grid({notes:[{at:0,dur:1},{at:1,dur:1}],bars:[{type:4}]}).edge!==.5)bad("quarters-only edge should be half a beat");
  /* log per exact BPM, exact ms kept, past the edge counted */
  const n={m:0,rel:0,staff:1,midi:60};TP.log("t:x",100,[{n,ms:30}],g);TP.log("t:x",100,[{n,ms:450}],g);TP.log("t:x",80,[{n,ms:-20}],g);
  const av=TP.averages("t:x",100).get(TP.noteKey(n));out.av=av;if(!av||av.off!==240||av.n!==2||av.past!==1)bad("average at 100 BPM wrong: "+JSON.stringify(av));
  if(TP.bpms("t:x").map(x=>x.bpm).join()!=="80,100")bad("BPMs not kept apart: "+JSON.stringify(TP.bpms("t:x")));
  /* the buttons: average turns placement off, placement turns average off */
  q("metro2").checked=true;q("metro2").dispatchEvent(new Event("change"));
  q("live2").checked=true;q("live2").dispatchEvent(new Event("change"));
  q("live2").checked=true;q("live2").dispatchEvent(new Event("change"));
  q("tpavg").click();if(q("tpl").checked)bad("average view left placement on");out.spotsToo=/Problem spots/.test(document.getElementById("prReview").innerText);if(!out.spotsToo)bad("Problem spots button didn't show the spots list");if(q("live").checked||q("live2").checked)bad("average view left live feedback on");if(!q("tpavg").classList.contains("on"))bad("average view didn't open");
  out.box=(document.querySelector("#prReview .tpCtl")||{}).textContent||"";if(!/Average note placement/.test(out.box)||!/Hand/.test(out.box))bad("Problem spots panel lacks the layer choices: "+out.box);
  q("live2").checked=true;q("live2").dispatchEvent(new Event("change"));if(q("tpavg").classList.contains("on"))bad("placement left the average view open");if(!q("live2").checked)bad("closing the average view didn't turn live feedback back on");
  /* a logged try shows in the average view */
  const sc=parseScore(library.get("minuet").xml),T=buildTimeline(sc,{from:0,to:3,hand:"right"}),bpm=Math.round(sc.tempo*10)/10;
  TP.log("piece:minuet",bpm,T.notes.slice(0,4).map((x,i)=>({n:x,ms:[-40,0,25,900][i]})),TP.grid(buildTimeline(sc)));
  TP.log("piece:minuet",bpm,T.notes.slice(0,4).map((x,i)=>({n:x,ms:[-40,0,25,900][i]})),TP.grid(buildTimeline(sc)));
  q("tpavg").click();await w(50);out.tpList=(document.querySelector("#prReview .tpList")||{}).innerText||"";if(!/Timing at/.test(out.tpList))bad("Problem spots has no timing list");out.tip=[...document.querySelectorAll(".tmk")].map(e=>e.dataset.tip).filter(Boolean).join(" | ").slice(0,300);if(!/on average \(/.test(out.tip))bad("copies should carry a plain-word description");{const hot=document.querySelector(".tmHot");if(!hot)bad("no hover spot on the written notes");else{hot.dispatchEvent(new MouseEvent("mousemove",{bubbles:true,clientX:200,clientY:200}));const tt=document.querySelector(".tmTip");out.hover=tt&&!tt.hidden?tt.innerText:"";if(!/Measure \d+ right hand/.test(out.hover)||!/on average/.test(out.hover))bad("hovering a note should show its timing in words: "+out.hover)}}out.heads=document.querySelectorAll(".tmHead").length;out.past=document.querySelectorAll(".tmHead.past").length;out.sel=(document.querySelector("#prReview .tpCtl .tp-bpm")||{}).value;
  if(out.heads!==4)bad("average view should show 4 copies, shows "+out.heads);if(out.past!==1)bad("the 900 ms note should sit at the edge marked past: "+out.past);
  /* layers: untick placement hides copies; tempo layer draws rush/drag bands */
  {const cb=k=>document.querySelector('#prReview .tpCtl input[data-ly="'+k+'"]');out.bands=document.querySelectorAll(".tempoBand").length;if(!out.bands)bad("tempo layer drew no rush/drag band");
  cb("place").checked=false;cb("place").dispatchEvent(new Event("change"));await w(50);if(document.querySelectorAll(".tmHead").length)bad("unticking note placement left copies");
  cb("tempo").checked=false;cb("tempo").dispatchEvent(new Event("change"));await w(50);if(document.querySelectorAll(".tempoBand").length)bad("unticking tempo left bands");
  cb("place").checked=true;cb("place").dispatchEvent(new Event("change"));cb("tempo").checked=true;cb("tempo").dispatchEvent(new Event("change"));await w(50);
  if(!/Starting BPM/.test(document.querySelector("#prReview .tpCtl").textContent))bad("no Starting BPM filter");
  const hs=()=>document.querySelector("#prReview .tpCtl .tp-hand");hs().value="left";hs().dispatchEvent(new Event("change"));await w(50);out.leftHeads=document.querySelectorAll(".tmHead").length;if(out.leftHeads)bad("left hand filter still shows right hand copies: "+out.leftHeads);
  hs().value="right";hs().dispatchEvent(new Event("change"));await w(50);if(document.querySelectorAll(".tmHead").length!==4)bad("right hand filter lost the copies")
  /* Any BPM pools every tempo (Carter, 2026-12-08) */
  TP.log("piece:minuet",bpm*2,T.notes.slice(0,4).map((x,i)=>({n:x,ms:[-20,0,12,450][i]})),TP.grid(buildTimeline(sc)));
  q("tpavg").click();q("tpavg").click();await w(50);{const bs=document.querySelector("#prReview .tpCtl .tp-bpm");out.anyOpt=bs&&bs.options[0].textContent;if(!/Any BPM/.test(out.anyOpt||""))bad("no Any BPM option: "+out.anyOpt);
  else{bs.value="0";bs.dispatchEvent(new Event("change"));await w(50);out.anyHeads=document.querySelectorAll(".tmHead").length;out.anyList=[...document.querySelectorAll("#prReview .tpList")].map(e=>e.innerText.slice(0,40)).join(" || ");out.anyCur=bs.value+"|"+document.querySelector("#prReview .tpCtl .tp-bpm").value;
    if(out.anyHeads!==4||!/any BPM/.test(out.anyList))bad("Any BPM view wrong: "+out.anyHeads+" / "+out.anyList.slice(0,80));
    const A=TP.averages(["piece:minuet"],"any");out.anyN=[...A.values()].map(x=>x.n);if(Math.max(...out.anyN)!==3)bad("Any BPM should pool 3 tries per note: "+out.anyN)}}}
  /* starting closes the average view */
  out.tmk=document.querySelectorAll(".tmk").length;out.lines=document.querySelectorAll(".tmLine").length;
  (q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(100);if(q("tpavg").classList.contains("on"))bad("starting didn't close the average view");
  q("tpavg").click();out.busyMsg=q("live-msg").textContent;if(q("tpavg").classList.contains("on"))bad("average view opened while playing");
  (q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(100);
  /* Problem spots shows averages logged with the metronome even when it's off now, and outside the chosen measures (Carter, 2026-12-07) */
  if(q("tpavg").classList.contains("on"))q("tpavg").click();q("metro2").checked=false;q("metro2").dispatchEvent(new Event("change"));q("from").value=5;q("to").value=6;
  q("tpavg").click();await w(100);out.crossOpt=(document.querySelector("#prReview .tpCtl .tp-bpm option:checked")||{}).textContent;out.crossHeads=document.querySelectorAll(".tmHead").length;
  if(!/metronome|Any BPM/.test(out.crossOpt||"")||out.crossHeads<4)bad("Problem spots should show the metronome averages with the metronome off and other measures chosen: "+out.crossOpt+" / "+out.crossHeads);
  q("tpavg").click();q("metro2").checked=true;q("metro2").dispatchEvent(new Event("change"));
  return out});
if(process.env.SHOT){await p.evaluate(()=>{document.getElementById('pr-tpavg').click()});await p.waitForTimeout(300);await p.screenshot({path:process.env.SHOT})}
r.errs=errs;console.log(JSON.stringify(r,null,1));await b.close();process.exit(r.bad.length||errs.length?1:0)})();
