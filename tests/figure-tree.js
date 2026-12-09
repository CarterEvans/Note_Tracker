/* The figure tree (Carter, 2026-12-09): a one-chord figure whose cycle crosses a chord change is filed as that change
   ("I → IV (C major → F major)"), not as a voicing of either chord; a cycle missing a note joins the full voicing.
   Run with: node tests/figure-tree.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);for(const f of["tonal-chord.js","figure-background.js","chord-read.js","figures.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const{chordRead,figures}=win,fails=[],ok=(n,c,i)=>{if(!c)fails.push(n+(i!==undefined?" ("+JSON.stringify(i)+")":""))};
const N=(t,m,d,l)=>({t,midi:m,dur:d,v:64,left:l}),time={beats:Array.from({length:40},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4",bpm:120};
/* Alberti C G E G in 8ths for 4 bars; the right hand changes C → F → C on beat 2 of bars 2 and 3 (mid-cycle). The
   left hand's cycle only holds C-chord notes, so by Carter's rule (each note goes to the chords it belongs to) it is not
   a real change: it stays under C */
const ns=[];for(let k=0;k<32;k++){const bar=k>>3,c=[48,55,52,55];ns.push(N(k*250,c[k%4],240,1))}
[[0,[64,67,72],2000],[2000,[64,67,72],500],[2500,[65,69,72],2000],[4500,[64,67,72],3500]].forEach(([t,ms,d])=>ms.forEach(m=>ns.push(N(t,m,d,0))));ns.sort((a,b)=>a.t-b.t);
const h=chordRead.analyse(ns,[],{time,keyPc:0}),res=figures.analyse(ns,{time,harmony:h,bpm:120,keyPc:0});
const alb=(res.figures||[]).find(f=>/Alberti/.test(f.family||f.name||""));ok("Alberti found",!!alb,(res.figures||[]).map(f=>f.family));
if(alb){ok("a cycle holding only C notes is not a change",!(alb.changesUnder||[]).length,alb.changesUnder);
  ok("no odd bass voicings from half cycles",!(alb.chordsUnder||[]).some(c=>/in the bass/.test(c.vo)),alb.chordsUnder);
  const paths=figures.treePaths(alb,"chord");
  ok("…and the chord voicing under Chords",paths.some(p=>p[0]==="Chords"&&p[1]==="major triad"),paths);
  ok("word name: Alberti in 8ths",figures.nameWords(alb)==="Alberti in 8ths",figures.nameWords(alb))}
/* bass octave + arpeggio in another inversion (Carter, 2026-12-09): one figure, each version named by the chord tone its arpeggio starts on */
{const ns2=[],Q=500,prog=[[48,[0,4,7]],[41,[0,4,7]],[43,[0,4,7]],[48,[0,4,7]]];let t=0;
  for(const inv of[2,2,1,1])for(const[b,tri]of prog){ns2.push(N(t,b,450,1),N(t+5,b+12,450,1));const r=b+24,c=[r+tri[0],r+tri[1],r+tri[2]],up=inv===1?[c[1],c[2],c[0]+12]:[c[2]-12,c[0],c[1]];
    up.forEach((m,k)=>ns2.push(N(t+Q*(k+1),m,450,1)));t+=4*Q}
  const time2={beats:Array.from({length:80},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4",bpm:120},h2=chordRead.analyse(ns2,[],{time:time2,keyPc:0}),r2=figures.analyse(ns2,{time:time2,harmony:h2,bpm:120,keyPc:0});
  const L=(r2.figures||[]).filter(f=>f.hand==="L");ok("2nd and 1st inversion arpeggios are one figure",L.length===1,L.map(f=>f.form));
  const v=L.length?figures.versionsOf(L[0]).map(q=>q.label):[];
  ok("versions named",v.some(x=>/arpeggio from the 5th \(2nd inversion\)/.test(x))&&v.some(x=>/arpeggio from the 3rd \(1st inversion\)/.test(x)),v)}
/* word names from rank order (Claude's draft names, figures.NAMES) */
const W=(form,chrom,rhythm,name)=>figures.nameWords({form,name,cell:{chrom,rhythm,slots:""}});
ok("block repeated",W("block 2","[0 4] [0 4]","e e")==="Repeated block chord in 8ths",W("block 2","[0 4] [0 4]","e e"));
ok("bass then chord",W("broken 0 [1]","0 [-2 2]","q q")==="Bass then chord in quarters",W("broken 0 [1]","0 [-2 2]","q q"));
ok("rising arpeggio from a dyad is not chord-then-bass",/^Rising/.test(W("up [0] 1 2","[0 12] 7 12","e e e")),W("up [0] 1 2","[0 12] 7 12","e e e"));
ok("mixed rhythm joiner",/, mixed rhythm$/.test(W("broken 0 2 1 3 0","0 7 4 12 0","e s s q e")),W("broken 0 2 1 3 0","0 7 4 12 0","e s s q e"));
console.log(JSON.stringify({fails},null,1));process.exit(fails.length?1:0);
