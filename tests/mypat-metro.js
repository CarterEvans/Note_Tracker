/* Checks the metronome on the Known figures recording page (Carter, 2026-12-08): it clicks at the BPM box, stops the
   tempo guess, and reads the rhythm against its clicks. Run with: node tests/mypat-metro.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{let PL_;const fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const $=id=>document.getElementById("mp-"+id),M=myPatterns,sleep=ms=>new Promise(r=>setTimeout(r,ms));
  /* count the clicks */
  let clicks=[];const real=window.clickAt;window.clickAt=(ac,ms,acc)=>{clicks.push([ms,acc])};
  go("mypat");ok("metronome box",!!$("metro"));ok("beats box hidden while off",$("beatsBox").hidden);
  $("bpm").value=120;$("bpm").dispatchEvent(new Event("input"));
  $("metro").checked=true;$("metro").dispatchEvent(new Event("change"));
  ok("beats box shown",!$("beatsBox").hidden);ok("tempo guess turned off",!$("detect").checked);ok("running",M.metro().on);
  await sleep(1300);ok("clicks at 120 BPM",clicks.length>=3&&Math.abs(clicks[1][0]-clicks[0][0]-500)<1,clicks);
  ok("accent on beat 1 of 4",clicks[0][1]&&!clicks[1][1]&&!clicks[2][1],clicks);
  /* play q e e q, each note a little off the click (up to 18 ms) */
  M.reset();const {t0}=M.metro(),beat=500,start=Math.ceil((performance.now()-t0)/beat+1)*beat+t0;
  const plan=[[60,0,-15],[64,500,18],[67,750,-12],[72,1000,10]];
  for(const[n,at,j]of plan){await sleep(Math.max(0,start+at+j-performance.now()));M.play(n,70);await sleep(n===72?480:200);M.off(n)}
  await sleep(300);const rc=$("r-rcode").value||$("a-rcode").value;want("rhythm read against the clicks",rc,"q e e q");
  ok("note says the metronome is on",/metronome on/.test($("bpmNote").textContent),$("bpmNote").textContent);
  /* the take is read like a Home piece (marked Known figures), counts as a play of a saved figure with the same intervals, and keeps its timing */
  PL_=patternLib;const fig=PL_.mine.add({name:"Test arp",code:"1 3 5 8",hand:"right",exact:true,played:[[48,0,200,70,"r"],[52,500,200,70,"r"],[55,750,200,70,"r"],[60,1000,200,70,"r"]]});
  M.reset();const pl=M.plays()[fig.id];ok("counted as a play of the saved figure",pl&&pl.length===1,M.plays());
  ok("timing kept per step, near the click",pl&&pl[0].offs&&pl[0].offs.length===4&&pl[0].offs.every(o=>Math.abs(o)<=25)&&pl[0].bpm===120,pl);
  ok("shown beside the figure",/played 1 time here · usually/.test(M.playsText(fig.id)),M.playsText(fig.id));
  PL_.flush(true);matrixTag.end();const ps=matrixTag.passages(),lastP=ps[ps.length-1];ok("kept as a piece marked Known figures",lastP&&lastP.s==="mypat"&&lastP.metro,lastP&&[lastP.s,lastP.metro]);
  ok("not in Discovered",!knownFigures.discovered().some(d=>d.pieces&&d.count&&false)&&knownFigures.discovered().length===0,knownFigures.discovered());
  ok("remembered",/^1\|4/.test(localStorage.getItem("mpMetro")),localStorage.getItem("mpMetro"));
  go("home");ok("stops when leaving the page",!M.metro().on);const n=clicks.length;await sleep(400);want("no clicks after leaving",clicks.length,n);
  go("mypat");ok("starts again on return (still ticked)",M.metro().on);
  $("metro").checked=false;$("metro").dispatchEvent(new Event("change"));ok("off",!M.metro().on);
  window.clickAt=real;return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
