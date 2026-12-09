/* Swap a figure's arpeggio to another inversion on the Analysis page (Carter, 2026-12-09). Run with: node tests/figure-swap.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')errs.push(m.text())});
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const Q=420,notes=[];let t=0;
 const prog=[[35,[0,3,7]],[31,[0,4,7]],[33,[0,4,7]],[38,[0,4,7]]];
 for(let rep=0;rep<2;rep++)for(const[b,tri]of prog){notes.push([t,b,Q*.9|0,70,1,0],[t+5,b+12,Q*.9|0,70,1,0]);const r=b+24,c=[r+tri[0],r+tri[1],r+tri[2]],up=[c[2]-12,c[0],c[1]];up.forEach((m,k)=>notes.push([t+Q*(k+1),m,Q*.9|0,60,1,0]));
   [r+12+tri[0],r+12+tri[1],r+12+tri[2]].forEach(m=>notes.push([t+3,m,Q*3.8|0,70,0,0]));t+=4*Q}
 notes.sort((a,b)=>a[0]-b[0]);localStorage.setItem("mxPassages",JSON.stringify([{id:"psx1",d:Date.now(),s:"free",bpm:143,auto:true,beats:4,metro:false,grid:null,fifths:2,t0:0,notes,ped:[],chords:"",plays:[]}]));
 matrixTag.analysis.open("psx1");await new Promise(r=>setTimeout(r,800));
 const sw=[...document.querySelectorAll(".anSwap")].map(x=>x.innerText);return {sw,vers:[...document.querySelectorAll(".anFigC")].map(x=>x.innerText).filter(t=>/version/.test(t))}});
console.log(JSON.stringify(r));
const bad=[];if(!r.sw.length||!/5th \(as played\)/.test(r.sw[0]))bad.push("no swap buttons: "+JSON.stringify(r.sw));if(!r.vers.some(v=>/arpeggio from the 5th \(2nd inversion\)/.test(v)))bad.push("version line: "+JSON.stringify(r.vers));
const svgOf=()=>p.evaluate(()=>document.querySelector('.anSwap').closest('.anFig').querySelector('.anMini svg').innerHTML);const s0=await svgOf();
await p.click('.anSwap button[data-to="3"]');await p.waitForTimeout(200);const s3=await svgOf();await p.click('.anSwap button[data-to="5"]');await p.waitForTimeout(200);const s5=await svgOf();
if(s3===s0)bad.push("swap to the 3rd didn't redraw");if(s5!==s0)bad.push("back to as played didn't restore");
const pe=errs.filter(e=>!/Failed to load resource/.test(e));if(pe.length)bad.push("errors: "+pe.join("; "));console.log(JSON.stringify({bad}));await b.close();process.exit(bad.length?1:0)})();
