/* Texture labels (Couturier, Bigo & Levé; Carter's "build it" 2026-12-09): the worked examples of the texture doc.
   Run with: node tests/texture.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);for(const f of["tonal-chord.js","figure-background.js","chord-read.js","figures.js","texture.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const{chordRead,figures,texture}=win,fails=[],ok=(n,c,i)=>{if(!c)fails.push(n+(i!==undefined?" ("+JSON.stringify(i)+")":""))};
const N=(t,m,d,l)=>({t,midi:m,dur:d,v:64,left:l?1:0}),time={beats:Array.from({length:40},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4",bpm:120};
const run=ns=>{ns.sort((a,b)=>a.t-b.t||a.midi-b.midi);const h=chordRead.analyse(ns,[],{time,keyPc:0}),fig=figures.analyse(ns,{time,harmony:h,bpm:120,keyPc:0}),tx=texture.analyse(ns,{time,harmony:h,fig,bpm:120});return{h,fig,tx}};
const bar=(tx,i,k="whole")=>texture.label(tx.bars[i][k]);
const out={};
/* 1. RH tune (quarters, held), LH Alberti C G E G in 8ths → M1/HS1 */
{const ns=[],tune=[72,76,74,79,77,81,76,72,74,79,71,77,76,72,79,84];for(let k=0;k<32;k++)ns.push(N(k*250,[48,55,52,55][k%4],240,1));tune.forEach((m,k)=>ns.push(N(k*500,m,490,0)));
  const{tx,fig}=run(ns);out.alberti=[bar(tx,0),bar(tx,1),texture.words(tx.bars[0].whole),bar(tx,0,"R"),bar(tx,0,"L")];
  ok("Alberti under a tune: M1/HS1",bar(tx,0)==="M1/HS1"&&bar(tx,1)==="M1/HS1",out.alberti);
  ok("…per hand: RH M1, LH HS1",bar(tx,0,"R")==="M1"&&bar(tx,0,"L")==="HS1",out.alberti);
  const alb=fig.figures.find(f=>f.hand==="L");ok("the Alberti figure carries its texture",alb&&alb.tex&&texture.label(alb.tex.L)==="HS1",alb&&alb.tex&&texture.label(alb.tex.L))}
/* 2. RH block chords in half notes, LH root octaves (Carter's Cmaj7 Fmaj7 G7 Cmaj7 test) → H3h/H2o (4-note chords: H4h) */
{const ns=[],P=[[0,[64,67,71,72]],[1000,[65,69,72,76]],[2000,[65,67,71,74]],[3000,[64,67,71,72]]],R=[36,41,43,36];
  P.forEach(([t,ms],k)=>{for(const d of[0,1000])ms.forEach(m=>ns.push(N(2*t+d,m,980,0)));for(const d of[0,1000])[R[k],R[k]+12].forEach(m=>ns.push(N(2*t+d,m,980,1)))});
  const{tx}=run(ns);out.block=[bar(tx,0),texture.words(tx.bars[0].whole)];ok("block chords over root octaves: (H|HS)4h…/(S|HS)2o…",/^HS?4h\w*\/H?S2o/.test(bar(tx,0)),out.block)}
/* 3. RH octave melody over a held LH chord → M2o/H3t */
{const ns=[],tune=[72,74,76,79,77,76,74,72];tune.forEach((m,k)=>{ns.push(N(k*250,m,240,0));ns.push(N(k*250,m+12,240,0))});[48,52,55].forEach(m=>ns.push(N(0,m,1990,1)));
  const{tx}=run(ns);out.octaves=[bar(tx,0),texture.words(tx.bars[0].whole)];ok("octave melody over a held chord: M2o/H3t…",/^M2o\/HS?3h?t/.test(bar(tx,0)),out.octaves)}
/* 4. RH scale run alone → M1s, LH empty */
{const ns=[],sc=[60,62,64,65,67,69,71,72,74,76,77,79,81,83,84,86];sc.forEach((m,k)=>ns.push(N(k*125,m,120,0)));
  const{tx}=run(ns);out.scale=[bar(tx,0),bar(tx,0,"L")];ok("scale run alone: M1s",bar(tx,0)==="M1s",out.scale);ok("…left hand silent: _",bar(tx,0,"L")==="_",out.scale)}
/* 5. trill → back and forth */
{const ns=[];for(let k=0;k<16;k++)ns.push(N(k*125,k%2?74:72,110,0));const{tx}=run(ns);out.trill=bar(tx,0);ok("trill: M1b",bar(tx,0)==="M1b",out.trill)}
/* 6. RH thirds melody over LH repeated chords → M2p/HS3hr */
{const ns=[],tune=[[64,67],[65,69],[67,71],[69,72],[67,71],[65,69],[64,67],[62,65]];tune.forEach((d,k)=>d.forEach(m=>ns.push(N(k*250,m,240,0))));for(let k=0;k<8;k++)[48,52,55].forEach(m=>ns.push(N(k*250,m,200,1)));
  const{tx}=run(ns);out.thirds=bar(tx,0);ok("thirds over repeated chords: M2p…/HS3hr",/^M2ps?\/HS3hr$/.test(bar(tx,0)),out.thirds)}
/* 7. a bar whose halves differ gets "," */
{const ns=[];[72,76,79,84].forEach((m,k)=>ns.push(N(k*250,m,240,0)));[[60,64,67],[60,64,67]].forEach((c,k)=>c.forEach(m=>ns.push(N(1000+k*500,m,480,0))));
  const{tx}=run(ns);out.change=bar(tx,0);ok("mid-bar change: \",\"",/ , /.test(bar(tx,0)),out.change)}
/* fields round-trip: the stored bar keeps every part */
{const f=texture.of([N(0,60,400,0),N(0,64,400,0),N(500,60,400,0),N(500,64,400,0)],0,1000,{beatAt:()=>500,chordAt:()=>({tones:[0,4,7]}),figs:[]});
  ok("fields: role/voices/beh/hand/sparse/sub",f.layers[0]&&["role","voices","beh","hand","sparse","sub"].every(k=>k in f.layers[0]),f)}
console.log(JSON.stringify({out,fails},null,1));process.exit(fails.length?1:0);
