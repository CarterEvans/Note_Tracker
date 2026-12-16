/* Checks the chord boundary tally in chord-read.js (Carter, 2026-12-08): every chord the sounding notes could be is scored at
   each key press; notes count while held or pedalled, fading as they ring; a new chord takes over only with a 3-point lead
   kept for half a beat; the bass is the lowest sounding note. Run with: node tests/chord-tally.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);for(const f of["tonal-chord.js","chord-read.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const C=win.chordRead,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
const Q=500,N=(t,midi,dur,left=0)=>({t,midi,dur,v:64,left}),tm=b=>({beats:Array.from({length:b+1},(_,i)=>i*Q),meter:4,pickup:0,sig:"4/4"}),blk=(t,ms,d=1900)=>ms.map(m=>N(t,m,d));
const A=(ns,b,ped=[])=>C.analyse(ns,ped,{time:tm(b),keyPc:0}),names=h=>h.chords.map(c=>c.name),starts=h=>h.chords.map(c=>c.t);
want("tally is the boundary method",C.SETTINGS.boundary,"tally");want("3-point margin",C.TALLY.margin,3);
/* Carter's case: C, a rest, then E+G together is one way of playing a C major triad */
want("C, rest, E+G = C",names(A([N(0,60,400),N(1000,64,900),N(1000,67,900)],4)),["C"]);
/* an arpeggio is one chord, not one per note */
want("C arpeggio in 8ths = C",names(A([60,64,67,72,60,64,67,72].map((m,i)=>N(i*250,m,240)),4)),["C"]);
want("C arpeggio bar then F arpeggio bar",names(A([48,52,55,60,48,52,55,60,53,57,60,65,53,57,60,65].map((m,i)=>N(i*250,m,240)),8)),["C","F"]);
/* the boundary lands on the first note of the new chord */
{const h=A([48,52,55,60,48,52,55,60,53,57,60,65,53,57,60,65].map((m,i)=>N(i*250,m,240)),8);if(Math.abs(h.chords[1].t-2000)>60)fails.push("F starts at its first note: got "+h.chords[1].t)}
want("block C then F on the bar",names(A([...blk(0,[48,60,64,67]),...blk(2000,[53,60,65,69])],8)),["C","F"]);
/* the pedal keeps short notes sounding */
want("pedalled quarter-note arpeggios C then F",names(A([48,55,64,67,53,60,65,69].map((m,i)=>N(i*500,m,200)),8,[[0,1],[1990,0],[2000,1],[3990,0]])),["C","F"]);
/* a passing note in a melody doesn't change the chord; a passing chord a beat long does */
want("passing D over C",names(A([...blk(0,[48,55,64]),N(0,72,240),N(250,74,240),N(500,76,240)],4)),["C"]);
want("passing E♭°7",names(A([[62,65,69,72,0,1000],[63,66,69,72,1000,500],[64,67,71,74,1500,1500]].flatMap(([a,b,c,d,t,du])=>blk(t,[a,b,c,d],du-50)),8)),["Dm7","E♭°7","Em7"]);
/* the bass: lowest sounding note; with no separate bass, context (ii V I) names F A C D as Dm7; with F below, F6 */
want("ii V I right hand only",names(A([...blk(0,[65,69,72,74]),...blk(2000,[67,71,74,77]),...blk(4000,[64,67,72])],12)),["Dm7","G7","C"]);
want("F under F A C D",names(A([N(0,41,1900),...blk(0,[65,69,72,74]),N(2000,43,1900),...blk(2000,[71,74,77]),N(4000,36,1900),...blk(4000,[64,67,72])],12))[0],"F6");
/* a new bass note alone under a held chord makes a slash chord */
want("D under a held Cmaj7",names(A([...blk(0,[60,64,67,71],2000),N(0,48,1000),N(1000,50,500)],4)),["Cmaj7","Cmaj7/D","Cmaj7"]);
/* oom-pah: bass, chord, chord */
{const ns=[];[[36,[52,55,60]],[41,[57,60,65]],[43,[59,62,67]],[36,[52,55,60]]].forEach(([b,c],k)=>{const t=k*1500;ns.push(N(t,b,450));ns.push(...blk(t+500,c,450));ns.push(...blk(t+1000,c,450))});want("waltz C F G C",names(A(ns,12)),["C","F","G","C"])}
/* Alberti stays one chord per bar */
{const ns=[];[[48,55,52,55],[47,55,50,55],[48,55,52,55]].forEach((p,b)=>{for(let r=0;r<2;r++)p.forEach((m,j)=>ns.push(N(b*2000+r*1000+j*250,m,240)))});want("Alberti C G C",names(A(ns,12)),["C","G","C"])}
/* no hands: B is only a 3rd under D, so it is the lowest note (1st inversion), not a separate bass; the name shows G and the inversion line says 1st inversion */
/* Mozart-style opening (C chord over an Alberti bass, then B, a turn and a G bass under it): bar 2 is G over D, not part of
   a Cmaj9 made from bar 1's remembered C E G plus the new B and D (2026-12-09) */
{const ns=[[0,72,1000],[1000,76,500],[1500,79,500],[2000,71,750],[2750,72,125],[2875,74,125],[3000,72,500]].map(([t,m,d])=>N(t,m,d));
 [60,67,64,67,60,67,64,67,62,67,65,67,60,67,64,67].forEach((m,j)=>ns.push(N(j*250,m,250,1)));ns.sort((a,b)=>a.t-b.t);
 want("C then G over D (no Cmaj9)",names(A(ns,8)).slice(0,2),["C","G/D"])}
/* a scale run's middle notes don't count toward chords (Carter, 2026-12-09) */
want("C Alberti + a 16th run up and down = C",names(A([[48,0],[55,250],[52,500],[55,750],[48,1000],[55,1250],[52,1500],[55,1750]].map(([m,t])=>N(t,m,250,1)).concat([72,74,76,77,79,81,83,84,83,81,79,77,76,74,72,71].map((m,i)=>N(i*125,m,125))).sort((a,b)=>a.t-b.t),4)),["C"]);
want("held C bass + a scale down = C",names(A([N(0,48,2000,1),...[72,71,69,67,65,64,62,60].map((m,i)=>N(i*250,m,250))],4)),["C"]);
/* a turn (C D C) inside a bar and an Alberti bass changing chord on beat 3: bar 2 = G over D then C on beat 3, bar 3 = F over C
   then C; no sus or add-9 names from passing or remembered notes (2026-12-09) */
{const ns=[[0,72,1000],[1000,76,500],[1500,79,500],[2000,71,750],[2750,72,125],[2875,74,125],[3000,72,500],[4000,81,1000],[5000,79,500],[5500,84,500]].map(([t,m,d])=>N(t,m,d));
 [60,67,64,67,60,67,64,67,62,67,65,67,60,67,64,67,60,69,65,69,60,67,64,67].forEach((m,j)=>ns.push(N(j*250,m,250,1)));ns.sort((a,b)=>a.t-b.t);
 const h=A(ns,12);want("turn + Alberti, 3 bars",names(h),["C","G/D","C","F/C","C"]);want("…changing on beat 3",starts(h).slice(2).map(t=>Math.round(t)),[3000,4000,5000])}
/* per-key fade (Carter, 2026-12-15; off by default): A0 drops to half in 0.91 s, C4 in about 0.23 s, then every key halves every 1.3 s;
   a released note keeps the weight it had when let go, so Carter's C, rest, E+G case still reads C */
{const T=C.TALLY,was=T.fade;T.fade="key";
 want("key fade: C, rest, E+G = C",names(A([N(0,60,400),N(1000,64,900),N(1000,67,900)],4)),["C"]);
 want("key fade: held C chord stays C",names(A([N(0,48,2000),N(0,60,2000),N(0,64,2000),N(0,67,2000)],4)),["C"]);
 T.fade=was}
console.log(JSON.stringify({fails},null,1));process.exit(fails.length?1:0);
