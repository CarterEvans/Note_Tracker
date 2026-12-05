/* Checks matrix-tag.js (pattern matrix part 2): reading made-up playing into chords, links, rhythm units, melody lines
   and scales, the tempo finder, and sight reading's "as players connect them". Run with: node tests/matrix-tag.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const T=matrixTag,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
  localStorage.removeItem("mxLinks");localStorage.removeItem("mxPlayed");
  const Q=600;   /* a quarter at 100 BPM, in ms */
  const N=(t,midi,left=0,dur=null)=>({t,midi,left,dur});
  /* 1. block chords I IV V I in C, quarters, left hand root half notes */
  const prog=[[[60,64,67],48],[[60,65,69],41],[[59,62,67],43],[[60,64,67],48]],notes=[];
  prog.forEach(([rh,lh],bar)=>{for(let q=0;q<4;q++){for(const m of rh)notes.push(N((bar*4+q)*Q+(q?0:3),m))}for(const h of[0,2])notes.push(N((bar*4+h)*Q+5,lh,1))});
  let x=T.read(notes,{src:"test",bpm:100,fifths:0,beats:4});
  want("I IV V I degrees",x.chords.map(c=>c.deg),[0,3,4,0]);want("types",x.chords.map(c=>c.type),["maj","maj","maj","maj"]);
  want("figure",x.chords.map(c=>c.cell.fig),["block","block","block","block"]);want("hand",x.chords[0].cell.hand,"both");want("LH figure",x.chords[0].cell.lfig,"root");
  want("RH inversions (C root, F 2nd, G 1st)",x.chords.map(c=>c.cell.inv),["0","2","1","0"]);want("links",x.links.length,3);
  want("V to I link",[x.links[2].from.deg,x.links[2].to.deg,x.links[2].from.inv,x.links[2].to.inv],[4,0,"1","0"]);
  want("RH rhythm units",x.chords[0].hands.R.units,["q@1","q@1","q@1","q@1"]);want("named rhythm",x.chords[0].hands.R.rhythm,"Quarters");
  /* 2. tempo from quarter notes at 90 BPM */
  const q90=60000/90,t90=[];for(let i=0;i<12;i++)t90.push(i*q90+(i%3)*8);want("tempo 90",Math.abs(T.detectBpm(t90)-90)<=2,true);
  /* 3. a melody over a held C chord: E D C D E F G (eighths), left hand C E G */
  const E=300,mel=[64,62,60,62,64,65,67],m=[N(0,48,1),N(0,52,1),N(0,55,1),...mel.map((v,i)=>N(i*E,v))];
  x=T.read(m,{src:"test",bpm:100,fifths:0});const ln=x.lines[0];
  want("melody found",!!ln,true);if(ln){want("roles",ln.roleSeq,["chord","neighbor","chord","passing","chord","passing","chord"].map((r,i)=>i===1?"passing":r));
    want("contour",ln.contour,"valley");want("motion",ln.motion,"steps");want("landing",ln.landing.tone,"5th");want("units",ln.units.slice(0,3),["e@1","e@&","e@1"])}
  /* 4. scales: D dorian over D minor; E phrygian dominant over E major in A minor; C major pentatonic; short run ambiguous */
  const sc=(pcs,root,tonic=0)=>T.scaleOf(pcs,{chordRoot:root,tonic,last:pcs[pcs.length-1],first:pcs[0]});
  want("D dorian",sc([2,4,5,7,9,11,0],2).name,"D Dorian");want("dorian same notes",sc([2,4,5,7,9,11,0],2).sameNotesAs,"C Major (Ionian)");
  const pd=sc([4,5,8,9,11,0,2],4,9);want("phrygian dominant",pd.name,"E Phrygian dominant");want("hijaz alias",pd.aliases.includes("Maqam Hijaz (piano approximation)"),true);
  want("pentatonic",sc([0,2,4,7,9],0).name,"C Major pentatonic");want("short run ambiguous",sc([0,2,4],0).ambiguous,true);
  want("kafi alias of dorian",sc([2,4,5,7,9,11,0],2).aliases.includes("Kafi (raga)"),true);
  want("lydian needs its ♯4",sc([5,7,9,11,0,2,4],5).name,"F Lydian");
  /* 5. figures: arpeggio 2 octaves up, Alberti, broken up and back, root and fifth bass */
  const one=(ms,left=0,gap=E)=>T.read([N(0,48,1),N(0,52,1),N(0,55,1),...ms.map((v,i)=>N(i*gap+(left?0:2),v,left))].filter(n=>!left||n.left),{src:"t",bpm:100,fifths:0});
  const fig=ms=>{const y=T.read(ms.map((v,i)=>N(i*E,v)),{src:"t",bpm:100,fifths:0});return y.chords[0]&&y.chords[0].cell.fig};
  want("arpeggio 2 octaves up",fig([60,64,67,72,76,79,84]),"arp2Up");want("alberti",fig([60,67,64,67,60,67,64,67]),"alberti");
  want("broken up and back",fig([60,64,67,64]),"brUpDown");want("arpeggio 1 octave up",fig([60,64,67,72]),"arp1Up");
  /* 6. inversion movement: block C climbing every beat */
  const cl=[[60,64,67],[64,67,72],[67,72,76],[72,76,79]].flatMap((ch,i)=>ch.map(m2=>N(i*Q,m2)));
  x=T.read(cl,{src:"t",bpm:100,fifths:0});want("climb",[x.chords[0].cell.move,x.chords[0].cell.step],["climb","beat"]);
  /* 7. sight reading uses the played links: feed the I IV V I playing, then ask for "as players connect them" */
  T.hear(notes,{src:"test",bpm:100,fifths:0});
  const base={chord:"dia3",inv:"0",space:"close",lead:"player",fig:"block",start:"bottom",move:"stay",step:"beat",harm:"1",rhy:"q",time:"4",feel:"straight",prog:"I-IV-V-I",key:"G",hand:"R"};
  const g=sightGen.generate({cat:"matrix",measures:4,mx:base});want("player links used",g.opts.linkUse,{used:3,total:3});
  const g2=sightGen.generate({cat:"matrix",measures:4,mx:{...base,prog:"ii-V-I"}});want("no link for ii to V yet: nearest",g2.opts.linkUse.used<g2.opts.linkUse.total,true);
  want("kept",T.played().length>0&&JSON.parse(localStorage.getItem("mxLinks")).length===3,true);
  /* 8. Free play shows the reading */
  document.querySelector('#goFree').click();const box=document.getElementById("mxRead");want("free play readout",!!box&&/Chord:/.test(box.textContent),true);
  /* 9. a recording's summary and a Carter created pattern */
  const ev=[];notes.forEach(n=>{ev.push([n.t,1,n.midi,70]);ev.push([n.t+500,0,n.midi])});ev.sort((a,b)=>a[0]-b[0]);
  const s=T.take({ev,bpm:100,beats:4});want("recording summary",s&&s.chords.map(c=>c.deg),[0,3,4,0]);
  const mine=T.minePattern({id:"x",played:[[60,0,500,70,"r"],[64,0,500,70,"r"],[67,0,500,70,"r"],[60,600,500,70,"r"],[65,600,500,70,"r"],[69,600,500,70,"r"]]});
  want("mine pattern chords",mine&&mine.chords.map(c=>c.root+" "+c.type+" "+c.cell.inv),["C maj 0","F maj 2"]);
  /* 10. random playing never throws */
  for(let k=0;k<300;k++){const ns=[];let t=0;for(let i=0;i<40;i++){t+=[150,300,600,900][Math.random()*4|0];const c=1+(Math.random()*3|0);for(let j=0;j<c;j++)ns.push(N(t+j*5,36+(Math.random()*50|0),Math.random()<.4?1:0))}
    try{const y=T.read(ns,{src:"t",bpm:0});for(const c of y.chords)if(!c.tag)fails.push("chord without tag")}catch(e){fails.push("random: "+e.message);break}}
  return{fails,lineText:ln?T.lineText(ln):null,chordText:T.chordText(T.read(notes,{src:"t",bpm:100,fifths:0}).chords[2])}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
