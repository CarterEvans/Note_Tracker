/* Chords by Carter's rule (chord-rule.js, 2026-12-17): the chord changes only where a chord-setting figure starts;
   BACHI pop names each stretch (here BACHI's real pop answers are pasted in, so the test needs no model).
   Run with: node tests/chord-rule.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);vm.runInContext(fs.readFileSync(path.join(ROOT,"chord-rule.js"),"utf8"),win);
const R=win.chordRule,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
/* notes as "t.midi.dur.left" in base 36, t and dur in 16ths (125 ms, quarter = 500 ms) */
const parse=s=>s.trim().split(/\s+/).map(x=>{const[t,m,d,l]=x.split(".");return{t:parseInt(t,36)*125,midi:parseInt(m,36),dur:parseInt(d,36)*125,left:+l}});
const beats=n=>Array.from({length:n},(_,i)=>i*500);
/* BACHI pop's answers ("quarter name root" per change), as bachi.analyse gives them */
const PC={C:0,"C♯":1,D:2,"E♭":3,E:4,F:5,"F♯":6,G:7,"A♭":8,A:9,"B♭":10,B:11};
const bachiOf=(s,end)=>{const L=s.split(";").map(x=>x.trim().split(" "));return L.map(([q,nm],i)=>({t:+q*500,e:i+1<L.length?+L[i+1][0]*500:end,name:nm,rootPc:PC[nm.replace(/(m|\/.*)$/g,"").replace(/m$/,"")],words:""}))};
const bars=(r,beatsPer,n)=>{const out=[];for(let b=0;b<n;b++){const seg=[];for(let q=0;q<beatsPer*2;q++){const t=(b*beatsPer+q/2)*500+1,c=r.chords.find(c=>c.t<=t&&t<c.e),x=c?c.name:"-";if(seg[seg.length-1]!==x)seg.push(x)}out.push(seg.join(" "))}return out};
/* 1: Minuet in G, bars 1-8 (3/4). Carter's reading: G G C G Am G G G (the left-hand arpeggio sets bar 7; bar 8 has no chord-setting figure) */
{const ns=parse("0.1j.8.1 0.1n.8.1 0.1q.8.1 0.22.4.0 4.1v.2.0 6.1x.2.0 8.1l.4.1 8.1z.2.0 a.20.2.0 c.1n.c.1 c.22.4.0 g.1v.4.0 k.1v.4.0 o.1o.c.1 o.24.4.0 s.20.2.0 u.22.2.0 w.24.2.0 y.26.2.0 10.1n.c.1 10.27.4.0 14.1v.4.0 18.1v.4.0 1c.1l.c.1 1c.20.4.0 1g.22.2.0 1i.20.2.0 1k.1z.2.0 1m.1x.2.0 1o.1j.c.1 1o.1z.4.0 1s.20.2.0 1u.1z.2.0 1w.1x.2.0 1y.1v.2.0 20.1q.4.1 20.1u.4.0 24.1n.4.1 24.1v.2.0 26.1x.2.0 28.1j.4.1 28.1z.2.0 2a.1v.2.0 2c.1q.4.1 2c.1z.4.0 2g.1e.2.1 2g.1x.8.0 2i.1o.2.1 2k.1n.2.1 2m.1l.2.1"),time={beats:beats(40),bpm:120,sig:"3/4"};
  const bp=bachiOf("0 G;2 Am;2.5 G;3 G/B;6 C;9 G/B;12 Am;13.5 D/A;14 Am;14.5 D/A;15 G;22 D;23 G;23.5 G/B",12000);
  const r=R.analyse(ns,time,bp);want("1 named by BACHI",r.named,"bachi");
  want("1 Minuet roots",bars(r,3,8).map(b=>b.replace(/\/.*/,"")),["G","G","C","G","Am","G","G","G"]);
  const t=R.analyse(ns,time,null);want("1 rough names before the model runs",t.named,"template");want("1 rough roots, bars 2-6",bars(t,3,6).slice(1),["G","C","G","Am","G"])}
/* 2: Bennie and the Jets bars 1-4 (4/4): G under the stabs, F from bar 3, the stab shape moving to another inversion doesn't change it */
{const ns=parse("0.17.2.1 0.1n.2.0 0.1q.2.0 0.1u.2.0 0.1z.2.0 4.17.2.1 4.1n.2.0 4.1q.2.0 4.1u.2.0 4.1z.2.0 8.17.2.1 8.1n.2.0 8.1q.2.0 8.1u.2.0 8.1z.2.0 c.17.2.1 c.1n.2.0 c.1q.2.0 c.1u.2.0 c.1z.2.0 g.17.2.1 g.1n.2.0 g.1q.2.0 g.1u.2.0 g.1z.2.0 k.17.2.1 k.1n.2.0 k.1q.2.0 k.1u.2.0 k.1z.2.0 o.17.2.1 o.24.2.0 o.2g.2.0 q.22.2.0 q.2e.2.0 s.17.1.1 s.1z.1.0 s.2b.1.0 t.16.3.1 t.20.3.0 t.2c.3.0 w.15.2.1 w.1x.2.0 w.20.2.0 w.24.2.0 w.29.2.0 10.15.2.1 10.1l.2.0 10.1o.2.0 10.1s.2.0 10.1x.2.0 14.15.2.1 14.1l.2.0 14.1o.2.0 14.1s.2.0 14.1x.2.0 18.15.2.1 18.1l.2.0 18.1o.2.0 18.1s.2.0 18.1x.2.0 1c.15.2.1 1c.1l.2.0 1c.1o.2.0 1c.1s.2.0 1c.1x.2.0 1g.15.2.1 1g.1l.2.0 1g.1o.2.0 1g.1s.2.0 1g.1x.2.0 1k.15.2.1 1k.1l.2.0 1k.1o.2.0 1k.1s.2.0 1k.1x.2.0 1o.15.1.1 1o.1l.2.0 1o.1o.2.0 1o.1s.2.0 1o.1x.2.0 1p.17.3.1 1s.19.6.1 1s.1v.4.0 1s.20.4.0 1s.24.4.0"),time={beats:beats(40),bpm:120,sig:"4/4"},bp=bachiOf("0 G;6 Gmaj7;6.5 G;7 Gmaj7;7.5 G;8 F;15 Am7",8000);
  const r=R.analyse(ns,time,bp);want("2 Bennie",bars(r,4,3).map(b=>b.split(" ")[0]),["G","G","F"]);
  want("2 bar 3 is one chord",bars(r,4,3)[2],"F");
  want("2 says why",r.chords[0].why,"block chord")}
/* 3: a scale run over a held left-hand note never changes the chord */
{const ns=[{t:0,midi:43,dur:2000,left:1},...[67,69,71,72,74,76,78,79].map((m,i)=>({t:i*250,midi:m,dur:250,left:0}))];
  const r=R.analyse(ns,{beats:beats(10),bpm:120,sig:"4/4"},null);want("3 one chord under a run",r.chords.map(c=>c.name),["G"])}
/* 4: Bennie bar 4 (Carter 2026-12-18): the A C E A stab on beat 4 has a left-hand F under it, so it stays Fmaj7 (the bass must be
   in the chord); the left hand then walks F G up into A = a leading bass line into Am7 */
{const ns=[{t:0,midi:41,dur:1000,left:1},...[57,60,64,69].flatMap(m=>[0,1500].map(t=>({t,midi:m,dur:250,left:0}))),
    {t:1500,midi:41,dur:125,left:1},{t:1625,midi:43,dur:375,left:1},{t:2000,midi:45,dur:1000,left:1},...[67,72,76].map(m=>({t:2000,midi:m,dur:500,left:0}))];
  const r=R.analyse(ns,{beats:beats(8),bpm:120,sig:"4/4"},null);
  want("4 names",r.chords.map(c=>[c.name,c.t]),[["Fmaj7",0],["Am7",2000]]);
  want("4 leading bass",r.chords[0].lead,{notes:[41,43],to:"Am7",dir:"up"});
  want("4 words",r.chords[0].leadWords,"bass walks up F G → A into Am7");
  /* BACHI saying Am7 over the stab can't win: Am7 has no F */
  const bp=[{t:0,e:1500,name:"Fmaj7",rootPc:5,bassPc:5,quality:"M7",words:""},{t:1500,e:3000,name:"Am7",rootPc:9,bassPc:9,quality:"m7",words:""}];
  const b=R.analyse(ns,{beats:beats(8),bpm:120,sig:"4/4"},bp);want("4 BACHI names",b.chords.map(c=>[c.name,c.t]),[["Fmaj7",0],["Am7",2000]])}
/* 5: Bennie bar 12 (Carter 2026-12-18, real notes from the written score): A C E stabs over a left hand walking A B → C.
   The B is a passing step into the C chord, so the stabs over it stay Am (it used to make a short Cmaj7) */
{const S="37714:45:429:1 37929:64:214:0 37929:69:214:0 37929:72:214:0 38143:64:214:0 38143:69:214:0 38143:72:214:0 38357:69:429:0 38357:72:429:0 38357:76:429:0 38571:45:429:1 38786:60:429:0 38786:64:429:0 38786:71:429:0 39214:40:214:1 39214:60:857:0 39214:64:857:0 39214:69:857:0 39429:45:429:1 40071:60:214:0 40071:64:214:0 40071:69:214:0 40286:45:214:1 40286:60:214:0 40286:64:214:0 40286:69:214:0 40500:47:643:1 40500:60:214:0 40500:64:214:0 40500:69:214:0 40714:60:214:0 40714:64:214:0 40714:69:214:0 40929:60:214:0 40929:64:214:0 40929:69:214:0 41143:48:429:1 41143:60:214:0 41143:64:214:0 41143:69:214:0 41357:60:214:0 41357:64:214:0 41357:69:214:0 41571:60:214:0 41571:64:214:0 41571:69:214:0 41786:60:214:0 41786:64:214:0 41786:71:214:0 42000:36:429:1 42000:48:429:1 42000:55:857:0 42000:60:857:0 42000:64:857:0";
  const ns=S.split(" ").map(x=>{const[t,m,d,l]=x.split(":").map(Number);return{t,midi:m,dur:d,left:l}});
  const time={beats:Array.from({length:12},(_,i)=>36857+i*857),bpm:70,sig:"4/4"};
  const bp=[{t:36857,e:41143,name:"Am",rootPc:9,bassPc:9,quality:"m",words:""},{t:41143,e:44143,name:"C",rootPc:0,bassPc:0,quality:"M",words:""}];
  const r=R.analyse(ns,time,bp);want("5 names",r.chords.map(c=>[c.name,c.t]),[["Am",37714],["C",41143]]);
  want("5 walking bass into C",r.chords[0].leadWords,"bass walks up A B → C into C")}
/* 6: Bennie bar 4, real notes: the passing G must still break the left hand's "arpeggio" F A E (it used to start an Am7 on the F) */
{const S="12000:41:429:1 12000:57:429:0 12000:60:429:0 12000:64:429:0 12000:69:429:0 12857:41:214:1 12857:57:429:0 12857:60:429:0 12857:64:429:0 12857:69:429:0 13071:43:643:1 13714:45:1286:1 13714:67:857:0 13714:72:857:0 13714:76:857:0 14571:67:643:0 14571:72:643:0 14571:74:643:0 15000:40:214:1 15214:39:214:1 15214:66:429:0 15214:72:429:0 15214:76:429:0";
  const ns=S.split(" ").map(x=>{const[t,m,d,l]=x.split(":").map(Number);return{t,midi:m,dur:d,left:l}});
  const time={beats:Array.from({length:10},(_,i)=>12000+i*857),bpm:70,sig:"4/4"};
  const bp=[{t:12000,e:12857,name:"Fmaj7",rootPc:5,bassPc:5,quality:"M7",words:""},{t:12857,e:15429,name:"Am7",rootPc:9,bassPc:9,quality:"m7",words:""},{t:15429,e:17143,name:"D",rootPc:2,bassPc:2,quality:"M",words:""}];
  const r=R.analyse(ns,time,bp);want("6 names",r.chords.slice(0,2).map(c=>[c.name,c.t]),[["Fmaj7",12000],["Am7",13714]]);
  want("6 lead",r.chords[0].leadWords,"bass walks up F G → A into Am7")}
/* 7: Bennie bar 11 (Carter 2026-12-18, real notes): the right hand goes G → Em → G twice over a G-chord bass (G, D). The chord stays
   G and the Em is kept as movement inside it; the left hand's G E A into bar 12 isn't an arpeggio bass of E */
{const S="33429:67:214:0 33429:72:214:0 33429:76:214:0 33643:79:643:0 33857:38:429:1 34286:43:429:1 34286:71:214:0 34286:74:214:0 34286:79:214:0 34500:71:214:0 34500:74:214:0 34500:79:214:0 34714:71:214:0 34714:74:214:0 34714:79:214:0 34929:71:429:0 34929:74:429:0 34929:79:429:0 35143:43:429:1 35357:67:214:0 35357:71:214:0 35357:76:214:0 35571:67:214:0 35571:71:214:0 35571:76:214:0 35786:38:214:1 35786:67:214:0 35786:71:214:0 35786:74:214:0 36000:43:429:1 36000:67:214:0 36000:71:214:0 36000:76:214:0 36214:67:429:0 36214:71:429:0 36214:74:429:0 36643:67:643:0 36643:71:643:0 36643:74:643:0 36857:43:429:1 37286:71:429:0 37286:74:429:0 37286:79:429:0 37500:40:214:1 37714:45:429:1 37929:64:214:0 37929:69:214:0 37929:72:214:0";
  const ns=S.split(" ").map(x=>{const[t,m,d,l]=x.split(":").map(Number);return{t,midi:m,dur:d,left:l}});
  const time={beats:Array.from({length:50},(_,i)=>i*857),bpm:70,sig:"4/4"};
  const bp=[{t:30857,e:34286,name:"C",rootPc:0,bassPc:0,quality:"M",words:""},{t:34286,e:37714,name:"G",rootPc:7,bassPc:7,quality:"M",words:""},{t:37714,e:41143,name:"Am",rootPc:9,bassPc:9,quality:"m",words:""}];
  const r=R.analyse(ns,time,bp);want("7 names",r.chords.map(c=>c.name),["C","G","Am"]);
  want("7 movement",r.chords[1].moveWords,"bar 11 beat 2: G → Em → G; bar 11 beat 3: G → Em → G");
  const t=R.analyse(ns,time,null);want("7 rough names keep G over the Em",t.chords.filter(c=>c.t>=34286&&c.t<37000).map(c=>c.name),["G"])}
console.log(JSON.stringify({fails}));if(fails.length)process.exitCode=1;
