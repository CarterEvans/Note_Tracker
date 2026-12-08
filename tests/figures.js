/* Checks figures.js: patterns of play found hand by hand (Carter's figures spec, 2026-12-08). Run with: node tests/figures.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const N=(t,midi,dur,left=0)=>({t,midi,dur,v:64,left}),tm=b=>({beats:Array.from({length:b+1},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4",bpm:120});
  const go=(ns,beats)=>{const time=tm(beats),harmony=chordRead.analyse(ns,[],{time,keyPc:0});return figures.analyse(ns,{time,harmony,keyPc:0})};
  /* Alberti over C and G: one stretch, chord reading 0 2 1 2, chromatic cell, starts on the root */
  {const ns=[];[[48,55,52,55],[47,55,50,55],[48,55,52,55],[47,55,50,55]].forEach((c,b2)=>c.forEach((m,k)=>{ns.push(N(b2*2000+k*250,m,240,1));ns.push(N(b2*2000+1000+k*250,m,240,1))}));[72,76,74,71,79,76,74,79].forEach((m,k)=>ns.push(N(k*1000,m,950)));
    const f=go(ns,16),x=f.hands.L.stretches[0];want("one LH stretch",f.hands.L.stretches.length,1);want("Alberti",x.name,"Alberti bass");want("chord reading",x.cell.slots,"0 2 1 2");want("chromatic cell",x.cell.chrom,"0 7 4 7");want("starts on the root",x.cell.start,"1");want("rhythm units",x.cell.rhythm.replace(/\/\d/g,""),"e@1 e@& e@1 e@&");want("by chord slots",x.view,"slot");ok("texture",x.texture.layer==="melody"&&x.texture.motion.includes("oscillating"),x.texture)}
  /* a trill: notes under 120 ms are "fast" */
  {const ns=[N(0,48,4000,1),N(0,52,4000,1),N(0,55,4000,1)];for(let k=0;k<16;k++)ns.push(N(k*90,k%2?74:72,80));ns.push(N(1600,72,1000));const x=go(ns,8).hands.R.stretches[0];want("trill",x.name,"trill");want("fast",x.cell.rhythm.replace(/\/\d/g,""),"fast fast")}
  /* chord stabs, then an octave melody: two stretches (a new pattern = a new phrase in Carter's sense) */
  {const ns=[];for(let k=0;k<8;k++)[60,64,67].forEach(m=>ns.push(N(k*250,m,120)));[[72,84],[74,86],[76,88],[72,84],[74,86],[76,88]].forEach((q,k)=>q.forEach(m=>ns.push(N(2000+k*500,m,450))));
    want("stabs then octaves",go(ns,8).hands.R.stretches.map(x=>x.name),["repeated chord stabs","octaves"])}
  /* one straight sweep counts (its steps repeat within it) */
  {const ns=[N(0,48,4000,1)];[60,62,64,65,67,69,71,72,74].forEach((m,k)=>ns.push(N(k*250,m,240)));want("sweep",go(ns,8).hands.R.stretches.map(x=>x.name),["scale run up"])}
  /* nothing repeats: no pattern */
  {const ns=[N(0,60,400),N(500,67,400),N(1300,62,700),N(2600,71,300)];const f=figures.analyse(ns,{bpm:120});want("no pattern",f.hands.R.stretches.length,0)}
  /* random playing never throws */
  for(let k=0;k<30;k++){const ns=[];let t=0;for(let i=0;i<200;i++){t+=[60,90,150,300,600][Math.random()*5|0];ns.push(N(t,36+(Math.random()*48|0),Math.random()<.1?null:100+Math.random()*600,Math.random()<.4?1:0))}
    try{const h=chordRead.analyse(ns,[],{bpm:100,keyPc:0});figures.analyse(ns,{harmony:h,bpm:100,keyPc:0})}catch(e){fails.push("random: "+e.message);break}}
  /* Home: read after the piece, kept with it, shown */
  {const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");const B=5e7;let t=0;
    for(let bar=0;bar<4;bar++){const c=bar%2?[47,55,50,55]:[48,55,52,55];const ns=[];for(let k=0;k<8;k++)ns.push({t:B+t+k*250,midi:c[k%4],left:1,dur:240,v:60});T.hear(ns,{src:"free",bpm:120});t+=2000}
    T.end();ok("Figures line",/Figures \(whole piece\)/.test(document.querySelector("#mxRead .fg")?.textContent||""),document.querySelector("#mxRead .fg")?.textContent);
    const ps=T.passages()[0];ok("kept with the piece",ps.figures&&ps.figures.L.length>=1,ps.figures);T.reset()}
  return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
