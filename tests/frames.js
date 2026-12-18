/* Frames (figures as slots, parts 2–4, built 2026-12-18): repeating orders of pieces, fillings, rhythm slot, editing a cycle.
   Run with: node tests/frames.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);
for(const f of["tonal-chord.js","figure-background.js","chord-read.js","figures.js","time-analysis.js","pieces.js","frames.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8")+";for(const k of['chordRead','figures','timeRead','pieces','frameFind'])try{if(typeof eval(k)!=='undefined')window[k]=eval(k)}catch(e){}",win);
const{chordRead,pieces,frameFind}=win,fails=[],ok=(n,c,i)=>{if(!c)fails.push(n+(i!==undefined?" ("+JSON.stringify(i)+")":""))};
const N=(t,m,d,l,v=64)=>({t,midi:m,dur:d,v,left:l}),time=n=>({beats:Array.from({length:n},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4",bpm:120});
const run=(ns,beats=120)=>{ns.sort((a,b)=>a.t-b.t);const tm=time(beats),h=chordRead.analyse(ns,[],{time:tm,keyPc:0});const pc=pieces.store(pieces.analyse(ns,{time:tm,harmony:h,bpm:120,keyPc:0}));
  return{pc,fr:frameFind.analyse(pc,tm),tm,h,ns}};
const prog=[[48,[0,4,7]],[41,[0,4,7]],[43,[0,4,7]],[48,[0,4,7]]];
/* Carter's left hand: octave, then arpeggio (from the 5th twice round, then from the 3rd), RH block chords */
function carter(upper){const ns=[];let t=0;
  upper.forEach((kind,round)=>{for(const[b,tri]of prog){ns.push(N(t,b,450,1),N(t+5,b+12,450,1));const r=b+24,c=tri.map(x=>r+x);
    const up=kind==="arp5"?[c[2]-12,c[0],c[1]]:kind==="arp3"?[c[1],c[2],c[0]+12]:kind==="arp5e"?[c[2]-12,c[0],c[1]]:null;
    if(kind==="arp5e")up.forEach((m,k)=>ns.push(N(t+1000+250*k,m,230,1)));
    else if(up)up.forEach((m,k)=>ns.push(N(t+500*(k+1),m,450,1)));
    else [0,2,1,2,0,2].forEach((k,i)=>ns.push(N(t+500+250*i,[c[0]-12,c[1]-12,c[2]-12][k],230,1)));
    tri.forEach(x=>ns.push(N(t+3,r+12+x,1900,0)));t+=2000}});return ns}
{const{fr}=run(carter(["arp5","arp5","arp3","arp3"]));const L=fr.list.filter(f=>f.hand==="L");
  const f=L.find(x=>x.name==="Octave → Arpeggio");ok("one tight frame octave → arpeggio",L.length===1&&f&&!f.loose,L.map(x=>x.name));
  ok("16 cycles",f&&f.cycles.length===16,f&&f.cycles.length);
  ok("upper slot fillings: from the 5th ×8, from the 3rd ×8",f&&f.fill[1].length===2&&f.fill[1].every(x=>x.n===8),f&&f.fill[1].map(x=>x.label+" ×"+x.n));
  ok("progression recorded as a filling",f&&/C – F – G – C/.test(f.prog),f&&f.prog);
  ok("rhythm filling: quarters",f&&f.rhythms.length===1,f&&f.rhythms);
  const R=fr.list.filter(f=>f.hand==="R");ok("right hand block chords: a one-slot frame",R.length===1&&R[0].name==="Block chord"&&R[0].cycles.length===16,R.map(x=>x.name+" ×"+x.cycles.length))}
/* octave → arpeggio, then octave → Alberti: a loose frame octave → anything with two fillings, both tight frames inside */
{const{fr}=run(carter(["arp5","arp5","alb","alb"]));const L=fr.list.filter(f=>f.hand==="L"),lo=L.find(f=>f.loose);
  ok("loose frame octave → anything",lo&&lo.name==="Octave → anything"&&lo.cycles.length===16,L.map(x=>x.name+" ×"+x.cycles.length));
  ok("two fillings in the upper slot",lo&&lo.fill[1].length===2,lo&&lo.fill[1]);
  ok("the tight frames are inside it",lo&&lo.inside.length===2&&lo.inside.every(i=>!fr.list[i].loose),lo&&lo.inside);
  ok("tight frames in one family with the loose one? (2 edits)",L.filter(f=>!f.loose).every(f=>f.family),L.map(f=>f.family))}
/* rhythm slot: quarters then 8ths stays one frame; with the rhythm slot off it splits */
{const ns=carter(["arp5","arp5","arp5e","arp5e"]);let{fr}=run(ns.map(n=>({...n})));let L=fr.list.filter(f=>f.hand==="L");
  ok("rhythm change doesn't split the frame",L.length===1&&L[0].cycles.length===16&&L[0].rhythms.length>=2,L.map(x=>x.name+" ×"+x.cycles.length+" "+JSON.stringify(x.rhythms)));
  frameFind.SET.RHYTHM_SLOT=false;({fr}=run(ns.map(n=>({...n}))));L=fr.list.filter(f=>f.hand==="L");frameFind.SET.RHYTHM_SLOT=true;
  ok("rhythm slot off: two frames",L.length===2,L.map(x=>x.name+" ×"+x.cycles.length))}
/* editing: arpeggio from the 3rd, Alberti, 8ths, block chord; a swapped chord moves to the nearest keys */
{const{fr,tm,ns,pc,h}=run(carter(["arp5","arp5","arp3","arp3"]));const f=fr.list.find(x=>x.hand==="L");
  const env={pieces:pc.L.slice().sort((a,b)=>a.t-b.t),notes:ns,time:tm,scale:[0,2,4,5,7,9,11]};
  const asPlayed=frameFind.build(f,0,{},env);ok("as played: octave + 3 notes",asPlayed&&asPlayed.ns.length===5&&asPlayed.ns.map(n=>n.midi).join()==="48,60,67,72,76",asPlayed&&asPlayed.ns.map(n=>n.midi));
  const from3=frameFind.build(f,0,{slots:[null,{kind:"arpeggio",set:{from:"3",dir:"up",notes:3,adds:"none",doubled:"no"}}]},env).ns;
  ok("arpeggio from the 3rd over C",from3.slice(2).map(n=>n.midi%12).join()==="4,7,0",from3.map(n=>n.midi));
  const alb=frameFind.build(f,0,{slots:[null,{kind:"alberti",set:{bottom:"1",notes:4}}]},env).ns;ok("Alberti over C",alb.slice(2).map(n=>n.midi%12).join()==="0,7,4,7",alb.map(n=>n.midi));
  const e8=frameFind.build(f,0,{rhythm:"e"},env).ns;ok("8ths: notes half a beat apart",e8[3].t-e8[2].t===250&&e8[4].t-e8[3].t===250,e8.map(n=>n.t));
  const blk=frameFind.build(f,0,{slots:[null,{kind:"block",set:{bottom:"3",size:3}}]},env).ns;ok("block chord, 1st inversion",blk.length===5&&blk.slice(2).every(n=>n.t===blk[2].t)&&blk[2].midi%12===4,blk.map(n=>n.midi));
  const sw=frameFind.build(f,0,{chords:{0:"Am"}},env).ns;ok("swap to Am: nearest keys",sw.map(n=>n.midi).join()==="45,57,64,69,72",sw.map(n=>n.midi));
  const none=frameFind.build(f,0,{slots:[null,{kind:"none"}]},env).ns;ok("rest empties the slot",none.length===2,none.map(n=>n.midi))}
/* BAR FRAMES (Carter 2026-12-18): Bennie's right hand, 6 stabs + octave fill, then 8 stabs, twice: one 2-bar frame ×4;
   beats 7–8 hold the fill in bars 1–2 and stabs in bars 3–4 (two fillings of the same slots) */
{const ns=[],G=[59,62,66,71],F=[57,60,64,69],Q=500,st=(b,ch)=>{ch.forEach(m=>ns.push(N(b*Q,m,Q*.45,0)))};
  for(const o of[0,16]){[0,1,2,3,4,5].forEach(b=>st(o+b,G));[[6,76],[6.5,74],[7,71],[7.5,72]].forEach(([b,m])=>ns.push(N((o+b)*Q,m,200,0),N((o+b)*Q,m+12,200,0)));
    [8,9,10,11,12,13,14,15].forEach(b=>st(o+b,F));for(let b=0;b<16;b++)ns.push(N((o+b)*Q,b<8?43:41,Q*.45,1))}
  const{pc,tm,h}=run(ns),B=frameFind.analyseBars(pc,tm),R=B.list.filter(f=>f.hand==="R");
  ok("one 2-bar frame ×4",R.length===1&&R[0].bars===2&&R[0].cycles.length===4,R.map(f=>f.name+" ×"+f.cycles.length));
  const f=R[0];ok("beat 7 holds the octave fill twice and a stab twice",f&&f.slots[6].fill.length===2&&f.slots[6].fill.every(x=>x.n===2),f&&f.slots[6].fill);
  const env={pieces:pc.R.slice().sort((a,b)=>a.t-b.t),notes:ns,time:tm,chords:h.chords};
  const sw=frameFind.buildBars(f,1,{slots:Object.assign(Array(8).fill(null),{6:{swap:{k:0,q:6}},7:{swap:{k:0,q:7}}})},env).ns;
  const fill=sw.filter(n=>n.t>=(8+6)*500-30&&n.t<(8+8)*500);ok("the fill swapped into bars 3–4, moved onto F",fill.length===8&&fill.every(n=>n.midi%12!==11),fill.map(n=>n.midi));
  const ee=frameFind.buildBars(f,0,{rhy:["ee"]},env).ns.filter(n=>n.t<500-30);ok("beat 1 as 2 8ths: the chord twice",ee.length===8&&new Set(ee.map(n=>n.t)).size===2&&Math.max(...ee.map(n=>n.t))===250,ee.map(n=>n.t));
  const rest=frameFind.buildBars(f,0,{slots:[{kind:"none"}]},env).ns;ok("rest empties beat 1",!rest.some(n=>n.t<450),rest.slice(0,3).map(n=>n.t))}
console.log(JSON.stringify({fails},null,1));process.exit(fails.length?1:0);
