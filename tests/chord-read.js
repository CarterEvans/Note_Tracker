/* Checks chord-read.js: choosing chords with points over the whole piece (Carter's decided chord rules, spec doc
   "Free play: what gets measured and recorded", 2026-12-07/08), with Carter's test cases. Run with: node tests/chord-read.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const C=chordRead,Q=500,N=(t,midi,dur,left=0)=>({t,midi,dur,v:64,left}),tm=beats=>({beats:Array.from({length:beats+1},(_,i)=>i*Q),meter:4,pickup:0,sig:"4/4"});
  const A=(ns,beats,key=0)=>C.analyse(ns,[],{time:tm(beats),keyPc:key}),names=h=>h.chords.map(c=>c.name),blk=(t,ms,d=1900,left=0)=>ms.map(m=>N(t,m,d,left));
  ok("tonal.js dictionary loaded",!!window.TonalChord&&TonalChord.detect(["C","E","G"])[0]==="CM");
  /* Carter's test case 1: C held in the left hand under IV V I in the right hand: a pedal */
  {const h=A([N(0,36,6000,1),...blk(0,[65,69,72]),...blk(2000,[67,71,74]),...blk(4000,[64,67,72])],12);
    want("C pedal: F/C, G/C, C",names(h),["F/C","G/C","C"]);want("pedal logged as degrees (over F: C = 5th)",h.chords[0].pedal.degrees,["C = 5th"]);ok("…and says why",/held pedal/.test(h.chords[1].why),h.chords[1].why);
    want("progression IV → V → I",h.progression,"IV → V → I")}
  {const h=A([N(0,36,6000,1),N(0,43,6000,1),...blk(0,[65,69,72]),...blk(2000,[67,71,74]),...blk(4000,[64,67,72])],12);
    want("C–G drone",names(h),["F/C","G/C","C"]);want("drone degrees over F (G = 9th)",h.chords[0].pedal.degrees,["C = 5th","G = 9th"])}
  /* 2: a Cmaj9 arpeggio in the left hand under a held Cmaj7 stays Cmaj9; the 9th is only in the arpeggio; the bass is the figure's lowest note */
  {const ns=blk(0,[60,64,67,71],4000);for(let k=0;k<2;k++)[36,40,43,47,50].forEach((m,j)=>ns.push(N(k*2000+j*400,m,380,1)));const h=A(ns,8);
    want("Cmaj9 arpeggio",names(h),["Cmaj9"]);want("9th only in the left-hand arpeggio",h.chords[0].poolOnly,["9th"]);want("root position (bass = lowest note of the figure)",h.chords[0].inv,0)}
  /* 3: D under a held Cmaj7 for a beat: Cmaj7/D, a slash chord over a non-chord bass */
  {const h=A([...blk(0,[60,64,67,71],2000),N(0,48,1000,1),N(1000,50,500,1)],4);
    want("D under Cmaj7",names(h),["Cmaj7","Cmaj7/D","Cmaj7"]);ok("over a non-chord bass",/non-chord bass/.test(h.chords[1].invText),h.chords[1].invText)}
  /* 4: F A C D in Dm7 → G7 → C with the left hand silent is Dm7, 1st inversion */
  {const h=A([...blk(0,[65,69,72,74]),...blk(2000,[67,71,74,77]),...blk(4000,[64,67,72])],12);
    want("ii V I without the left hand",names(h),["Dm7","G7","C"]);want("Dm7 1st inversion",h.chords[0].invText,"1st inversion");want("roles",h.chords.map(c=>c.role),["ii7","V7","I"])}
  /* …with F in the left hand the bass is the root: F6 */
  {const h=A([N(0,41,1900,1),...blk(0,[65,69,72,74]),N(2000,43,1900,1),...blk(2000,[71,74,77]),N(4000,36,1900,1),...blk(4000,[64,67,72])],12);want("F in the bass: F6",names(h)[0],"F6")}
  /* passing chords, lead sheet vs progression */
  {const ns=[[62,65,69,72,0,1000],[63,66,69,72,1000,500],[64,67,71,74,1500,1500],[61,64,67,69,3000,2000],[62,65,69,72,5000,2000],[59,62,65,67,7000,2000],[60,64,67,71,9000,2000]].flatMap(([a,b2,c,d,t,du])=>blk(t,[a,b2,c,d],du-50));const h=A(ns,22);
    want("lead sheet has every chord",h.leadSheet,"Dm7 – E♭°7 – Em7 – A7 – Dm7 – G7 – Cmaj7");want("E♭°7 is passing",h.chords[1].kind,"passing");ok("progression files it as colour",/ii7 with E♭°7 passing → iii7/.test(h.progression),h.progression)}
  /* movement within a chord; sus named by its neighbours' root */
  {const h=A([[60,64,67,0],[60,65,67,1000],[60,64,67,2000]].flatMap(([a,b2,c,t])=>blk(t,[a,b2,c],950)),6);
    want("C → Csus4 → C",names(h),["C","Csus4","C"]);want("movement within C",h.chords[1].role,"movement to Csus4 within C");want("progression keeps one I",h.progression,"I (with Csus4 movement)")}
  /* substitution */
  {const h=A([...blk(0,[62,65,69,72]),...blk(2000,[61,65,68,71]),...blk(4000,[60,64,67,71])],12);
    want("tritone sub keeps its name",names(h)[1],"D♭7");want("…role is the V it replaces",h.chords[1].role,"V, played as a tritone sub");want("progression",h.progression,"ii7 → V (D♭7 tritone sub) → Imaj7")}
  /* missing 5th and the full-triad guard; bass vs full triad shows both */
  {want("C E B = Cmaj7 (no 5th)",names(A(blk(0,[60,64,71],2000),4)),["Cmaj7 (no 5th)"]);
    want("A C E B = Am(add9)",names(A(blk(0,[57,60,64,71],2000),4)),["Amadd9"]);
    const h=A([N(0,48,2000,1),...blk(0,[60,64,71,69],2000)],4);want("C under C E B A: both readings shown",[h.chords[0].name,h.chords[0].alt],["Amadd9/C","Cmaj7(add 6)"])}
  /* a melody passing over a held chord doesn't change it */
  {const ns=blk(0,[48,52,55],4000,1);[72,74,76,77,79,77,76,74].forEach((m,k)=>ns.push(N(k*250,m,240)));const h=A(ns,8);want("melody over C stays C",names(h),["C"]);ok("passing notes counted",h.chords[0].passingNotes>=3,h.chords[0].passingNotes)}
  /* repeats get the same reading; an extra chord in one of them is colour */
  {const ii=[62,65,69,72],V=[59,62,65,67],I=[60,64,67,71],X=[64,67,71,74];let t=0;const ns=[];for(const seq of[[ii,V,I],[ii,V,I],[ii,X,V,I]])for(const c of seq){ns.push(...blk(t,c));t+=2000}const h=A(ns,t/Q);
    want("every ii is Dm7",h.chords.filter((c,i)=>[0,3,6].includes(i)).map(c=>c.name),["Dm7","Dm7","Dm7"]);ok("the extra chord is colour on ii → V",h.chords[7].kind==="passing"&&h.chords[7].byRepeat,h.chords[7].role)}
  /* codes: chord code, fingerprint, interval table, voicing ladder (Carter's examples) */
  {const h=A(blk(0,[55,59,62,65],2000),4);want("V7 code",h.chords[0].code,"5: 0 4 7 10");want("dom7 fingerprint (one 2, two 3s, one 4, one 5, one 6)",h.chords[0].fingerprint,[0,1,2,1,1,1]);
    want("M10 is 16 semitones",C.tableOf([48,64])[0],{lo:"C3",hi:"E4",ic:4,semis:16,name:"M10"});
    const ty=C.TYPES.find(t=>t.sym==="");want("A major ladder codes",[[33,37,40],[33,37,40,45],[33,37,40,49],[33,40,49,52]].map(ms=>C.voicingOf(ms,9,ty,0,0).code),["3 · core","3 · core +1(1)","3 · core +2(3)","3 · core(2 2) +1(5)"]);
    want("emphasis",C.voicingOf([33,37,40,45],9,ty,0,0).emphasis,{doubled:["1"],top:"1",bottom:"1",span:12})}
  /* voicing movement: C E G → C F A: C stays, E +1, G +2 */
  {const h=A([...blk(0,[60,64,67]),...blk(2000,[60,65,69]),...blk(4000,[59,62,67]),...blk(6000,[60,64,67])],16);const m=h.chords[1].voicings.R[0].from;want("C stays, E +1, G +2",m.notes.map(n=>n.semis),[0,1,2])}
  /* every number lives in one place */
  ok("points settings",C.POINTS.inChord===2&&C.POINTS.knownProg===3&&C.POINTS.passingMax===.5);
  /* Home: the piece is read with points only after it ends, kept with the piece, and shown */
  {const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");const B=4e7,ch=(t,ms,lh)=>[...ms.map(m=>({t:B+t,midi:m,left:0,dur:null,v:60})),{t:B+t+5,midi:lh,left:1,dur:null,v:70}];
    T.hear(ch(0,[62,65,69],50),{src:"free",bpm:100});T.hear(ch(1200,[59,62,65,67],43),{src:"free",bpm:100});T.hear(ch(2400,[60,64,67],48),{src:"free",bpm:100});
    ok("nothing while playing",!(document.querySelector("#mxRead .h")?.textContent||""));
    const y=T.end();ok("Harmony line after the piece",/Harmony \(whole piece/.test(document.querySelector("#mxRead .h")?.textContent||""),document.querySelector("#mxRead .h")?.textContent);
    const ps=T.passages()[0];ok("kept with the piece",ps.harmony&&ps.harmony.chords.length===3&&ps.harmony.chords[0].code,ps.harmony);
    want("older chord records still saved as before",JSON.parse(localStorage.getItem("mxPlayed")).filter(x=>x.k==="chord").length>=3,true);T.reset()}
  /* random playing never throws, and stays quick */
  {let worst=0;for(let k=0;k<60;k++){const ns=[];let t=0;for(let i=0;i<60;i++){t+=[90,150,300,600,900,2500][Math.random()*6|0];const c=1+(Math.random()*3|0);for(let j=0;j<c;j++)ns.push(N(t+j*12,36+(Math.random()*50|0),Math.random()<.1?null:50+Math.random()*900,Math.random()<.4?1:0))}
    try{const a=performance.now(),h=C.analyse(ns,[],{bpm:90,keyPc:Math.random()*12|0});worst=Math.max(worst,performance.now()-a);if(h&&h.chords.some(c=>!c.name))fails.push("unnamed chord")}catch(e){fails.push("random: "+e.message+" "+e.stack);break}}
    ok("quick (under 1 s for 60 presses)",worst<1000,worst)}
  return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
