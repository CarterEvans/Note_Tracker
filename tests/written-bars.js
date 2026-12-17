/* Written music starts bar 1 on its first note and has no rolled chords (Carter, 2026-12-17: Bennie and the Jets bars 1-4 read a beat late).
   Run with: node tests/written-bars.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{
 const note=(s,o,d,type,staff,alt,chord)=>`<note>${chord?'<chord/>':''}<pitch><step>${s}</step>${alt?`<alter>${alt}</alter>`:''}<octave>${o}</octave></pitch><duration>${d}</duration><voice>${staff}</voice><type>${type}</type><staff>${staff}</staff></note>`;
 const bar=(i,rh,lh)=>{let m=`<measure number="${i}">`+(i>1?'':'<attributes><divisions>4</divisions><key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>');
  for(let k=0;k<4;k++){rh.forEach((x,j)=>m+=note(x[0],x[1],2,'eighth',1,x[2],j>0));m+=`<forward><duration>2</duration></forward>`}m+='<backup><duration>16</duration></backup>';for(let k=0;k<4;k++){m+=note(lh[0],lh[1],2,'eighth',2);m+=`<forward><duration>2</duration></forward>`}return m+'</measure>'};
 const G=[["B",3],["D",4],["F",4,1],["B",4]],F=[["A",3],["C",4],["E",4],["A",4]];
 const xml=`<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>P</part-name></score-part></part-list><part id="P1">${bar(1,G,["G",2])}${bar(2,G,["G",2])}${bar(3,F,["F",2])}${bar(4,F,["F",2])}</part></score-partwise>`;
 const id=matrixTag.scorePiece({id:"bj",name:"BJ",xml});const P=matrixTag.passages().find(x=>x.id===id);
 const out={b0:P.time.beats.slice(0,3).map(Math.round),bars:(P.time.bars||[]).slice(0,3).map(x=>Math.round(x.t??x)),pieces:(P.pieces.R||[]).slice(0,2).map(x=>pieces.where(x.pos,P.time)),ch:P.harmony.chords.map(c=>c.name),rolls:P.time.rolls.length},fails=[];
 if(out.b0[0]!==0)fails.push("first beat should be the first note: "+out.b0);if(out.pieces[0]!=="1.1")fails.push("first chord should be at 1.1: "+out.pieces[0]);
 if(out.ch.join()!=="Gmaj7,Fmaj7")fails.push("chords: "+out.ch);
 return{out,fails}});console.log(JSON.stringify(r));await b.close();process.exit(r.fails.length?1:0)})();
