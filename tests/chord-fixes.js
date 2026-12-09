/* The six chord namer fixes (Carter "go for it", 2026-12-09), each a TALLY setting in chord-read.js.
   Run with: node tests/chord-fixes.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);for(const f of["tonal-chord.js","chord-read.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const C=win.chordRead,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
const Q=500,N=(t,midi,dur,left=0)=>({t,midi,dur,v:64,left}),tm=b=>({beats:Array.from({length:b+1},(_,i)=>i*Q),meter:4,pickup:0,sig:"4/4"}),blk=(t,ms,d=1900,l=0)=>ms.map(m=>N(t,m,d,l));
const A=(ns,b,key=0)=>C.analyse(ns.sort((x,y)=>x.t-y.t||x.midi-y.midi),[],{time:tm(b),keyPc:key}),names=h=>h.chords.map(c=>c.name);
/* 1: a low octave struck on a new root starts its own chord, even with the last chord's notes still held */
want("1 F octave under a held C chord's notes: C then an F chord",names(A([...blk(0,[36,48],1900,1),...blk(0,[64,67,72],2400),...blk(2000,[41,53],1900,1),N(2500,69,1400),N(3000,72,900)],8)).map(s=>s.match(/^[A-G][♯♭]?/)[0]),["C","F"]);
/* 2: a right-hand note from middle C up is not a slash bass on its own: D G B = G, not G/D */
want("2 D4 G4 B4 = G",names(A(blk(0,[62,67,71]),4)),["G"]);
/* 3: one new note over a chord is colour: G octave bass + B D, then an E octave on top stays G (no Em/G) */
want("3 E on top of G stays G",names(A([...blk(0,[31,43],3900,1),...blk(0,[71,74],1900),...blk(2000,[76,88],1900)],8)).length,1);
/* 4: a new chord struck (3+ keys, not all in the chord) switches at once: G E C then D G C = two chords */
want("4 C then Csus2",names(A([...blk(0,[67,72,76],740),...blk(750,[67,72,74],740)],4)).length,2);
/* 5: a trill: only the main note counts (G B D with a B–A♯ trill stays G) */
{const ns=[...blk(0,[55,62],3900,1),...blk(0,[67],3900)];for(let k=0;k<16;k++)ns.push(N(k*200+100,k%2?70:71,100));want("5 trill over G = G",names(A(ns,8,7)).map(s=>s.replace(/\(.*\)/,"")),["G"])}
/* 6: the key from the chords: ii V I in C read as C major */
{const h=A([...blk(0,[50,65,69,72]),...blk(2000,[43,65,71,74]),...blk(4000,[36,64,67,71])],12,7);want("6 ii V I = C major",h.keyName,"C major")}
console.log(JSON.stringify({fails},null,1));if(fails.length)process.exitCode=1;
