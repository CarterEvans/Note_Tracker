/* Checks loop selection by note (Carter, 2026-12-08): a tap on the sheet picks a whole measure, a drag picks the note
   where it starts and the note where it ends, and the section played is cut to those notes.
   Run with: OSMD=<path to opensheetmusicdisplay.min.js 1.8.9> node tests/note-loop.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>/opensheetmusicdisplay/.test(rt.request().url())&&process.env.OSMD?rt.fulfill({path:process.env.OSMD}):rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
await p.evaluate(async()=>{localStorage.removeItem("prPrefs");await music.goTo("minuet",{hand:"right",from:1,to:4,speed:100})});
await p.evaluate(()=>document.getElementById('pr-open').click());await p.waitForTimeout(2500);
/* note heads of measures 2 and 3 (top staff), in screen pixels */
const pts=await p.evaluate(()=>{const ms=[...document.querySelectorAll("#sheetBox .vf-measure")];const pick=id=>{const m=ms.find(e=>e.id===id);return m?[...m.querySelectorAll(".vf-notehead")].map(h=>{const r=h.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}):[]};return{m2:pick("2"),m3:pick("3")}});
const out={bad:[],pts:[pts.m2.length,pts.m3.length]},bad=t=>out.bad.push(t);
if(pts.m2.length<2||pts.m3.length<2)bad("couldn't find note heads");else{
  {/* a drag from a measure's first note still shows a start bracket */const [a0,c0]=[pts.m2[0],pts.m2[2]];await p.mouse.move(a0[0],a0[1]);await p.mouse.down();await p.mouse.move(c0[0],c0[1],{steps:8});await p.mouse.up();await p.waitForTimeout(200);
    out.firstNote=await p.evaluate(()=>[practice.cut(),!!document.querySelector(".cutMark:not(.end)"),!!document.querySelector(".cutMark.end")]);if(!out.firstNote[1]||!out.firstNote[2])bad("drag from the first note should show both brackets: "+JSON.stringify(out.firstNote))}
  const [a,c]=[pts.m2[1],pts.m3[1]];
  await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move(a[0]+20,a[1],{steps:3});await p.mouse.move(c[0],c[1],{steps:8});await p.mouse.up();await p.waitForTimeout(200);
  Object.assign(out,await p.evaluate(()=>{const q=id=>document.getElementById("pr-"+id),tl=practice.section(),full=buildTimeline(practice&&library.get?parseScore(library.get("minuet").xml):null,{from:1,to:2,hand:"right"});
    return{from:q("from").value,to:q("to").value,cut:practice.cut(),msg:q("live-msg").textContent,marks:document.querySelectorAll(".cutMark").length,startMark:!!document.querySelector(".cutMark:not(.end)"),first:tl.notes[0]&&[tl.notes[0].m,tl.notes[0].rel],last:tl.notes.at(-1)&&[tl.notes.at(-1).m,tl.notes.at(-1).rel],n:tl.notes.length,fullN:full.notes.length,len:tl.length,fullLen:full.length}}));
  if(out.from!=="2"||out.to!=="3")bad("drag should loop measures 2–3: "+out.from+"–"+out.to);
  if(!(out.cut[0]>0))bad("drag should start on a note after the first: "+out.cut);if(!out.startMark)bad("no start bracket");
  if(!out.first||out.first[0]!==1||out.first[1]!==out.cut[0])bad("section should start on the dragged note: "+JSON.stringify(out.first));
  if(!out.last||out.last[0]!==2||out.last[1]!==out.cut[1])bad("section should end on the note let go on: "+JSON.stringify(out.last));
  if(out.n>=out.fullN||out.len>=out.fullLen)bad("section wasn't cut: "+out.n+"/"+out.fullN+" "+out.len+"/"+out.fullLen);
  if(out.marks!==2)bad("two note marks expected, got "+out.marks);if(!/beat/.test(out.msg))bad("message should name the beats: "+out.msg);
  /* a timed try and an own-pace try both start on the cut section without errors */
  out.run=await p.evaluate(async()=>{const q=id=>document.getElementById("pr-"+id),w=ms=>new Promise(r=>setTimeout(r,ms));const r=[];
    for(const on of[true,false]){q("metro2").checked=on;q("metro2").dispatchEvent(new Event("change"));(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(300);r.push(q("go").textContent+" / "+q("live-msg").textContent.slice(0,60));(q("go").click(),q("ref")&&!q("ref").hidden&&(q("rmetro").checked=q("metro2").checked,q("rgo").click()));await w(100)}return r});
  if(out.run.some(x=>/no notes/i.test(x)))bad("tries didn't start: "+out.run);
  /* a tap picks a whole measure again and clears the note ends */
  const t=pts.m3[0];await p.mouse.click(t[0],t[1]);await p.waitForTimeout(200);
  Object.assign(out,await p.evaluate(()=>({tap:[document.getElementById("pr-from").value,document.getElementById("pr-to").value],tapCut:practice.cut(),tapMarks:document.querySelectorAll(".cutMark").length})));
  if(out.tapCut[0]!=null||out.tapCut[1]!=null||out.tapMarks)bad("a tap should clear the note ends: "+out.tapCut);
  if(out.tap.join()!=="3,3"&&out.tap.join()!=="2,3")bad("tap should pick measure 3: "+out.tap)}
out.errs=errs;console.log(JSON.stringify(out,null,1));await b.close();process.exit(out.bad.length||errs.length?1:0)})();
