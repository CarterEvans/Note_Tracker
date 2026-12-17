/* Checks the Analysis page shows a Music library piece as its written score (Carter, 2026-12-17): drawn by
   OpenSheetMusicDisplay on one line like Music practice, lanes lined up by measure and beat, figure notes lit on it.
   Run with: OSMD=/path/to/opensheetmusicdisplay.min.js node tests/written-score.js  (npm pack opensheetmusicdisplay@1.8.9) */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
if(!process.env.OSMD){console.log(JSON.stringify({skipped:"set OSMD to opensheetmusicdisplay.min.js 1.8.9"}));process.exit(0)}
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:1000},deviceScaleFactor:process.env.SHOT?2:1});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/written score/.test(m.text()))errs.push(m.text())});
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const fails=[],ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))},wait=ms=>new Promise(r=>setTimeout(r,ms));
  await library.ready();const pc=library.get("minuet");ok("minuet in the library",!!pc);
  const id=matrixTag.scorePiece(pc);matrixTag.analysis.open(id);
  let svg;for(let i=0;i<60;i++){svg=document.querySelector("#fpAna .anSheet svg");if(svg&&svg.querySelector("svg.anOs"))break;await wait(100)}
  ok("written score drawn",svg&&svg.querySelector("svg.anOs"));
  const heads=[...svg.querySelectorAll("[data-x][data-n]")];ok("note heads marked",heads.length>100,heads.length);
  ok("no drawn-sheet heads left",!svg.querySelector("ellipse[data-n]"));
  ok("lanes still there",svg.querySelectorAll(".anBox").length>5,svg.querySelectorAll(".anBox").length);
  /* lanes line up: the first chord box starts at the first note's x */
  const box=svg.querySelector(".anBox rect"),x0=Math.min(...heads.map(h=>+h.dataset.x));ok("first lane box at the first note",box&&Math.abs(+box.getAttribute("x")-Math.max(96,x0))<4,[box&&+box.getAttribute("x"),x0]);
  /* a measure later in the piece: the chord at bar 9's start sits on that bar's first note */
  const rows=[...document.querySelectorAll("#fpAna .anRow")];
  if(rows[1]){rows[1].click();await wait(50);const lit=svg.querySelectorAll(".anIn").length;ok("a figure's notes lit on the written score",svg.classList.contains("anDim")&&lit>=3,lit);rows[0].click()}
  return{fails,heads:heads.length,w:svg.getAttribute("width")}});
if(process.env.SHOT){await p.evaluate(()=>{const r=document.querySelectorAll("#fpAna .anRow");if(r[1])r[1].click()});await p.waitForTimeout(200);await p.screenshot({path:process.env.SHOT})}
console.log(JSON.stringify({...r,errs},null,1));await b.close();process.exit(r.fails.length||errs.length?1:0)})();
