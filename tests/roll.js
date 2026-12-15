/* Rolled chords (Carter 2026-12-09, roll.js) and the sustain-pedal fix in chord-read.js.
   Run with: node tests/roll.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);
for(const f of["roll.js","tonal-chord.js","chord-read.js","time-analysis.js","figures.js","pieces.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8")+";for(const k of['chordRead','timeRead','figures','pieces'])try{if(typeof eval(k)!=='undefined')window[k]=eval(k)}catch(e){}",win,{filename:f});
const R=win.rolled,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
const N=(t,midi,dur,left=0,ped=0)=>({t,midi,dur,v:64,left,ped}),rolls=ns=>{R.mark(ns);return[...new Set(ns.filter(n=>n.roll).map(n=>n.roll))].map(r=>ns.filter(n=>n.roll===r).map(n=>n.midi))};
/* Context: chords pressed about once a second, so the usual gap is ~1000 ms (Carter's new rule, 2026-12-15). */
const ctx=(t0,ns)=>[N(t0-3000,45,900),N(t0-3000,48,900),N(t0-2000,45,900),N(t0-2000,48,900),N(t0-1000,45,900),N(t0-1000,48,900),...ns,N(t0+2000,45,900),N(t0+2000,48,900)];
/* 1: Carter's screenshot: F first, then A C E struck together 100 ms later = one roll (F A C E), any hand */
{const ns=ctx(3000,[N(3000,65,800),N(3100,69,700),N(3110,72,700),N(3120,76,700)]);want("1 F then A C E",rolls(ns),[[65,69,72,76]]);want("1 up",ns.find(n=>n.midi===65).roll.dir,"up")}
/* 2: A C together, then E 120 ms later, keys let go early (no longer matters) */
want("2 A C then E",rolls(ctx(3000,[N(3000,57,50),N(3005,60,50),N(3125,64,400)])),[[57,60,64]]);
/* 3: a quick turn C D C B C before a long note = all steps, not a roll */
want("3 turn",rolls(ctx(3000,[N(3000,72,60),N(3060,74,60),N(3120,72,60),N(3180,71,60),N(3240,72,800)])),[]);
/* 4: steady spacing between half and one usual gap = rhythm (broken chord), uneven = roll */
want("4 steady C E G",rolls(ctx(3000,[N(3000,60,200),N(3300,64,200),N(3600,67,200)])),[]);
want("4 uneven C E G",rolls(ctx(3000,[N(3000,60,200),N(3060,64,200),N(3600,67,200)])),[[60,64,67]]);
/* 5: a spread longer than the usual gap is never a roll */
want("5 too wide",rolls(ctx(3000,[N(3000,60,200),N(3100,64,200),N(4100,67,200)])),[]);
/* 6: a repeated key ends the roll */
want("6 repeat ends",rolls(ctx(3000,[N(3000,60,500),N(3070,64,500),N(3140,67,500),N(3210,60,500)])),[[60,64,67]]);
/* 7: both hands: left-hand bass just before the right-hand chord = one roll */
want("7 both hands",rolls(ctx(3000,[N(3000,41,900,1),N(3120,65,800),N(3125,69,800),N(3130,72,800)])),[[41,65,69,72]]);
/* 8: every chord rolled (70 ms between keys, a chord every 800 ms): all are rolls */
{const ns=[];for(let c=0;c<6;c++)for(let k=0;k<4;k++)ns.push(N(c*800+k*70,[48,52,55,60][k]+(c%2?5:0),700));want("8 all rolled",rolls(ns).length,6)}
/* 9: not a chord: C C# D E quick */
want("9 cluster",rolls(ctx(3000,[N(3000,60,500),N(3030,61,500),N(3060,62,500)])),[]);
/* 10: two notes are never a roll */
want("10 two notes",rolls(ctx(3000,[N(3000,43,900,1),N(3100,31,900,1)])),[]);
/* 11: the sheet writes a roll as one chord, marked rolled; the time analysis counts it as one press */
{const ns=ctx(3000,[N(3000,65,800),N(3100,69,700),N(3110,72,700),N(3120,76,700)]),a=win.timeRead.analyse(ns,[]);
  const sh=win.timeRead.sheet(ns,[],a),on=sh.ev.filter(e=>e[1]===1&&[65,69,72,76].includes(e[2]));
  want("11 one time",new Set(on.map(e=>Math.round(e[0]))).size,1);want("11 marked",on.every(e=>e[4]===1),true);
  want("11 one press in analysis",a.notes.filter(x=>x.keys.includes(65)).map(x=>x.keys.length),[4])}
/* 7: figures log the roll as one event, marked rolled; pieces call it rolled */
{const ns=[N(0,43,900,1),N(80,38,900,1),N(300,31,300,1),N(1000,47,300,1),N(1500,50,300,1),N(2000,55,300,1),N(2500,47,300,1),N(3000,50,300,1)],tm={beats:Array.from({length:12},(_,i)=>i*500),meter:4,pickup:0,sig:"4/4"};
  const tk=win.figures.tokensOf(ns,{time:tm,harmony:win.chordRead.analyse(ns,[],{time:tm,keyPc:7})}),e=tk.events.L[0];
  want("7 one event",[e.ms,!!e.rolled],[[31,38,43],true]);const p=win.pieces.analyse(ns,{time:tm});want("7 piece says rolled",/rolled down/.test(p.hands.L[0].words),true)}
/* 8: notes played with the sustain pedal down still count for chords (they were left out before, 2026-12-09):
   B minor broken chord, then a G octave rolled down with B on top = Bm then G */
{const ns=[N(0,35,500,1,1),N(70,66,480,0,1),N(115,62,440,0,1),N(190,47,350,1,1),N(570,54,430,1,1),N(930,59,120,1,1),N(1350,62,190,1,1),N(1880,67,1180,1,1),N(2120,43,900,1,1),N(2180,71,880,0,1),N(2800,31,160,1,1)];
  const tm={beats:Array.from({length:10},(_,i)=>i*490),meter:4,pickup:0,sig:"4/4"},h=win.chordRead.analyse(ns,[[0,1]],{time:tm,keyPc:7});
  want("8 Bm then G",h.chords.map(c=>c.name.match(/^[A-G][♯♭]?m?/)[0]),["Bm","G"]);want("8 G has no slash",h.chords[1].name,"G")}
console.log(JSON.stringify({fails},null,1));if(fails.length)process.exitCode=1;
