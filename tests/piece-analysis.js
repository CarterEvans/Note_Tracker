/* Checks the Piece analysis page (Carter, 2026-12-08): the last piece full page, its sheet, and lanes under the sheet with
   the chords and each hand's patterns of play, lined up with the music. Run with: node tests/piece-analysis.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const fails=[],ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");
  /* empty: a hint, no error */
  document.getElementById("anaTab").click();const a=document.getElementById("fpAna");ok("opens full page",a&&!a.hidden&&getComputedStyle(a).position==="fixed");ok("hint when nothing played",/Play something/.test(a.textContent));
  a.querySelector(".anClose").click();ok("closes",a.hidden);
  /* 4 bars: LH Alberti on C and G, RH a held melody note per beat */
  const B=5e7;let t=0;for(let bar=0;bar<4;bar++){const c=bar%2?[47,55,50,55]:[48,55,52,55],ns=[];for(let k=0;k<8;k++)ns.push({t:B+t+k*250,midi:c[k%4],left:1,dur:240,v:60});
    for(let k=0;k<4;k++)ns.push({t:B+t+k*500,midi:bar%2?[74,71,67,71][k]:[72,76,79,76][k],left:0,dur:480,v:70});ns.sort((x,y)=>x.t-y.t);T.hear(ns,{src:"free",bpm:120});t+=2000}
  T.end();
  document.getElementById("anaTab").click();const svg=a.querySelector(".anSheet svg");ok("sheet drawn",svg&&svg.querySelectorAll("ellipse").length>10);
  const boxes=[...a.querySelectorAll(".anBox")];ok("boxes under the sheet",boxes.length>=3,boxes.length);
  const labels=[...svg.querySelectorAll("text")].map(x=>x.textContent);ok("lane labels",["Chords","Right hand","Left hand"].every(l=>labels.includes(l)),labels.slice(-12));
  ok("texture lane with a Couturier label per bar",labels.includes("Texture")&&labels.some(l=>/^(\d\[)?[MHS]+\d/.test(l)),labels.slice(-12));
  ok("chord names",labels.includes("C")&&labels.includes("G/B"),labels);ok("Alberti in a lane (under its family)",labels.some(l=>/Figure \d · Broken chord › Alberti/.test(l)),labels);
  const cards=[...a.querySelectorAll(".anFig")];ok("figure cards show their texture",cards.some(c=>/texture: [MHS]/.test(c.textContent)),cards.map(c=>c.textContent.slice(0,200)));ok("figure cards with one cycle of notation",cards.length>=1&&cards.every(c=>c.querySelector(".anMini svg ellipse")),cards.map(c=>c.textContent.slice(0,80)));
  ok("figure card shows ×N and layers",cards.some(c=>/×\d/.test(c.textContent)&&/over I/.test(c.textContent)),cards.map(c=>c.textContent.slice(0,200)));
  /* lined up: the first chord box starts near the first note, the G box sits right of the C box */
  const rects=boxes.map(g=>{const r=g.querySelector("rect");return{x:+r.getAttribute("x"),w:+r.getAttribute("width"),y:+r.getAttribute("y"),t:g.querySelector("text").textContent}});
  const notesX=[...svg.querySelectorAll("ellipse")].map(e=>+e.getAttribute("cx")),c0=rects.find(x=>x.t==="C"),g0=rects.find(x=>x.t==="G/B");
  ok("first chord starts at the first note",c0&&Math.abs(c0.x-Math.min(...notesX))<14,{c0,first:Math.min(...notesX)});ok("G after C",g0&&c0&&g0.x>c0.x+c0.w-4,{c0,g0});
  const staffBottom=Math.max(...[...svg.querySelectorAll("ellipse")].map(e=>+e.getAttribute("cy")));ok("lanes below the staff",rects.every(x=>x.y>staffBottom),{staffBottom,ys:rects.map(x=>x.y)});
  const vb=svg.getAttribute("viewBox").split(" ").map(Number);ok("viewBox holds the lanes",Math.max(...rects.map(x=>x.y))<vb[1]+vb[3],vb);
  boxes[0].dispatchEvent(new MouseEvent("click",{bubbles:true}));ok("tap shows the full reading",/code/.test(a.querySelector(".anInfo").textContent),a.querySelector(".anInfo").textContent);
  ok("summary",/Lead sheet/.test(a.querySelector(".anSum").textContent)&&/Patterns of play/.test(a.querySelector(".anSum").textContent),a.querySelector(".anSum").textContent);
  /* the figure tree (Carter, 2026-12-09): chord › voicing › delivery › rhythm, or delivery first */
  {const tr=a.querySelector(".anTree");ok("figure tree shown",!!tr);const txt=tr?tr.textContent:"";ok("tree: chords › major triad › Alberti",/Chords/.test(txt)&&/major triad/.test(txt)&&/Alberti/.test(txt),txt.slice(0,300));
   ok("tree: progression branch for a figure over 2 chords",/Chord progressions/.test(txt),txt.slice(0,300));
   const b=tr&&tr.querySelector('[data-v=delivery]');if(b){b.click();const t2=(a.querySelector(".anTree")||{}).textContent||"";ok("delivery-first view",/By delivery/.test(t2),t2.slice(0,200));a.querySelector('.anTree [data-v=chord]').click()}}
  /* kept piece after a reload: the stored data alone is enough */
  const id=T.passages()[0].id;T.analysis.close();T.analysis.open(id);ok("opens a kept piece",a.querySelectorAll(".anBox").length===boxes.length);
  document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));ok("Escape closes",a.hidden);
  return{fails}});
await p.evaluate(()=>{matrixTag.analysis.open()});await p.screenshot({path:'/tmp/piece-analysis.png',fullPage:false});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
