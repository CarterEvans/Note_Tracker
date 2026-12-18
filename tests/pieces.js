/* Pieces (figures as slots, part 1, Carter 2026-12-09): each hand cut into the small figures the app knows, with settings.
   Run with: node tests/pieces.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);
for(const f of["tonal-chord.js","figure-background.js","chord-read.js","figures.js","time-analysis.js","pieces.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8")+";for(const k of['chordRead','figures','timeRead','pieces'])try{if(typeof eval(k)!=='undefined')window[k]=eval(k)}catch(e){}",win);
const{chordRead,pieces}=win,fails=[],ok=(n,c,i)=>{if(!c)fails.push(n+(i!==undefined?" ("+JSON.stringify(i)+")":""))};
const N=(t,m,d,l,v=64)=>({t,midi:m,dur:d,v,left:l}),time=n=>({beats:Array.from({length:n},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4",bpm:120});
const run=(ns,beats=80)=>{ns.sort((a,b)=>a.t-b.t);const tm=time(beats),h=chordRead.analyse(ns,[],{time:tm,keyPc:0});return pieces.analyse(ns,{time:tm,harmony:h,bpm:120,keyPc:0}).hands};
const W=a=>a.map(x=>x.words);
/* Carter's left hand: bass octave, then an arpeggio over each chord; 2nd inversion twice round, then 1st inversion */
{const ns=[],prog=[[48,[0,4,7]],[41,[0,4,7]],[43,[0,4,7]],[48,[0,4,7]]];let t=0;
  for(const inv of[2,2,1,1])for(const[b,tri]of prog){ns.push(N(t,b,450,1),N(t+5,b+12,450,1));const r=b+24,c=tri.map(x=>r+x),up=inv===1?[c[1],c[2],c[0]+12]:[c[2]-12,c[0],c[1]];
    up.forEach((m,k)=>ns.push(N(t+500*(k+1),m,450,1)));tri.forEach(x=>ns.push(N(t+3,r+12+x,1900,0)));t+=2000}
  const H=run(ns),L=H.L;
  ok("octave + arpeggio: 32 pieces in the left hand",L.length===32,W(L));
  ok("octaves on the root",L.filter(x=>x.kind==="octave").length===16&&L.filter(x=>x.kind==="octave").every(x=>x.set.deg==="1"),W(L.filter(x=>x.kind==="octave")));
  const arp=L.filter(x=>x.kind==="arpeggio");ok("16 arpeggios",arp.length===16,W(L));
  ok("first 8 from the 5th, last 8 from the 3rd",arp.slice(0,8).every(x=>x.set.from==="5")&&arp.slice(8).every(x=>x.set.from==="3"),arp.map(x=>x.set.from));
  ok("arpeggio rhythm kept on its own",arp[0].rhythm==="q q q",arp[0].rhythm);
  ok("right hand block chords",H.R.length===16&&H.R.every(x=>x.kind==="block"),W(H.R))}
/* Alberti in the left hand, scale runs in the right */
{const ns=[];let t=0;for(const[root,run8]of[[48,1],[53,1],[55,0],[48,0]]){const c=[root,root+4,root+7];[0,2,1,2,0,2,1,2].forEach((k,i)=>ns.push(N(t+i*250,c[k],230,1)));
    if(run8)[0,2,4,5,7,9,11,12].forEach((d,i)=>ns.push(N(t+i*250,72+d,230,0)));else ns.push(N(t,76,1900,0));t+=2000}
  const H=run(ns);ok("Alberti, one per chord",H.L.length===4&&H.L.every(x=>x.kind==="alberti"),W(H.L));
  ok("scale runs up",H.R.filter(x=>x.kind==="scale"&&x.set.dir==="up"&&x.set.notes===8).length===2,W(H.R))}
/* a single bass note under a rising arpeggio, the chord read a note early or late doesn't move the cut */
{const ns=[];let t=0;for(const root of[36,41,43,36]){ns.push(N(t,root,380,1));[12,16,19,24].forEach((d,k)=>ns.push(N(t+400*(k+1),root+d,380,1)));t+=2000}
  const L=run(ns).L;ok("bass note + arpeggio ×4",L.length===8&&L.filter(x=>x.kind==="bass").length===4&&L.filter(x=>x.kind==="arpeggio"&&x.set.notes===4).length===4,W(L))}
/* rocking and a trill; a melody line */
{const ns=[];[60,64,60,64,60,64].forEach((m,i)=>ns.push(N(i*250,m,230,0)));[72,73,72,73,72,73].forEach((m,i)=>ns.push(N(3000+i*120,m,110,0)));
  [67,69,65,71,62,64].forEach((m,i)=>ns.push(N(6000+i*500,m,450,0)));const R=run(ns).R;
  ok("rocking",R.some(x=>x.kind==="rocking"),W(R));ok("trill",R.some(x=>x.kind==="trill"),W(R));ok("melody becomes line pieces",R.some(x=>x.kind==="line"),W(R))}
/* 2026-12-18 defaults: a fast rocking leap is a tremolo; Bennie's early F♯ G is a lead-in to the F chord's piece */
{const ns=[];[48,55,48,55,48,55,48,55].forEach((m,i)=>ns.push(N(i*90,m,80,1)));const L=run(ns).L;ok("tremolo",L.some(x=>x.kind==="tremolo"),W(L))}
{const ns=[];[0,500,1000].forEach(t=>ns.push(N(t,43,450,1)));ns.push(N(1500,42,230,1),N(1750,43,230,1));[2000,2500,3000,3500,4000,4500,5000,5500].forEach(t=>ns.push(N(t,41,450,1)));
  [67,71,74].forEach(m=>ns.push(N(3,m,1900,0)));for(const b of[2000,4000])[65,69,72].forEach(m=>ns.push(N(b+3,m,1900,0)));
  const L=run(ns).L;ok("repeated G, then the F piece starts with the lead-in",L.length===2&&L[0].kind==="repeated"&&L[0].notes.length===3&&L[1].lead&&L[1].lead.notes.join()==="42,43",W(L))}
console.log(JSON.stringify({fails},null,1));process.exit(fails.length?1:0);
