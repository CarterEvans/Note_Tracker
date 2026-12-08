/* Checks known-figures.js and the rename of "Carter created patterns" to "Known figures" (Carter, 2026-12-08).
   Run with: node tests/known-figures.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
/* a browser that saved patterns under the old name */
await p.addInitScript(()=>{if(!localStorage.getItem("kfSeeded")){localStorage.setItem("kfSeeded","1");localStorage.setItem("myPatterns",JSON.stringify({notes:[{id:"mine:old1",path:["Carter created patterns","Grooves","My riff"],code:"1 3 5",hand:"right",made:1,edited:1}],rhythms:[{id:"mine:oldr",path:["Carter created rhythms","My beat"],code:"q e e",level:2,made:1,edited:1}],deleted:{}}))}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const PL=patternLib,K=knownFigures;
  /* the rename keeps everything saved */
  want("old patterns read under Known figures",PL.note("mine:old1").path,["Known figures","Grooves","My riff"]);
  want("old rhythms under Known rhythms",PL.rhythm("mine:oldr").path,["Known rhythms","My beat"]);
  ok("nothing rewritten just by loading",/Carter created patterns/.test(localStorage.getItem("myPatterns")));
  PL.mine.edit("mine:old1",{desc:"x"});ok("saved with the new name on the next save",!/Carter created patterns/.test(JSON.parse(localStorage.getItem("myPatterns")).notes[0].path[0]),localStorage.getItem("myPatterns"));
  want("id kept",PL.note("mine:old1").id,"mine:old1");
  ok("menu says Known figures",/Known figures/.test(document.querySelector('[data-m="mypat"]').textContent));
  ok("page title",/Known figures/.test(document.querySelector("#mypatpage h2").textContent));
  /* a synced copy that still has the old name is merged under the new one */
  PL.mine.replace({notes:[{id:"mine:sync1",path:["Carter created patterns","Synced"],code:"5 3 1",hand:"left",made:2,edited:2}],rhythms:[],deleted:{}},"sync");want("synced old name",PL.note("mine:sync1").path[0],"Known figures");
  /* library code → figure code */
  const alb=PL.NOTES.find(x=>x.id==="1 5 3 5");want("Alberti in the figure code",K.figOf(alb),{chrom:"0 7 4 7",start:"1",slots:"0 2 1 2",rootOff:0,notes:4,span:7});
  want("a broken chord from the 3rd",K.figOf({id:"t",code:"3 5 8",hand:"right"}).slots,"0 1 2");want("…starts on the 3",K.figOf({id:"t2",code:"3 5 8",hand:"right"}).start,"3");
  want("rhythm units",K.unitsOf("q e e"),"q@1 e@1 e@&");want("rests and dots",K.unitsOf("q. e rh"),"q.@1 e@& rh@1");
  /* discovered in your playing: Alberti played on Home is matched to the library's Alberti; something new can be named */
  {const T=matrixTag;T.reset();localStorage.removeItem("mxPassages");const B=6e7;let t=0;
    for(let bar=0;bar<4;bar++){const c=bar%2?[47,55,50,55]:[48,55,52,55];const ns=[];for(let k=0;k<8;k++)ns.push({t:B+t+k*250,midi:c[k%4],left:1,dur:240,v:60});T.hear(ns,{src:"free",bpm:120});t+=2000}
    T.end();const D=K.discovered();const a=D.find(d=>d.hand==="L");ok("found in your playing",!!a,D);ok("matched to the library's Alberti",a&&a.known&&a.known.id==="1 5 3 5",a&&a.known);
    ok("sight reading leans toward it",K.weight("1 5 3 5")>1,K.weight("1 5 3 5"));want("an unplayed figure keeps its weight",K.weight("1 3 5"),1);
    const code=K.codeOf({chrom:"0 2 4",rootOff:0});want("figure code back to a pattern",code,"1 2 3");
    const sv=K.nameIt({hand:"R",cell:{chrom:"0 2 4",rootOff:4,slots:null,rhythm:"e@1/1 e@&/1 q@1/1"}},"My run");ok("named → saved as a known figure",sv&&sv.path[0]==="Known figures"&&sv.exact&&sv.code==="3 #4 b6",sv);T.reset()}
  /* the page lists them */
  {const d=document.getElementById("kf-lib");d.open=true;d.dispatchEvent(new Event("toggle"));ok("library figures listed",/0 7 4 7/.test(d.textContent));
    const r2=document.getElementById("kf-rhy");r2.open=true;r2.dispatchEvent(new Event("toggle"));ok("known rhythms listed",/@1/.test(r2.textContent));
    const ds=document.getElementById("kf-disc");ds.open=true;ds.dispatchEvent(new Event("toggle"));ok("discovered listed",ds.textContent.length>20,ds.textContent)}
  return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
