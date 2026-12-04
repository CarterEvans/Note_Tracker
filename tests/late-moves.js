/* Checks that the problem spotter finds the exact note-to-note move that comes in late (Carter, 2026-12-04): the
   Minuet's right hand is played three times through at a steady pace, with one move held back 350 ms each time.
   That move, and only that one, should be listed with its notes and how late it was, and the problem spots panel
   should show it. Run with: node tests/late-moves.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\/(?!app\.test)/,rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{
  await library.ready();localStorage.removeItem("pianoSpots");const piece=library.get("minuet"),score=parseScore(piece.xml),out={bad:[]},bad=t=>out.bad.push(t);
  let clock=1000;const real=performance.now.bind(performance);performance.now=()=>clock;
  const st=learn.spotter(buildTimeline(score,{hand:"right"}).notes).steps,J=st.findIndex(s=>s.m===5&&st[st.indexOf(s)-1].m===5);
  out.target=st[J-1].notes.map(n=>n.midi)+" -> "+st[J].notes.map(n=>n.midi)+" m"+(st[J].m+1);
  for(let pass=0;pass<3;pass++){learn.bgStart({piece,score,hand:"right"});learn.bgSeek(0);let last=st[0].at;
    for(let k=0;k<40;k++){clock+=(st[k].at-last)*500+(k===J?350:0)+(pass+k)%3*10;last=st[k].at;for(const n of st[k].notes)learn.bgNote(n.midi)}
    learn.bgStop();clock+=5000}
  performance.now=real;
  const d=JSON.parse(localStorage.getItem("pianoSpots"))["minuet|right"],L=learn.lateMoves(d);
  out.moves=L.map(x=>"m"+(x.m+1)+" "+x.from+" → "+x.to+" "+x.lateN+"/"+x.of+" +"+x.ms+"ms");
  if(!L.length||L[0].m!==st[J].m||L[0].to!==st[J].notes.map(n=>["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"][n.midi%12]+(Math.floor(n.midi/12)-1)).join("+"))bad("the late move wasn't found first");
  if(L.length>1)bad("moves played on time were listed too");
  if(L[0]&&(L[0].ms<250||L[0].ms>450))bad("lateness should be about 350 ms, got "+L[0].ms);
  await music.goTo("minuet",{hand:"right",from:1,to:32,speed:60});document.getElementById("pr-open").click();await new Promise(r=>setTimeout(r,1500));
  document.getElementById("pr-spots").click();const txt=document.getElementById("prReview").innerText;out.panel=(txt.match(/⏱[^]*?ms late/)||[""])[0];
  if(!/B4 → C5 came late 3 of the last 3 times/.test(txt))bad("the problem spots panel doesn't show the late move");
  const lb=document.querySelector("[data-lloop]");if(lb){lb.click();out.looped=[document.getElementById("pr-from").value,document.getElementById("pr-to").value];if(out.looped.join()!=="6,6")bad("Loop it didn't pick measure 6")}else bad("no Loop it button");
  return out});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("PAGE ERRORS",errs);const fail=r.bad.length||errs.length;console.log(fail?"FAIL":"OK");await b.close();process.exit(fail?1:0)})();
