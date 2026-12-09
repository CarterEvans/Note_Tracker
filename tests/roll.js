/* Rolled chords (Carter 2026-12-09, roll.js) and the sustain-pedal fix in chord-read.js.
   Run with: node tests/roll.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);
for(const f of["roll.js","tonal-chord.js","chord-read.js","time-analysis.js","figures.js","pieces.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8")+";for(const k of['chordRead','timeRead','figures','pieces'])try{if(typeof eval(k)!=='undefined')window[k]=eval(k)}catch(e){}",win,{filename:f});
const R=win.rolled,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
const N=(t,midi,dur,left=0,ped=0)=>({t,midi,dur,v:64,left,ped}),rolls=ns=>{R.mark(ns);return[...new Set(ns.filter(n=>n.roll).map(n=>n.roll))].map(r=>ns.filter(n=>n.roll===r).map(n=>n.midi))};
/* 1: a broken octave, the first key still held when the second comes 680 ms later = one rolled event (down) */
{const ns=[N(0,43,900,1),N(680,31,200,1)];want("1 G2 then G1 held",rolls(ns),[[43,31]]);want("1 down",ns[0].roll.dir,"down")}
/* 2: the first key let go before the second (only the pedal holds it) = not a roll */
want("2 released before",rolls([N(0,43,300,1,1),N(680,31,200,1,1)]),[]);
/* 3: more than 800 ms apart = not a roll */
want("3 900 ms apart",rolls([N(0,43,1500,1),N(900,31,200,1)]),[]);
/* 4: a legato line (each key let go just after the next) is not a roll */
want("4 legato C D E F",rolls([N(0,60,530),N(500,62,530),N(1000,64,530),N(1500,65,500)]),[]);
/* 5: a rolled chord up, all held: C E G C = one; it stops where the direction turns */
want("5 C E G C then back to E",rolls([N(0,48,2000),N(150,52,1800),N(300,55,1600),N(450,60,1400),N(600,52,300)]),[[48,52,55,60]]);
/* 6: each hand on its own: a left-hand key doesn't join a right-hand roll */
want("6 hands apart",rolls([N(0,60,1000),N(200,48,1000,1),N(400,64,1000)]),[[60,64]]);
/* 7: figures log the roll as one event, marked rolled; pieces call it rolled */
{const ns=[N(0,43,900,1),N(680,31,300,1),N(1000,47,300,1),N(1500,50,300,1),N(2000,55,300,1)],tm={beats:Array.from({length:12},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4"};
  const tk=win.figures.tokensOf(ns,{time:tm,harmony:win.chordRead.analyse(ns,[],{time:tm,keyPc:7})}),e=tk.events.L[0];
  want("7 one event",[e.ms,!!e.rolled],[[31,43],true]);const p=win.pieces.analyse(ns,{time:tm});want("7 piece says rolled",/rolled down/.test(p.hands.L[0].words),true)}
/* 8: notes played with the sustain pedal down still count for chords (they were left out before, 2026-12-09):
   B minor broken chord, then a G octave rolled down with B on top = Bm then G */
{const ns=[N(0,35,500,1,1),N(70,66,480,0,1),N(115,62,440,0,1),N(190,47,350,1,1),N(570,54,430,1,1),N(930,59,120,1,1),N(1350,62,190,1,1),N(1880,67,1180,1,1),N(2120,43,900,1,1),N(2180,71,880,0,1),N(2800,31,160,1,1)];
  const tm={beats:Array.from({length:10},(_,i)=>i*490),meter:4,pickup:0,sig:"4/4"},h=win.chordRead.analyse(ns,[[0,1]],{time:tm,keyPc:7});
  want("8 Bm then G",h.chords.map(c=>c.name.match(/^[A-G][♯♭]?m?/)[0]),["Bm","G"]);want("8 G has no slash",h.chords[1].name,"G")}
console.log(JSON.stringify({fails},null,1));if(fails.length)process.exitCode=1;
