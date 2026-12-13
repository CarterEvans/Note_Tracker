/* Checks the Raw timeline (Carter, 2026-12-13): every key on a grand staff by pitch, across by real time only (100 ms marks),
   nothing the app decides shown; live playing and saved pieces. Run with: node tests/raw-timeline.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const fails=[],ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  document.getElementById("rawTab").click();const a=document.getElementById("fpRaw");ok("opens full page",a&&!a.hidden&&getComputedStyle(a).position==="fixed");
  ok("hint when nothing played",/Play something/.test(a.textContent));
  /* live: a rolled C chord (C4 E4 G4, 100 ms apart) then a bass C2, with the pedal */
  const t0=performance.now(),R=rawRoll;R.pedal(1,t0);R.on(60,70,t0);R.on(64,72,t0+100);R.on(67,74,t0+200);R.off(60,t0+900);R.off(64,t0+900);R.off(67,t0+900);R.on(36,60,t0+1000);R.off(36,t0+1500);R.pedal(0,t0+1600);
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));
  const svg0=a.querySelector(".rwScroll svg");ok("drawn",!!svg0);
  const rows=[...svg0.querySelectorAll(".rwRow")].map(g=>g.dataset.l);ok("eight levels top to bottom",rows.join()==="Whole,Half,Quarter,8th,16th,32nd,64th,Raw",rows);
  const xs=l=>[...svg0.querySelectorAll(`.rwRow[data-l="${l}"] ellipse`)].map(e=>+e.getAttribute("cx"));
  ok("16th: C E G (0/100/200 ms) stack on the first mark",new Set(xs("16th").slice(0,3)).size===1,xs("16th"));
  {const x=xs("64th");ok("64th: moved back to 0, 62.5, 187.5 ms",Math.abs(x[1]-x[0]-62.5*rawRoll.SET.PX)<.01&&Math.abs(x[2]-x[0]-187.5*rawRoll.SET.PX)<.01,x)}
  ok("Whole: everything in the first bar on its line",new Set(xs("Whole")).size===1,xs("Whole"));
  ok("bucket rows have no held bars",!svg0.querySelector('.rwRow[data-l="16th"] .rwBar'));
  ok("bucket marks: 64th row has 16 per second",svg0.querySelectorAll('.rwRow[data-l="64th"] .rwMark').length>=24);
  const svg=svg0.querySelector('.rwRow[data-l="Raw"]');
  const heads=[...svg.querySelectorAll("ellipse")].map(e=>({x:+e.getAttribute("cx"),y:+e.getAttribute("cy")}));ok("4 noteheads",heads.length===4,heads);
  const px=R.SET.PX;ok("x is real time (100 ms = "+100*px+" px)",Math.abs(heads[1].x-heads[0].x-100*px)<.01&&Math.abs(heads[3].x-heads[0].x-1000*px)<.01,heads);
  ok("pitch on the staff: E4 above C4, G4 above E4",heads[1].y<heads[0].y&&heads[2].y<heads[1].y,heads);
  ok("C4 on a ledger line below the treble (one line under E4)",Math.abs(heads[0].y-heads[1].y-10)<.01,heads);ok("C2 on the bass staff, low",heads[3].y-heads[0].y>70,heads);
  const marks=[...svg.querySelectorAll("line")].filter(l=>l.getAttribute("x1")===l.getAttribute("x2")&&+l.getAttribute("y2")-+l.getAttribute("y1")>100);ok("100 ms marks",marks.length>=15,marks.length);
  const txt=[...svg.querySelectorAll("text")].map(t=>t.textContent);ok("seconds numbered",txt.includes("1 s"),txt);
  ok("no app labels (chords, hands, rolled)",!txt.some(t=>/rolled|C major|Right|Left|♭/.test(t)),txt);
  const beats=[...svg.querySelectorAll(".rwBeat")].map(l=>({x:+l.getAttribute("x1"),w:+l.getAttribute("stroke-width")}));ok("red quarter lines every 1000 ms at 60 BPM, thicker every 4th",beats.length>=3&&Math.abs(beats[1].x-beats[0].x-1000*px)<.01&&Math.abs(beats[0].x-heads[0].x)<.01&&beats[0].w>beats[1].w,beats);
  ok("pedal strip",svg.querySelectorAll("rect[fill='#7c3aed']").length===1);
  const held=[...svg.querySelectorAll(".rwBar")].map(l=>+l.getAttribute("width"));ok("held lines are the held time",Math.abs(held[0]-900*px)<.01&&Math.abs(held[3]-500*px)<.01,held);
  svg0.querySelector('.rwRow[data-l="64th"] .rwN:nth-of-type(2)');[...svg0.querySelectorAll('.rwRow[data-l="64th"] .rwN')][1].dispatchEvent(new MouseEvent("click",{bubbles:true}));ok("tap on a level says where it moved",/E4.*64th row: moved back to the mark at 0\.063 s/.test(a.querySelector(".rwInfo").textContent),a.querySelector(".rwInfo").textContent);
  svg.querySelector(".rwN").dispatchEvent(new MouseEvent("click",{bubbles:true}));ok("tap shows the raw numbers",/C4 \(key 60\) · pressed at 0\.000 s · held 900 ms · velocity 70/.test(a.querySelector(".rwInfo").textContent),a.querySelector(".rwInfo").textContent);
  /* sharps written as ♯ */
  R.on(61,50,t0+1700);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));ok("black key with ♯, still held red",[...a.querySelectorAll('.rwScroll .rwRow[data-l="Raw"] text')].some(t=>t.textContent==="♯")&&!!a.querySelector(".rwScroll .rwBar[fill='#e5484d']"));R.off(61,t0+1800);
  /* a saved piece */
  localStorage.setItem("mxPassages",JSON.stringify([{id:"psT",d:Date.now(),s:"free",notes:[[0,72,400,80,0,0],[250,48,600,60,1,0]],ped:[]}]));
  a.querySelector(".rwClose").click();ok("closes",a.hidden);document.getElementById("rawTab").click();
  const s=a.querySelector(".rwSel");ok("saved piece listed",[...s.options].some(o=>o.value==="psT"));s.value="psT";s.dispatchEvent(new Event("change"));
  const h2=[...a.querySelectorAll('.rwScroll .rwRow[data-l="Raw"] ellipse')].map(e=>+e.getAttribute("cx"));ok("saved piece drawn by time",h2.length===2&&Math.abs(h2[1]-h2[0]-250*px)<.01,h2);
  return fails});
await p.screenshot({path:'/tmp/raw.png'});
console.log(r.length||errs.length?"FAIL\n"+[...r,...errs].join("\n"):"raw timeline: all checks passed");await b.close();process.exit(r.length||errs.length?1:0)})();
