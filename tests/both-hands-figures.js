/* Both-hands figure search (Carter, 2026-12-16): a second search with hands ignored runs beside the per-hand one. Carter's
   example: RH block chord (whole note), LH octave on beat 1 then an arpeggio from the 5th on beats 2-4, over I IV V I twice.
   The per-hand figures stay as they were; the both-hands figure is added, with them as its parts.
   Run with: node tests/both-hands-figures.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const load=()=>{const win={console};win.window=win;vm.createContext(win);for(const f of["tonal-chord.js","figure-background.js","roll.js","chord-read.js","figures.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});return win};
const fails=[],ok=(n,c,i)=>{if(!c)fails.push(n+(i!==undefined?" ("+JSON.stringify(i)+")":""))};
const N=(t,m,d,l)=>({t,midi:m,dur:d,v:64,left:l}),Q=500,time={beats:Array.from({length:80},(_,i)=>i*Q),meter:4,pickup:0,sig:"4/4",bpm:120};
const bars=[[36,[60,64,67]],[41,[60,65,69]],[43,[62,67,71]],[36,[60,64,67]]],ns=[];let t=0;
for(let rep=0;rep<2;rep++)for(const[b,rh]of bars){rh.forEach(m=>ns.push(N(t,m,4*Q-20,0)));ns.push(N(t,b,Q-20,1),N(t+3,b+12,Q-20,1));
  [b+7,b+12,b+16].forEach((m,k)=>ns.push(N(t+Q*(k+1),m,Q-20,1)));t+=4*Q}
ns.sort((a,b)=>a.t-b.t||a.midi-b.midi);
const run=both=>{const w=load();w.figures.SET.BOTH=both;const h=w.chordRead.analyse(ns,[],{time,keyPc:0});return w.figures.analyse(ns.map(n=>({...n})),{time,harmony:h,bpm:120,keyPc:0})};
const off=run(0),on=run(1),sig=r=>r.figures.filter(f=>f.hand!=="B").map(f=>f.hand+" "+f.cell.chrom+" ×"+f.repeats).join(" | ");
ok("per-hand figures unchanged with the both-hands search on",sig(off)===sig(on),[sig(off),sig(on)]);
ok("off: no both-hands figures",!off.figures.some(f=>f.hand==="B"));
const B=on.figures.filter(f=>f.hand==="B");ok("on: a both-hands figure is found",B.length>=1,on.figures.map(f=>f.hand+" "+f.cell.chrom));
if(B.length){const f=B[0];ok("…it repeats over the bars (8 bars, 1 bar a cycle, or 4 bars twice)",f.repeats>=2,f.repeats);
  ok("…one bar a cycle, found 8 times (block chord + octave, then the arpeggio)",f.repeats===8&&f.cell.sizes.join(" ")==="5 1 1 1",[f.repeats,f.cell.sizes]);
  ok("…its parts include right-hand and left-hand figures",["R","L"].every(h=>(f.parts||[]).some(p=>p.hand===h)),f.parts);
  ok("…layer says both hands",f.layers.hand==="B")}
/* Carter's follow-up: without the arpeggio, block chord + octave over the progression is a two-hand figure too */
{const ns2=[];let t2=0;for(let rep=0;rep<2;rep++)for(const[b,rh]of bars){rh.forEach(m=>ns2.push(N(t2,m,4*Q-20,0)));ns2.push(N(t2,b,4*Q-20,1),N(t2+3,b+12,4*Q-20,1));t2+=4*Q}
  const w=load(),h2=w.chordRead.analyse(ns2,[],{time,keyPc:0}),r2=w.figures.analyse(ns2,{time,harmony:h2,bpm:120,keyPc:0});
  ok("block chord + octave alone: a both-hands figure",r2.figures.some(f=>f.hand==="B"),r2.figures.map(f=>f.hand+" "+f.cell.chrom+" ×"+f.repeats))}
/* one hand only: nothing extra */
{const w=load(),rh=ns.filter(n=>!n.left),h3=w.chordRead.analyse(rh,[],{time,keyPc:0}),r3=w.figures.analyse(rh,{time,harmony:h3,bpm:120,keyPc:0});
  ok("one hand only: no both-hands search",!r3.figures.some(f=>f.hand==="B")&&!r3.hands.B)}
ok("stretches kept for both hands",on.hands.B&&on.hands.B.stretches.length>0);
console.log(JSON.stringify({fails,figs:on.figures.map(f=>f.hand+" "+(f.name||f.form)+" · "+f.cell.chrom+" ×"+f.repeats+(f.parts&&f.parts.length?" parts: "+f.parts.map(p=>p.label).join(", "):""))},null,1));process.exit(fails.length?1:0);
