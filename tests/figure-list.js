/* The figure list beside the Analysis sheet (Carter, 2026-12-16: "app works like the mockup"). Carter's example: RH block
   chord (whole note), LH octave on beat 1 then an arpeggio from the 5th, over I IV V I twice. The list nests the one-hand
   figures under the two-hand one, each place it was played is a chip, and clicking keeps those notes in colour and fades
   the rest until something else is clicked. Run with: node tests/figure-list.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('**/*supabase*/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const fails=[],ok=(n,c,i)=>{if(!c)fails.push(n+(i!==undefined?" ("+JSON.stringify(i)+")":""))};
  const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");const Q=500,B=5e7,bars=[[36,[60,64,67]],[41,[60,65,69]],[43,[62,67,71]],[36,[60,64,67]]],ns=[];let t=0;
  for(let rep=0;rep<2;rep++)for(const[b,rh]of bars){rh.forEach(m=>ns.push({t:B+t,midi:m,dur:4*Q-20,v:64,left:0}));ns.push({t:B+t,midi:b,dur:Q-20,v:64,left:1},{t:B+t+3,midi:b+12,dur:Q-20,v:64,left:1});
    [b+7,b+12,b+16].forEach((m,k)=>ns.push({t:B+t+Q*(k+1),midi:m,dur:Q-20,v:64,left:1}));t+=4*Q}
  ns.sort((a,b)=>a.t-b.t);T.hear(ns,{src:"free",bpm:120});T.end();document.getElementById("anaTab").click();
  const a=document.getElementById("fpAna"),list=a.querySelector(".anList");ok("list beside the sheet",list&&a.querySelector(".anWrap .anSheet svg"));
  const rows=[...a.querySelectorAll(".anRow")].filter(r=>!/^[FPL]\d/.test(r.dataset.sel)),kinds=rows.map(r=>r.querySelector(".anRk").textContent);
  ok("two-hand figure first, its one-hand figures nested under it",kinds.join("|")==="Whole piece|Two-hand figure|Right-hand figure|Left-hand figure",kinds);
  ok("nested rows indented",rows[2].style.marginLeft==="16px"&&rows[1].style.marginLeft==="0px");
  ok("two-hand name joins its parts",/\+/.test(rows[1].querySelector("b").textContent),rows[1].textContent);
  const chips=[...rows[1].nextElementSibling.querySelectorAll(".anChip")].map(c=>c.textContent);ok("one chip per time, named by chord",chips.join(" ")==="I IV V I I IV V I",chips);
  ok("nothing faded at first",!a.querySelector(".anSheet svg.anDim")&&rows[0].getAttribute("aria-pressed")==="true");
  const svg=a.querySelector(".anSheet svg"),all=svg.querySelectorAll("ellipse[data-n]").length;
  rows[2].click();const inR=[...svg.querySelectorAll("ellipse.anIn")];
  ok("right-hand figure: every RH note lit, others faded",svg.classList.contains("anDim")&&inR.length===24,[inR.length,all]);
  ok("…the row stays selected",rows[2].getAttribute("aria-pressed")==="true"&&rows[0].getAttribute("aria-pressed")==="false");
  ok("…a tint for each place",svg.querySelectorAll("g.anHi rect").length===8);
  rows[1].click();ok("two-hand figure: every note lit",svg.querySelectorAll("ellipse.anIn").length===all,[svg.querySelectorAll("ellipse.anIn").length,all]);
  rows[1].nextElementSibling.querySelectorAll(".anChip")[1].click();const one=[...svg.querySelectorAll("ellipse.anIn")];
  ok("one chip: only that bar (3 RH + 5 LH notes)",one.length===8&&svg.querySelectorAll("g.anHi rect").length===1,one.length);
  ok("…shown under the sheet",/time 2 of Figure/.test(a.querySelector(".anSel").textContent),a.querySelector(".anSel").textContent);
  rows[1].nextElementSibling.querySelectorAll(".anChip")[1].click();ok("same chip again clears",!svg.classList.contains("anDim"));
  const box=[...svg.querySelectorAll(".anBox")].find(g=>g.querySelector("text").textContent==="F");box.dispatchEvent(new MouseEvent("click",{bubbles:true}));
  ok("chord box: its notes lit",svg.classList.contains("anDim")&&svg.querySelectorAll("ellipse.anIn").length>=8,svg.querySelectorAll("ellipse.anIn").length);
  const fb=[...svg.querySelectorAll(".anBox")].find(g=>/Figure 2/.test(g.textContent));fb.dispatchEvent(new MouseEvent("click",{bubbles:true}));
  ok("pattern box selects its figure in the list",a.querySelector('.anRow[data-sel="f1"]').getAttribute("aria-pressed")==="true");
  rows[0].click();ok("Show every note clears",!svg.classList.contains("anDim"));
  /* chord swap on one place: IV (F) → iv (Fm), each note to the nearest key with the same job */
  rows[1].nextElementSibling.querySelectorAll(".anChip")[1].click();
  ok("one place: a chord swap row and Listen",a.querySelectorAll(".anSw").length===10&&a.querySelector(".anListen"),a.querySelector(".anSel").textContent);
  [...a.querySelectorAll(".anSw")].find(b=>/^iv/.test(b.textContent)).click();
  const sv2=a.querySelector(".anSheet svg"),lit=[...sv2.querySelectorAll("ellipse.anIn")].map(e=>+e.dataset.n).sort((x,y)=>x-y);
  ok("F → Fm: A becomes A♭, everything else stays",lit.join(" ")==="41 48 53 53 56 60 65 68",lit);
  ok("still selected after the swap",sv2.classList.contains("anDim")&&/F → Fm/.test(a.querySelector(".anSel").textContent));
  ok("other bars untouched",[...sv2.querySelectorAll("ellipse[data-n]")].filter(e=>+e.dataset.n===69).length===1,[...sv2.querySelectorAll("ellipse[data-n]")].filter(e=>+e.dataset.n===69).length);
  a.querySelector(".anUndo").click();const lit2=[...a.querySelectorAll(".anSheet svg ellipse.anIn")].map(e=>+e.dataset.n).sort((x,y)=>x-y);
  ok("Undo all puts it back",lit2.join(" ")==="41 48 53 53 57 60 65 69",lit2);
  /* put a Known figure there: left hand, Alberti, over F at the left hand's register */
  ok("put row: hands, search, figures from this piece and Known figures",a.querySelector(".anPS")&&a.querySelector('.anPS optgroup[label="In this piece"]')&&[...a.querySelectorAll(".anPS optgroup")].some(g=>/^Known figures/.test(g.label)));
  a.querySelector('.anPH[data-h="L"]').click();const PQ=a.querySelector(".anPQ");PQ.value="alberti bass";PQ.dispatchEvent(new Event("input"));
  const opt=[...a.querySelectorAll(".anPS option")].find(o=>o.value&&!o.hidden&&/Alberti Bass/.test(o.textContent));ok("search finds Alberti",!!opt);
  if(opt){const S=a.querySelector(".anPS");S.value=opt.value;S.dispatchEvent(new Event("change"));
    const lit3=[...a.querySelectorAll(".anSheet svg ellipse.anIn")].map(e=>+e.dataset.n).sort((x,y)=>x-y);ok("Alberti over F replaces the left hand: F C A C",lit3.join(" ")==="41 45 48 48 60 65 69",lit3);
    ok("listed as a change",/left hand at IV → .*Alberti/.test(a.querySelector(".anSel").textContent))}
  const S2=a.querySelector(".anPS"),o2=[...S2.options].find(o=>o.value==="rest");a.querySelector('.anPH[data-h="R"]').click();S2.value="rest";S2.dispatchEvent(new Event("change"));
  ok("rest empties the right hand there",![...a.querySelectorAll(".anSheet svg ellipse.anIn")].some(e=>+e.dataset.n>=60));
  a.querySelector(".anUndo").click();
  /* chord figures (recognition order step 3, 2026-12-18): per chord, each hand's notes are a figure, even once */
  {const rows=[...a.querySelectorAll('.anRow')].filter(r=>/^P\d/.test(r.dataset.sel)),lhr=rows.find(r=>/left hand/.test(r.textContent));
    ok("Per chord list with a left-hand chord figure (6×; the two C bars in a row are one chord)",lhr&&/played 6×/.test(lhr.textContent)&&/Octave/.test(lhr.textContent),rows.map(r=>r.textContent));
    ok("right-hand chord figures listed too",rows.some(r=>/right hand/.test(r.textContent)));
    ok("lanes per chord under the sheet",/LH per chord/.test(a.querySelector(".anSheet svg").textContent));
    if(lhr){lhr.click();const sv=a.querySelector(".anSheet svg");ok("click lights the left hand's notes",sv.classList.contains("anDim")&&sv.querySelectorAll("ellipse.anIn").length>=30,sv.querySelectorAll("ellipse.anIn").length);a.querySelector('.anRow[data-sel="all"]').click()}}
  /* frames (Carter 2026-12-18): a whole repeating figure of 1+ bars; each beat is a slot; any part can be swapped in and
     each beat can take another rhythm, every time round, on this page only */
  const fr=[...a.querySelectorAll(".anRow")].find(r=>/^F\d/.test(r.dataset.sel)&&/left hand/.test(r.textContent));
  ok("a left-hand frame: octave → arpeggio",fr&&/bar figure: Octave → Arpeggio/.test(fr.textContent),fr&&fr.textContent);
  if(fr){fr.click();const card=a.querySelector(".anFrame");ok("frame card with slots per beat",card&&/bar 1, beat \d/.test(card.textContent)&&/from the 5th/.test(card.textContent),card&&card.textContent.slice(0,300));
    ok("one time round on a small staff",card&&card.querySelector(".anFrMini svg"));
    const lh=()=>[...a.querySelectorAll(".anSheet svg ellipse[data-n]")].map(e=>+e.dataset.n).filter(n=>n<60).length,before=lh();
    /* how many times a slot's row lists a part: "Arpeggio … ×n" */
    const rowOf=re=>[...a.querySelectorAll(".anFrame .anFrT tr")].find(r=>re.test(r.children[1].textContent)),times=(r,re)=>r.children[1].innerHTML.split("<br>").filter(x=>re.test(x)).reduce((s,x)=>s+ +(/×(\d+)/.exec(x)||[0,0])[1],0);
    /* this test piece reads at half the tempo, so each beat holds a whole octave + arpeggio (5 keys) */
    const RE=/^Octave on the root \+ Arpeggio/;let r=rowOf(RE),n=r?times(r,RE):0;
    if(r){let K=r.querySelector(".anFK");K.value="p:alberti";K.dispatchEvent(new Event("change"));
      ok("that slot → Alberti: the sheet changes",n>0&&lh()!==before,[before,lh(),n]);
      ok("listed as a change",/Frame \d+ → bar \d, beat \d → Alberti/.test(a.querySelector(".anSel").textContent),a.querySelector(".anSel").textContent.slice(0,400));
      a.querySelector(".anFReset").click();ok("back to as played",lh()===before,[lh(),before]);
      r=rowOf(RE);const R=r.querySelector(".anFRb");R.value="ee";R.dispatchEvent(new Event("change"));
      ok("that beat as 2 8ths: listed and drawn",/in 2 8ths/.test(a.querySelector(".anSel").textContent)&&a.querySelectorAll(".anSheet svg ellipse[data-n]").length>0,a.querySelector(".anSel").textContent.slice(0,300));a.querySelector(".anFReset").click()}
    else ok("a slot holding octave + arpeggio",false,[...a.querySelectorAll(".anFrame .anFrT tr")].map(r=>r.textContent.slice(0,80)))}
  return fails});
console.log(JSON.stringify({fails:r,errs}));await b.close();process.exit(r.length||errs.length?1:0)})();
