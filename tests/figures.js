/* Checks figures.js (second build, Carter's build plan 2026-12-08). Run with: node tests/figures.js */
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const carter=fs.readFileSync(path.join(__dirname,'carter-1130.json'),'utf8');
const r=await p.evaluate(carter=>{const fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  ok("background tables loaded",window.figureBackground&&figureBackground.pieces>100,window.figureBackground&&figureBackground.name);
  const N=(t,midi,dur,left=0)=>({t,midi,dur,v:64,left}),tm=(b,q=500,m=4)=>({beats:Array.from({length:b+1},(_,i)=>i*q),meter:m,pickup:0,sig:m+"/4",bpm:60000/q});
  const go=(ns,time,keyPc=0)=>{const harmony=chordRead.analyse(ns,[],{time,keyPc});return{f:figures.analyse(ns,{time,harmony}),harmony}};
  /* 1. Carter's 11:30 piece (Cmaj7 Fmaj7 G7 Cmaj7, two block chords each, LH root octaves): the RH is one figure over the whole piece */
  {const ns=JSON.parse(carter).map(([t,midi,dur,v,left])=>({t:t+1e6,midi,dur,v,left})),B=[];for(let k=0;k<=18;k++)B.push(1e6+k*566);
    const{f,harmony}=go(ns,{beats:B,meter:4,pickup:0,sig:"4/4",bpm:106});const R=f.figures.filter(x=>x.hand==="R");
    want("11:30 harmony",harmony.chords.map(c=>c.name),["Cmaj7","Fmaj7","G7","Cmaj7"]);
    want("11:30 one RH figure",R.length,1);ok("11:30 RH covers the piece (the last, shorter chord may end it)",R[0]&&R[0].runs[0][0]===0&&R[0].runs[R[0].runs.length-1][1]>=6,R[0]&&R[0].runs);
    ok("11:30 RH is block chords over I IV V I",R[0]&&/^block/.test(R[0].form)&&R[0].layers.prog==="Imaj7 IVmaj7 V7 Imaj7",R[0]&&[R[0].form,R[0].layers]);
    ok("11:30 the rolled chord (27 ms) is one event at 50 ms",R[0]&&R[0].odd.length===0,R[0]&&R[0].odd);
    const L=f.figures.filter(x=>x.hand==="L");ok("11:30 LH octaves",L.length>=1&&/^block 2/.test(L[0].form),L.map(x=>x.form))}
  /* 2. Alberti carries on across a chord change (C, then G over B): one figure, chord slots */
  {const ns=[];[[48,55,52,55],[47,55,50,55],[48,55,52,55],[47,55,50,55]].forEach((c,b2)=>c.forEach((m,k)=>{ns.push(N(b2*2000+k*250,m,240,1));ns.push(N(b2*2000+1000+k*250,m,240,1))}));[72,76,74,71,79,76,74,79].forEach((m,k)=>ns.push(N(k*1000,m,950)));
    const{f}=go(ns,tm(16));const L=f.figures.filter(x=>x.hand==="L");want("Alberti: one LH figure",L.length,1);
    ok("Alberti covers all 32 notes",L[0]&&L[0].runs.length===1&&L[0].runs[0][1]-L[0].runs[0][0]===31,L[0]&&L[0].runs);
    ok("Alberti cell 0 2 1 2 from the root, broken",L[0]&&L[0].cell.slots==="0 2 1 2"&&L[0].cell.chrom==="0 7 4 7"&&/broken 0 2 1 2/.test(L[0].form),L[0]&&[L[0].cell,L[0].form]);
    ok("Alberti is the known figure or labelled",L[0]&&(L[0].known||L[0].chance),L[0]);
    ok("Alberti sits under Broken chord",L[0]&&/^Broken chord › Alberti/.test(L[0].family),L[0]&&L[0].family);
    want("umbrella: no known figure",figures.familyOf({name:"Alberti bass",form:"broken 0 2 1 2",cell:{slots:"0 2 1 2"}}).label,"Broken chord › Alberti (0 2 1 2)");
    want("umbrella: stabs",figures.familyOf({name:"repeated chord stabs",form:"block 3",cell:{}}).label,"Block chord › stabs");
    want("umbrella: arpeggio",figures.familyOf({name:"arpeggio up",form:"up 0 1 2",cell:{slots:"0 1 2"}}).label,"Arpeggio › up");
    want("umbrella: plain broken chord",figures.familyOf({form:"broken 0 2 1",cell:{slots:"0 2 1"}}).label,"Broken chord")}
  /* 3. IV V I as block chords, then IV V I as arpeggios: two figures linked by their progression and chord length */
  {const ns=[],ch=[[53,57,60],[55,59,62],[48,52,55]];for(let rep=0;rep<2;rep++)ch.forEach((c,i)=>{const t=(rep*3+i)*2000;c.forEach(m=>ns.push(N(t,m+12,1900)));ns.push(N(t,c[0]-12,1900,1))});
    for(let rep=0;rep<3;rep++)ch.forEach((c,i)=>{const t=12000+(rep*3+i)*2000;c.concat([c[0]+12]).forEach((m,k)=>ns.push(N(t+k*500,m-12,480,1)))});
    const{f}=go(ns,tm(60));const R=f.figures.filter(x=>x.hand==="R"&&/^block/.test(x.form)),L=f.figures.filter(x=>x.hand==="L"&&x.to>14000&&x.cell.sizes.every(z=>z===1));
    ok("block chords (RH) and arpeggios (LH) found",R.length&&L.length,f.figures.map(x=>[x.hand,x.form,x.layers.prog]));
    ok("linked by progression",R.length&&L.length&&f.links.some(l=>l.shared.includes("prog")&&[l.a,l.b].includes(R[0].id)&&[l.a,l.b].includes(L[0].id)),[f.links,f.figures.map(x=>x.layers.prog)])}
  /* 4. a half-step walk inside a longer figure is not a part of its own */
  {const ns=[];for(let k=0;k<4;k++)[60,64,67,66,65,64].forEach((m,i)=>ns.push(N(k*3000+i*500,m+12,480)));for(let k=0;k<6;k++)ns.push(N(k*2000,48,1900,1));
    const{f}=go(ns,tm(24));const R=f.figures.filter(x=>x.hand==="R");ok("walk figure found",R.length>=1,R.map(x=>x.form));ok("no half-step part (only known figures may be parts)",R.every(x=>(x.parts||[]).every(q=>q.known)),R.map(x=>x.parts))}
  /* 5. A minor with G♯: G♯ is in the scale ladder, read as degree 7 */
  {const ns=[];[[57,60,64],[56,59,64],[57,60,64],[56,59,64],[57,60,64]].forEach((c,i)=>c.forEach(m=>ns.push(N(i*1000,m+12,900))));[45,40,45,40,45].forEach((m,i)=>ns.push(N(i*1000,m,900,1)));
    const h=chordRead.analyse(ns,[],{keyPc:0});want("A minor",h.keyName,"A minor");ok("G♯ in the ladder",h.scale.includes(8)&&!h.scale.includes(7),h.scale);
    const ml=[69,71,72,74,76,77,80,81].map((m,i)=>N(6000+i*250,m,240));const f=figures.analyse(ns.concat(ml),{harmony:h,time:tm(20,500)});ok("G♯ is degree 7",f.cells.R.some(c=>c.deg==="7"&&c.ms[0]===80),f.cells.R.map(c=>c.deg))}
  /* 6. nothing repeats: no figure */
  {const ns=[N(0,60,400),N(500,67,400),N(1300,62,700),N(2600,71,300)];const f=figures.analyse(ns,{bpm:120});want("no figure",f.figures.length,0)}
  /* 7. random playing never throws */
  for(let k=0;k<20;k++){const ns=[];let t=0;for(let i=0;i<200;i++){t+=[60,90,150,300,600][Math.random()*5|0];ns.push(N(t,36+(Math.random()*48|0),Math.random()<.1?null:100+Math.random()*600,Math.random()<.4?1:0))}
    try{const h=chordRead.analyse(ns,[],{bpm:100,keyPc:0});figures.analyse(ns,{harmony:h,bpm:100})}catch(e){fails.push("random: "+e.message);break}}
  /* 8. Home: read after the piece, kept with it (v2) */
  {const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");const B=5e7;let t=0;
    for(let bar=0;bar<4;bar++){const c=bar%2?[47,55,50,55]:[48,55,52,55];const ns=[];for(let k=0;k<8;k++)ns.push({t:B+t+k*250,midi:c[k%4],left:1,dur:240,v:60});T.hear(ns,{src:"free",bpm:120});t+=2000}
    T.end();ok("Figures line",/Figures \(whole piece\)/.test(document.querySelector("#mxRead .fg")?.textContent||""),document.querySelector("#mxRead .fg")?.textContent);
    const ps=T.passages()[0];ok("kept with the piece",ps.figures&&ps.figures.v===2&&ps.figures.figs.length>=1&&ps.figures.L.length>=1,ps.figures);T.reset()}
  /* Carter 2026-12-18: the same Em chord in the left hand in many rhythms is ONE figure, its rhythms listed */
  {const ns=[],on=[0,375,500,750,1000,1500,1625,1750,2000,2250,2500,3000,3375,3500,3750];on.forEach((t,i)=>[40,43,47].forEach(m=>ns.push(N(t,m,(on[i+1]||4000)-t-20,1))));
    ns.push(N(0,76,3900,0));const{f}=go(ns.sort((a,b)=>a.t-b.t),tm(16),4);const L=f.hands.L.figures;
    const any=L.find(x=>x.rr==="any");ok("same chord, any rhythm: one figure over every strike",any&&any.runs.reduce((s,r)=>s+r.e-r.s+1,0)===on.length,L.map(x=>x.combo+" "+x.runs.map(r=>r.s+"-"+r.e)));
    ok("its rhythms are listed",any&&any.rhythms&&any.rhythms.length>=2,any&&any.rhythms)}
  return{fails}},carter);
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
