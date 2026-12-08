/* Checks figure finding on written music (Music library MusicXML, Carter 2026-12-08): the score is read like playing,
   its figures appear on the Analysis page and in Discovered (marked as written music), and none of it counts as your
   own playing. Run with: node tests/xml-figures.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{const fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  /* a small made-up piece: RH half notes, LH Alberti eighths over C, G7/B, C, G */
  const pitch=(s,o,a)=>`<pitch><step>${s}</step>${a?`<alter>${a}</alter>`:""}<octave>${o}</octave></pitch>`;
  const note=(s,o,d,type,staff,a)=>`<note>${pitch(s,o,a)}<duration>${d}</duration><voice>${staff}</voice><type>${type}</type><staff>${staff}</staff></note>`;
  const LH=[["C3","G3","E3","G3"],["B2","G3","D3","G3"],["C3","G3","E3","G3"],["B2","G3","D3","G3"]],RH=[["E5","G5"],["D5","B4"],["E5","G5"],["D5","B4"]];
  const sp=x=>[x[0],+x.slice(1)];
  let ms="";for(let i=0;i<8;i++){const k=i%4;let m=`<measure number="${i+1}">`+(i?"":`<attributes><divisions>2</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes><direction><sound tempo="100"/></direction>`);
    for(const x of RH[k])m+=note(...sp(x),4,"half",1);m+=`<backup><duration>8</duration></backup>`;for(let r=0;r<2;r++)for(const x of LH[k])m+=note(...sp(x),1,"eighth",2);ms+=m+"</measure>"}
  const xml=`<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${ms}</part></score-partwise>`;
  const before=localStorage.getItem("mxPassages"),playedBefore=localStorage.getItem("mxPlayed");
  const id=matrixTag.scorePiece({id:"t1",name:"Test sonatina",xml});ok("read",id==="xml:t1",id);
  const P=matrixTag.passages().find(x=>x.id===id);ok("kept as written music",P&&P.s==="xml"&&P.name==="Test sonatina",P&&[P.s,P.name]);
  ok("on an exact beat grid at the score tempo",P&&P.bpm===100&&P.notes[2][0]===300,P&&[P.bpm,P.notes.slice(0,3)]);
  const L=(P.figures.figs||[]).filter(x=>x.hand==="L");ok("LH Alberti found",L.some(x=>/^Broken chord › Alberti/.test(x.family)),L.map(x=>[x.family,x.cell,x.form,x.name]).concat([P.harmony.lead]));
  ok("chords read",P.harmony&&P.harmony.chords&&P.harmony.chords.length>=4,P.harmony);
  want("your own pieces untouched",localStorage.getItem("mxPassages"),before);want("your chord stats untouched",localStorage.getItem("mxPlayed"),playedBefore);
  ok("kept in its own store",JSON.parse(localStorage.getItem("mxScores")||"[]").some(x=>x.id===id));
  const D=knownFigures.discovered(),a=D.find(d=>d.hand==="L"&&d.scores.includes("Test sonatina"));ok("in Discovered, marked written music",!!a,D);ok("not a habit, not your piece",a&&!a.habit&&a.pieces===0,a);
  ok("same piece again isn't re-read",matrixTag.scorePiece({id:"t1",name:"Test sonatina",xml})===id&&matrixTag.passages().filter(x=>x.id===id).length===1);
  matrixTag.analysis.open(id);const A=document.getElementById("fpAna");ok("Analysis page opens on it",A&&!A.hidden&&/Test sonatina/.test(A.querySelector(".anPick").selectedOptions[0].textContent),A&&A.querySelector(".anPick")&&A.querySelector(".anPick").selectedOptions[0].textContent);
  ok("figure cards shown",A.querySelectorAll(".anFig").length>=1);matrixTag.analysis.close();
  /* every library piece is read in the background: added pieces get read, removed ones dropped, nothing kept but the figures */
  await library.ready();const piece=await library.add(new File([xml.replace("<part-name>Piano","<part-name>Piano")],"Auto test.musicxml"));
  let steps=[];await new Promise(res=>{matrixTag.scoreScan(library.list(),(d,t)=>{steps.push([d,t]);if(d===t)res()})});
  const SF=JSON.parse(localStorage.getItem("mxScoreFigs")||"{}");ok("read in the background",SF[piece.id]&&SF[piece.id].figures&&SF[piece.id].figures.figs.length>0,SF);
  ok("progress reported",steps.length>=2&&steps[steps.length-1][0]===steps[steps.length-1][1],steps);
  ok("Alberti from the background read in Discovered",knownFigures.discovered().some(d=>d.hand==="L"&&d.scores.includes(piece.name)&&/Alberti/.test(d.label)),knownFigures.discovered().map(d=>[d.label,d.scores]));
  ok("not read again when nothing changed",matrixTag.scoreScan(library.list())===0);
  await library.remove(piece);matrixTag.scoreScan(library.list());ok("removed piece dropped",!JSON.parse(localStorage.getItem("mxScoreFigs")||"{}")[piece.id]);
  go("music");await new Promise(r=>setTimeout(r,100));
  return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
