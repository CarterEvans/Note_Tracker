/* Checks the big store (2026-12-18): the written-music caches (mxScores, mxScoreFigs) move out of localStorage into
   IndexedDB on the first load, keep their contents, survive a reload, and new saves go there, not to localStorage.
   Run with: node tests/big-store.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(800);
/* an old browser: both caches in localStorage */
await p.evaluate(()=>{storageGuard.raw("mxScores",JSON.stringify([{id:"xml:old",s:"xml",name:"Old",d:1,notes:[[0,60,100,64,0,0]]}]));storageGuard.raw("mxScoreFigs",JSON.stringify({old:{k:"x",name:"Old",figures:null}}))});
await p.reload();await p.waitForTimeout(1200);
const r=await p.evaluate(async()=>{const bad=[],ok=(n,c,i)=>{if(!c)bad.push(n+(i!==undefined?" "+JSON.stringify(i):""))};await bigStore.ready;
  ok("moved out of localStorage",localStorage.getItem("mxScores")==null&&localStorage.getItem("mxScoreFigs")==null);
  ok("old score still there",matrixTag.passages().some(x=>x.id==="xml:old"));
  ok("old figures still there",matrixTag.scoreFigs().some(x=>x.id==="xml:old"));
  return bad});
await p.reload();await p.waitForTimeout(1200);
const r2=await p.evaluate(async()=>{const bad=[],ok=(n,c)=>{if(!c)bad.push(n)};await bigStore.ready;
  ok("kept after reload",matrixTag.scoreFigs().some(x=>x.id==="xml:old")&&matrixTag.passages().some(x=>x.id==="xml:old"));
  const xml=`<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${["C","E","G","C"].map((s,i)=>`<note><pitch><step>${s}</step><octave>${i<3?4:5}</octave></pitch><duration>1</duration><type>quarter</type></note>`).join("")}</measure></part></score-partwise>`;
  matrixTag.scoreFigures({id:"new1",name:"New",xml});await bigStore.flush();
  ok("new figures saved to the big store",JSON.parse(bigStore.get("mxScoreFigs")).new1&&localStorage.getItem("mxScoreFigs")==null);
  return bad});
await p.reload();await p.waitForTimeout(1200);
const r3=await p.evaluate(async()=>{await bigStore.ready;return matrixTag.scoreFigs().some(x=>x.id==="xml:new1")?[]:["new figures lost on reload"]});
const bad=[...r,...r2,...r3];console.log(JSON.stringify({bad,errs}));await b.close();process.exit(bad.length||errs.length?1:0)})();
