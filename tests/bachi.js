/* Checks the BACHI chord model in the page (Carter, 2026-12-09, trial): the model loads with onnxruntime-web, reads a
   piece's chords, and the Analysis page shows them as their own lane. onnxruntime-web is served from a local copy
   (npm i onnxruntime-web@1.31.1 in ORT_DIR, default /tmp/ortjs). Run with: node tests/bachi.js */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const ROOT=path.join(__dirname,'..');
const DIST=path.join(process.env.ORT_DIR||"/tmp/ortjs","node_modules/onnxruntime-web/dist");
if(!fs.existsSync(DIST)){console.log(JSON.stringify({skipped:"no onnxruntime-web at "+DIST}));process.exit(0)}
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',async rt=>{const u=new URL(rt.request().url());const m=u.pathname.match(/onnxruntime-web@[^/]+\/dist\/(.+)$/);
  if(m&&fs.existsSync(path.join(DIST,m[1])))return rt.fulfill({path:path.join(DIST,m[1]),headers:{"access-control-allow-origin":"*"}});return rt.fulfill({status:404,body:''})});
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const fails=[],ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  ok("bachi loaded",!!window.bachi);
  /* C (2 bars) then F then G7 then C, block chords in the right hand over a left-hand root, quarter = 500 ms */
  const beats=Array.from({length:40},(_,i)=>i*500),ns=[];
  [[48,[60,64,67]],[48,[60,64,67]],[41,[60,65,69]],[43,[59,65,67]],[36,[60,64,67]]].forEach(([b,c],k)=>{for(let q=0;q<4;q++){const t=k*2000+q*500;ns.push({t,midi:b,dur:480,left:1});c.forEach(m=>ns.push({t,midi:m,dur:480,left:0}))}});
  const t0=performance.now(),h=await bachi.analyse(ns,{beats,bpm:120,sig:"4/4"}),names=h.chords.map(c=>c.name);
  ok("reads C F G7 C",JSON.stringify(names.filter((x,i)=>x!==names[i-1]))===JSON.stringify(["C","F","G7","C"]),names);
  ok("chords line up with the bars",h.chords[0].t===0&&Math.abs(h.chords[1].t-4000)<=250,h.chords.map(c=>[c.name,c.t,c.e]));
  /* the Analysis page: a BACHI lane after the model has read the piece */
  const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");const B=5e7;T.hear(ns.map(n=>({...n,t:B+n.t,v:70})),{src:"free",bpm:120});T.end();
  document.getElementById("anaTab").click();const a=document.getElementById("fpAna");
  for(let i=0;i<300&&!(a.querySelector(".anSheet svg")&&[...a.querySelectorAll(".anSheet svg text")].some(x=>x.textContent==="Your rule"));i++)await new Promise(r=>setTimeout(r,100));
  const labels=[...a.querySelectorAll(".anSheet svg text")].map(x=>x.textContent);ok("BACHI lane",labels.includes("BACHI")&&labels.includes("G7"),labels.slice(-20));
  ok("your rule lane named by BACHI",labels.includes("Your rule"),labels.filter(x=>/rule|BACHI/.test(x)));
  const st=JSON.parse(localStorage.getItem("mxPassages")||"[]").pop();ok("kept with the piece",st&&st.bachi&&st.bachi.chords.length>=3,st&&{bachi:st.bachi,keys:Object.keys(st)});
  return{fails,ms:Math.round(performance.now()-t0),names}});
console.log(JSON.stringify({...r,errs},null,1));await b.close();if(r.fails.length||errs.length)process.exitCode=1})();
