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
  T.reset();T.hear(notes,{src:"test",bpm:100,fifths:0});T.settle();
  const base={chord:"dia3",inv:"0",space:"close",lead:"player",fig:"block",start:"bottom",move:"stay",step:"beat",harm:"1",rhy:"q",time:"4",feel:"straight",prog:"I-IV-V-I",key:"G",hand:"R"};
  const g=sightGen.generate({cat:"matrix",measures:4,mx:base});want("player links used",g.opts.linkUse,{used:3,total:3,corpus:{}});
  const g2=sightGen.generate({cat:"matrix",measures:4,mx:{...base,prog:"ii-V-I"}});want("no link for ii to V yet: nearest",g2.opts.linkUse.used<g2.opts.linkUse.total,true);
  want("corpus links loaded",!!window.corpusLinks&&corpusLinks.rows.bach.length>100,true);
  /* a picked chorale link can land outside the hand's range and fall back to nearest, so try a few exercises */
  want("ii to V from Bach chorales",[g2,...[1,2,3,4,5].map(()=>sightGen.generate({cat:"matrix",measures:4,mx:{...base,prog:"ii-V-I"}}))].some(x=>(x.opts.linkUse.corpus.bach||0)>0),true);want("own links only",T.linksFor(1,4,3,{corpus:false}).length,0);
  want("own links first",T.linksFor(0,3,3).every(l=>!l.src),true);
  want("kept",T.played().length>0&&JSON.parse(localStorage.getItem("mxLinks")).length===3,true);
  /* 8. Free play shows the reading */
  document.querySelector('#goFree').click();const box=document.getElementById("mxRead");want("free play readout",!!box&&/Chord:/.test(box.textContent),true);want("free play chord list",!!box&&/Chords: C, root position → F, 2nd inversion/.test(box.textContent),true);
  /* 9. a recording's summary and a Carter created pattern */
  const ev=[];notes.forEach(n=>{ev.push([n.t,1,n.midi,70]);ev.push([n.t+500,0,n.midi])});ev.sort((a,b)=>a[0]-b[0]);
  const s=T.take({ev,bpm:100,beats:4});want("recording summary",s&&s.chords.map(c=>c.deg),[0,3,4,0]);
  const mine=T.minePattern({id:"x",played:[[60,0,500,70,"r"],[64,0,500,70,"r"],[67,0,500,70,"r"],[60,600,500,70,"r"],[65,600,500,70,"r"],[69,600,500,70,"r"]]});
  want("mine pattern chords",mine&&mine.chords.map(c=>c.root+" "+c.type+" "+c.cell.inv),["C maj 0","F maj 2"]);
  /* 11. part 2.3: figures, dynamics and articulation */
  const S=150,figs=(ms,left=0,gap=S,extra=[])=>{const y=T.read([...extra,...ms.map((v,i)=>N(i*gap,v,left))],{src:"t",bpm:100,fifths:0});return Object.keys(Object.assign({},...y.lines.map(l=>l.figures),...y.chords.flatMap(c=>Object.values(c.hands).map(h=>h.figures||{}))))};
  want("trill",figs([72,74,72,74,72,74,72,74,72]).includes("trill"),true);
  want("turn",figs([74,72,71,72,76,79,77,76],0,S).includes("turn"),true);
  {const y=T.read([N(0,72),N(75,74),N(150,72),N(750,76),N(1350,79),N(1950,77)],{src:"t",bpm:100,fifths:0});want("upper mordent",Object.keys(y.lines[0]?y.lines[0].figures:{}).includes("upperMordent"),true)}
  want("walking bass",figs([36,38,40,41,43,41,40,38],1,600).includes("walking"),true);
  want("scale run",figs([60,62,64,65,67,69,71,72]).includes("scaleRun"),true);
  want("double 3rds",(()=>{const ns=[];[[60,64],[62,65],[64,67],[65,69]].forEach((d,i)=>d.forEach(m2=>ns.push(N(i*600,m2))));const y=T.read(ns,{src:"t",bpm:100,fifths:0});return y.chords.some(c=>c.hands.R&&c.hands.R.figures&&c.hands.R.figures.double3)})(),true);
  const vel=(vs,dur,ped)=>T.read(vs.map((v,i)=>({t:i*600,midi:[60,62,64,65,67,69,71,72][i%8],left:0,dur:dur,v,ped:!!ped})),{src:"t",bpm:100,fifths:0}).lines[0];
  const cr=vel([30,40,50,60,70,80,90,100],500);want("crescendo",cr&&cr.dynamics.shape,"crescendo");want("decrescendo",vel([100,90,80,70,60,50,40,30],500).dynamics.shape,"decrescendo");
  want("steady mf",[vel([70,70,72,68,70,70,71,69],500).dynamics.shape,vel([70,70,72,68,70,70,71,69],500).dynamics.level],["steady","mf"]);
  want("accents",vel([60,95,60,60,95,60,60,60],500).dynamics.accents,2);
  want("staccato",vel([70,70,70,70,70,70,70,70],120).articulation.kind,"staccato");want("legato",vel([70,70,70,70,70,70,70,70],610).articulation.kind,"legato");
  want("pedalled",vel([70,70,70,70,70,70,70,70],610,true).articulation.pedal,true);
  want("line text shows touch",/crescendo/.test(T.lineText(cr))&&/legato|tenuto/.test(T.lineText(cr)),true);
  {const ev2=[[0,2,1]];[30,45,60,75,90,100,110,120].forEach((v,i)=>{ev2.push([i*600,1,60+i,v]);ev2.push([i*600+550,0,60+i])});const s2=T.take({ev:ev2,bpm:100,beats:4});
    want("recording dynamics",s2&&s2.lines[0]&&s2.lines[0].dynamics&&s2.lines[0].dynamics.shape,"crescendo");want("recording pedal",s2&&s2.lines[0]&&s2.lines[0].articulation&&s2.lines[0].articulation.pedal,true)}
  {localStorage.removeItem("mxVel");patternLib.hear(60,"free",{bpm:100},64);patternLib.hear(64,"free",{bpm:100},70);patternLib.hear(67,"free",{bpm:100},76);patternLib.release(60);patternLib.flush(true);
    want("live velocity kept",JSON.parse(localStorage.getItem("mxVel")||"[]").length,3)}
  /* 12. part 2.4: repetition, transformations, between the hands */
  const seqR=(ms,lens,left=0,t0=0)=>{let t=t0;return ms.map((m2,i)=>{const n=N(t,m2,left);t+=(lens?lens[i]:1)*300;return n})};
  const form=ns=>T.read(ns,{src:"t",bpm:100,fifths:0}).form,uses=f=>Object.assign({},...f.motifs.map(m=>m.uses));
  let f=form(seqR([60,64,62,67, 62,66,64,69, 72,68,70,65, 60]));want("sequence",uses(f).sequence,1);want("inversion",uses(f).inversion,1);
  f=form(seqR([60,64,62,67, 55, 67,62,64,60, 59]));want("retrograde",uses(f).retrograde,1);
  f=form(seqR([60,64,62,67, 72,76,74,79, 55],[1,1,1,1, 2,2,2,2, 2]));want("augmentation",uses(f).augmentation,1);
  f=form(seqR([67,70,72,70, 67,70,72,70, 67,70,72,70, 67,70,72,70, 60]));want("riff",f.ostinato.map(o=>o.kind),["riff"]);
  {const ns=[];[[64,67,72],[65,69,72],[67,71,74]].forEach((ch,bar)=>{ch.forEach(m2=>ns.push(N(bar*2400+3,m2)));[36,43,40,43].forEach((m2,q)=>ns.push(N(bar*2400+q*600,m2,1)))});
    f=form(ns);want("ground bass",f.ostinato.filter(o=>o.hand==="L").map(o=>o.kind),["groundBass"])}
  {const ns=[];[[50,53,57,60],[43,47,50,53],[50,53,57,60],[43,47,50,53]].forEach((ch,i)=>ch.forEach(m2=>ns.push(N(i*1200,m2+12))));f=form(ns);want("vamp ii V",f.progression&&[f.progression.kind,f.progression.degrees.join(" ")],["vamp","1 4"])}
  {const mel=[72,74,76,72,77,76,74,72,71,72],ns=[...seqR(mel),...seqR(mel.map(x=>x-24),null,1,1200)];f=form(ns);want("canon",f.between&&f.between.imitation&&f.between.imitation.kind,"canon")}
  {const ns=[...seqR([72,74,76,77]),...seqR([48,50,52,53],null,1,2400),...seqR([76,74,72,71],null,0,4800),...seqR([53,52,50,48],null,1,7200)];want("call and response",form(ns).between.texture,"callResponse")}
  {const ns=[60,64,62,65,64,67,65,69,67,71,69,72].map((m2,i)=>N(i*300,m2+(i%2?-12:0),i%2));want("hocket",form(ns).between.texture,"hocket")}
  {const ns=[...seqR([72,74,76,77,79,77,76,74])];[0,1,2,3].forEach(h=>[48,52,55].forEach(m2=>ns.push(N(h*600+2,m2,1))));want("melody and accompaniment",form(ns).between.texture,"melodyAcc")}
  {const ns=[];[[60,64,67],[60,65,69],[59,62,67],[60,64,67],[57,60,64],[60,65,69]].forEach((ch,i)=>{ch.forEach(m2=>ns.push(N(i*600,m2+12)));ns.push(N(i*600+3,[48,45,43,48,45,41][i],1))});want("continuo",form(ns).between.texture,"continuo")}
  {const ns=[];[0,2,4,5,7,9].forEach((d,i)=>{ns.push(N(i*600,72+d));ns.push(N(i*600+2,48-d,1))});want("contrary motion",form(ns).between.motion,"contrary")}
  {const ns=[];[0,2,4,5,7,9].forEach((d,i)=>{ns.push(N(i*600,72+d));ns.push(N(i*600+2,48+d,1))});want("octaves",form(ns).between.motion,"octaves")}
  {const ns=[];for(let q=0;q<8;q++)[60,64,67].forEach(m2=>ns.push(N(q*600,m2)));want("one chord repeated is not a riff",form(ns).ostinato.length,0)}
  {const y=T.read(notes,{src:"t",bpm:100,fifths:0});want("chord names",y.chords.map(c=>T.chordName(c,true)),["C, root position","F, 2nd inversion (C lowest in the right hand)","G, 1st inversion (B lowest in the right hand)","C, root position"]);
    want("chord name long",T.chordName(y.chords[2]),"G (G major), 1st inversion (B lowest in the right hand)");
    const g7=[];[[59,62,65,67]].forEach(ch=>{for(let q=0;q<4;q++)ch.forEach(m2=>g7.push(N(q*600,m2)))});want("G7 name",T.chordName(T.read(g7,{src:"t",bpm:100,fifths:0}).chords[0],true),"G7, 1st inversion (B in the bass)")}
  want("form text",/sequence/.test(T.formText(form(seqR([60,64,62,67, 62,66,64,69, 72,68,70,65, 60])))),true);
  /* 13. live playing in pieces: a chord change across a pause still makes a link, key from the whole passage */
  {T.reset();localStorage.removeItem("mxLinks");const B=1e7,ch=(t,ms,lh)=>[...ms.map(m2=>N(B+t,m2)),N(B+t+5,lh,1),...ms.map(m2=>N(B+t+600,m2)),N(B+t+605,lh,1)];
    T.hear(ch(0,[60,64,67],48),{src:"free",bpm:100});const y=T.hear(ch(3000,[60,65,69],41),{src:"free",bpm:100});T.hear(ch(6000,[59,62,65,67],43),{src:"free",bpm:100});
    T.settle();const L2=JSON.parse(localStorage.getItem("mxLinks")||"[]");want("links across pauses",L2.map(l=>l.from.deg+">"+l.to.deg),["0>3","3>4"]);
    want("F chord read as IV in C",y.chords.filter(c=>c.at>=B+3000).map(c=>c.deg),[3])}
  /* 14. rolled chords as the P-225 sends them (keys 15-20 ms apart, 50-70 ms in all), from Carter's live test */
  {const RAW=[[0,60,0],[19,64,0],[40,67,0],[54,48,1],[67,36,1],[1783,60,0],[1801,69,0],[1817,41,1],[1835,53,1],[1853,65,0],[3591,43,1],[3611,55,1],[3627,67,0],[3642,62,0],[3656,59,0],[5570,60,0],[5586,67,0],[5601,64,0],[5620,36,1],[5635,48,1]];
    const y=T.read(RAW.map(([t,m2,l])=>({t,midi:m2,left:l,dur:null})),{src:"t",bpm:80});want("rolled I IV V I",y.chords.map(c=>T.chordName(c,true)),["C, root position","F, 2nd inversion (C lowest in the right hand)","G, 1st inversion (B lowest in the right hand)","C, root position"])}
  {const RAW=[[0,48,1],[27,67,0],[43,36,1],[65,60,0],[82,64,0],[101,71,0],[2292,69,0],[2314,41,1],[2329,60,0],[2346,53,1],[2360,65,0],[2380,64,0],[4700,65,0],[4725,67,0],[4740,62,0],[4756,71,0],[4775,43,1],[4793,55,1],[7276,64,0],[7297,36,1],[7317,60,0],[7339,71,0],[7362,67,0],[7389,48,1]];
    const y=T.read(RAW.map(([t,m2,l])=>({t,midi:m2,left:l,dur:null})),{src:"t",bpm:100});want("rolled 7ths (live)",y.chords.map(c=>T.chordName(c,true)),["Cmaj7, root position","Fmaj7, 2nd inversion (C lowest in the right hand)","G7, 2nd inversion (D lowest in the right hand)","Cmaj7, root position"])}
  /* 15. from Carter's live Free play checks */
  {const tr=T.read([...Array(24)].map((_,i)=>({t:i*80,midi:i%2?64:62,left:0,dur:70,v:60})),{src:"t",bpm:100});
    want("trill is not a motif or ostinato",[tr.form.motifs.length,tr.form.ostinato.length],[0,0]);want("no 'lands on the no chord'",/no chord/.test(T.lineText(tr.lines[0])),false);
    const sc=T.read([60,62,64,65,67,69,71,72].map((m2,i)=>({t:i*500,midi:m2,left:0,dur:480,v:30+i*10})),{src:"t",bpm:100});
    want("scale implies a triad, not maj7",sc.chords.map(c=>c.type),["maj"]);want("crescendo start isn't ghost notes",sc.lines[0].dynamics.ghost,0);
    const wb=T.read([36,38,40,41,43,41,40,38,36].map((m2,i)=>({t:i*600,midi:m2,left:1,dur:550,v:60})),{src:"t",bpm:200});
    want("walking bass when the tempo reads double",Object.keys(wb.lines[0].figures).includes("walking"),true);
    const jit=[0,18,-15,22,-9,12,-20,8,15,-12,5,-18,10,-6,20,-14];const rf=T.read([67,70,72,70,67,70,72,70,67,70,72,70,67,70,72,70].map((m2,i)=>({t:i*300+jit[i],midi:m2,left:0,dur:250,v:60})),{src:"t",bpm:100});
    want("uneven riff still a riff",rf.form.ostinato.map(o=>o.kind),["riff"])}
  {const ns=[];[0,2,4,5,7,9,11,12,11,9,7,5,4,2].forEach((d,i)=>{ns.push({t:i*400,midi:72+d,left:0,dur:380,v:60});ns.push({t:i*400+8,midi:48-[0,1,3,5,7,8,10,12,10,8,7,5,3,1][i],left:1,dur:380,v:60})});
    const y=T.read(ns,{src:"t",bpm:100});want("contrary scales: no sus/7th chords",y.chords.filter(c=>/sus|7|add/.test(c.type)).map(c=>T.chordName(c,true)),[]);
    want("contrary scales: motion, no imitation",[y.form.between&&y.form.between.motion,!!(y.form.between&&y.form.between.imitation)],["contrary",false])}
  /* 16. Carter's batch test: octaves, boogie, swells, mordent, melody+accompaniment after a hocket */
  {const oc=[];[60,62,64,65,67,65,64,62].forEach((m2,i)=>{oc.push({t:i*500,midi:m2,left:0,dur:450,v:60});oc.push({t:i*500+6,midi:m2-12,left:1,dur:450,v:60})});
    const y=T.read(oc,{src:"t",bpm:100});want("octaves are not chords",y.chords.filter(c=>c.from!=="line"&&/sus/.test(c.type)).length+(y.form.progression?1:0),0);
    want("octaves texture",y.form.between&&y.form.between.motion,"octaves");
    const bw=T.read([48,52,55,57,58,57,55,52,48,52,55,57,58,57,55,52].map((m2,i)=>({t:i*300,midi:m2,left:1,dur:280,v:60})),{src:"t",bpm:100});
    want("boogie, not walking",Object.keys(bw.lines[0].figures).filter(k=>k==="boogie"||k==="walking"),["boogie"]);
    const sw=[];for(let a=0;a<4;a++)[60,64,67,72,67,64].forEach((m2,i)=>sw.push({t:(a*6+i)*250,midi:m2,left:0,dur:240,v:[40,55,70,85,70,55][i]}));
    want("swells",T.read(sw,{src:"t",bpm:120}).lines[0].dynamics.shape,"swells");
    const mo=[];[0,2000,4000].forEach(b0=>{mo.push({t:b0,midi:62,left:0,dur:75,v:60},{t:b0+82,midi:64,left:0,dur:100,v:60},{t:b0+194,midi:62,left:0,dur:600,v:60})});
    const ml=T.read(mo,{src:"t",bpm:100}).lines;want("mordent read",ml.some(l=>Object.keys(l.figures).includes("upperMordent")),true);
    T.reset();localStorage.removeItem("mxPlayed");const B=2e7;
    T.hear([...Array(12)].map((_,i)=>({t:B+i*250,midi:60+(i%4),left:i%2,dur:200,v:60})),{src:"free",bpm:100});
    const ma=[];[72,74,76,77,79,77,76,74].forEach((m2,i)=>{ma.push({t:B+5000+i*500,midi:m2,left:0,dur:450,v:60});if(i%2===0)[48,52,55].forEach(x=>ma.push({t:B+5004+i*500,midi:x,left:1,dur:900,v:50}))});
    const h=T.hear(ma,{src:"free",bpm:100});want("melody+acc after a hocket",h.form&&h.form.between&&h.form.between.texture,"melodyAcc")}
  /* 17. Carter's retest: boogie through I IV V, a 146 ms mordent, a scale with swells isn't a vamp */
  {const bg=[46,45,43,40,41,45,48,50,51,50,48,45,41,45,48,50,51,50,48,45,43,47,50,52,53,50,47,53,52,50,47,43,47,50,52,53,50,53,52,50,47];
    const ns=bg.map((m2,i)=>({t:i*300,midi:m2-(m2>=48?0:0),left:1,dur:280,v:60}));[[0,[60,64,67]],[1200,[60,65,69]],[3600,[60,65,69]],[6000,[59,62,67]],[9000,[59,62,65,67]]].forEach(([t,c])=>c.forEach(m2=>ns.push({t,midi:m2+12,left:0,dur:1500,v:55})));
    const y=T.read(ns,{src:"t",bpm:100});want("boogie through I IV V",y.lines.filter(l=>l.hand==="L"||l.left).flatMap(l=>Object.keys(l.figures)).filter(k=>k==="boogie"||k==="walking").slice(0,1),["boogie"]);
    const mo=[0,1923,2069,2217,3062,3230,3355,4388,4520,4712].map((t,i)=>({t,midi:[74,74,76,74,74,76,74,74,76,74][i],left:0,dur:null,v:70}));
    want("146 ms mordent",T.read(mo,{src:"t",bpm:0}).lines.some(l=>Object.keys(l.figures).includes("upperMordent")),true);
    const sc=[60,62,64,65,67,69,71,72,71,69,67,65,64,62,60,62,64,65,67,69,71,72,71,69].map((m2,i)=>({t:i*320,midi:m2,left:0,dur:null,v:[48,47,61,69,70,85,88,84,70,60,50,40][i%12]}));
    want("scale up and down is not a vamp",T.read(sc,{src:"t",bpm:0}).form.progression,null)}
  /* 18. Carter's chord rules (2026-12-05): new chord = new set of chord notes; melody, ornaments, two-note intervals,
     clusters and suspensions don't make one; the voicing keeps every key; movement follows the shapes in order */
  {const B=(t,ms,dur=500,left=0,v=60)=>ms.map((m2,i)=>({t:t+i*8,midi:m2,left,dur,v})),rd=(ns,bpm=120)=>T.read(ns.flat(),{src:"t",bpm,fifths:0});
    const nm=y=>y.chords.map(c=>T.chordName(c,true).split(",")[0]);
    want("C E G then C E G B is a new chord",nm(rd([B(0,[60,64,67]),B(500,[60,64,67]),B(1000,[60,64,67,71]),B(1500,[60,64,67,71])])),["C","Cmaj7"]);
    const inv=rd([B(0,[60,64,67]),B(500,[64,67,72]),B(1000,[67,72,76]),B(1500,[72,76,79])]);
    want("same notes climbing inversions = one chord",nm(inv),["C"]);want("…that climbs",[inv.chords[0].voicing.move,inv.chords[0].voicing.shapes.map(x=>x.inv).join("")],["climb","0120"]);
    const mel=rd([B(0,[48,55],2000,1),B(0,[64,67,72],2000),[74,76,77,79,77,76].map((m2,i)=>({t:300+i*250,midi:m2,left:0,dur:230,v:60}))]);
    want("a stepwise melody over C stays C",nm(mel),["C"]);want("…its notes are melody",mel.roles.melody,6);
    const leap=rd([B(0,[48,52,55],2000,1),[69,65,74,72].map((m2,i)=>({t:200+i*400,midi:m2,left:0,dur:380,v:60}))]);
    want("a leaping melody over a held chord stays C",nm(leap),["C"]);
    want("two notes alone aren't a chord",rd([B(0,[60,64]),B(500,[60,64]),B(1000,[60,64])]).chords.length,0);
    const cl=rd([B(0,[60,62,64]),B(500,[60,62,64]),B(1000,[60,62,64])]);want("a cluster isn't a chord",[cl.chords.length,cl.roles.cluster],[0,9]);
    want("a suspension resolves into its chord",nm(rd([B(0,[48],1000,1),B(0,[60,65,67],450),B(500,[60,64,67],500),B(1000,[60,64,67])])),["C"]);
    const tr=rd([B(0,[48,55],2400,1),B(0,[64,67,72],2400),[74,76,74,76,74,76,74,76].map((m2,i)=>({t:400+i*70,midi:m2,left:0,dur:60,v:50}))]);
    want("a trill over C stays C",[nm(tr),tr.roles.orn>=6],[["C"],true]);
    const ar=rd([[48,52,55,52,52,55,60,55,55,60,64,60].map((m2,i)=>({t:i*250,midi:m2,left:1,dur:240,v:60}))]);
    want("broken chord climbing through inversions",[nm(ar),ar.chords[0].voicing.move],[["C"],"climb"]);
    const vo=rd([B(0,[48],1000,1),B(5,[64,67,72],1000)]).chords[0];
    want("voicing keeps every key and the bass",[vo.voicing.keys.map(k=>k.n+":"+k.tone).join(" "),vo.voicing.bass,T.chordName(vo,true)],["C3:root E4:3rd G4:5th C5:root","C3","C, 1st inversion (E lowest in the right hand)"]);
    /* Carter's live check: a C major scale over a held Cmaj7, its low notes given to the left hand by the hand split */
    const sc=rd([B(0,[48,52,55,59],5000,1),[60,62,64,65,67,69,71,72,71,69,67,65,64,62,60].map((m2,i)=>({t:300+i*250,midi:m2,left:m2<65?1:0,dur:270,v:65}))],0);
    want("scale over Cmaj7 stays Cmaj7",nm(sc),["Cmaj7"]);
    {T.reset();const L0=6e6,seen=new Set();T.hear([48,52,55,59].map((m2,i)=>({t:L0+i*15,midi:m2,left:1,dur:null,v:55})),{src:"free",bpm:100});
      [60,62,64,65,67,69,71,72].forEach((m2,i)=>{const y=T.hear([{t:L0+400+i*250,midi:m2,left:m2<65?1:0,dur:null,v:65}],{src:"free",bpm:100});if(y&&y.chords.length)seen.add(T.chordName(y.chords[y.chords.length-1],true).split(",")[0])});
      want("live: scale over Cmaj7 keeps the chord name",[...seen],["Cmaj7"])}
    want("voicing text",/^Voicing: E4 G4 C5 over C3/.test(T.voicingText(vo)),true)}
  /* 19. passages are kept and can be re-read (Carter: "be able to re read a pattern") */
  {T.reset();localStorage.removeItem("mxPassages");localStorage.removeItem("mxPlayed");const P0=9e6;
    [[48,52,55,60,64,67],[53,57,60,65,69,72],[55,59,62,67,71,74],[48,52,55,60,64,67]].forEach((ch,i)=>T.hear(ch.map((m2,k)=>({t:P0+i*1000+k*6,midi:m2,left:m2<60?1:0,dur:900,v:60})),{src:"free",bpm:100}));T.settle();
    const ps=T.passages();want("one passage kept",[ps.length,ps[0].notes.length],[1,24]);
    want("its records carry the passage id",JSON.parse(localStorage.getItem("mxPlayed")).filter(x=>x.k==="chord").every(x=>x.ps===ps[0].id),true);
    const n0=JSON.parse(localStorage.getItem("mxPlayed")).filter(x=>x.ps===ps[0].id).length;
    const y=T.reread(ps[0].id);want("re-read finds the chords",y.chords.map(c=>T.chordName(c,true).split(",")[0]),["C","F","G","C"]);
    const after=JSON.parse(localStorage.getItem("mxPlayed")).filter(x=>x.ps===ps[0].id);want("re-read replaces, not adds",[after.length>0,after.every(x=>x.re),after.filter(x=>x.k==="chord").length],[true,true,4]);
    want("summary kept",T.passages()[0].chords,"C → F → G → C");
    T.hear([{t:P0+20000,midi:60,left:0,dur:200,v:60}],{src:"free",bpm:100});want("an 8 s break starts a new passage",T.passages().length,2);T.reset()}
  /* 10. random playing never throws */
  for(let k=0;k<300;k++){const ns=[];let t=0;for(let i=0;i<40;i++){t+=[150,300,600,900][Math.random()*4|0];const c=1+(Math.random()*3|0);for(let j=0;j<c;j++)ns.push(N(t+j*5,36+(Math.random()*50|0),Math.random()<.4?1:0))}
    try{const y=T.read(ns,{src:"t",bpm:0});for(const c of y.chords)if(!c.tag)fails.push("chord without tag")}catch(e){fails.push("random: "+e.message);break}}
  return{fails,lineText:ln?T.lineText(ln):null,chordText:T.chordText(T.read(notes,{src:"t",bpm:100,fifths:0}).chords[2])}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
