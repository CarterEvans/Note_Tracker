/* Texture tests on the DCML Mozart piano sonatas (Carter's texture build plan, test (c), 2026-12-09). Couturier, Bigo & Levé's
   2023 phrase test: a good texture distance finds bars inside one phrase more alike than bars from other phrases. For every bar,
   the other bars of the movement are ranked by distance; the score is the average relative rank (0 = first, 1 = last) of the
   bars from the same phrase. Random = 0.5, lower is better. Phrases = DCML's "{" phrase starts.
   Compares: labels per bar vs labels per figure (the bar takes the whole texture of the figure covering most of it), per-hand
   labels, and the note features (vertical, horizontal, both).
   Usage: node tools/texture-mozart.js <mozart_piano_sonatas dir> [--max N] [--json out.json] */
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.join(__dirname,".."),args=process.argv.slice(2),DIR=args[0]||"/tmp/corp/mozart_piano_sonatas";
const MAX=args.includes("--max")?+args[args.indexOf("--max")+1]:1e9,OUT=args.includes("--json")?args[args.indexOf("--json")+1]:null;
const win={console};win.window=win;vm.createContext(win);
for(const f of["tonal-chord.js","figure-background.js","chord-read.js","figures.js","texture.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const{chordRead,figures,texture}=win;
const tsv=f=>{const L=fs.readFileSync(f,"utf8").split(/\r?\n/).filter(Boolean),H=L[0].split("\t");return L.slice(1).map(l=>{const c=l.split("\t"),o={};H.forEach((h,i)=>o[h]=c[i]);return o})};
const frac=s=>{if(s==null||s==="")return NaN;const m=String(s).split("/");return m.length>1?+m[0]/+m[1]:+s};
const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
/* average relative rank of same-phrase bars; skip = leave out each phrase's first bar (the 2023 paper's finding) */
function aRHT(bars,dist,skip){let tot=0,n=0;const B=skip?bars.filter(b=>!b.first):bars;
  for(const a of B){const same=B.filter(b=>b!==a&&b.ph===a.ph);if(!same.length||B.length<3)continue;const o=B.filter(b=>b!==a).map(b=>({b,d:dist(a,b)}));
    const rank=x=>{const less=o.filter(y=>y.d<x.d).length,eq=o.filter(y=>y.d===x.d).length;return(less+(eq-1)/2)/Math.max(1,o.length-1)};
    for(const s of same){tot+=rank(o.find(y=>y.b===s));n++}}return n?{s:tot/n,n}:null}
const files=fs.readdirSync(path.join(DIR,"notes")).filter(f=>f.endsWith(".notes.tsv")).sort();
const R={},add=(k,r)=>{if(!r)return;(R[k]=R[k]||{s:0,n:0,p:0});R[k].s+=r.s;R[k].p++};
const labels={},per=[];let pieces=0;
for(const f of files){if(pieces>=MAX)break;const id=f.replace(".notes.tsv","");
  const rows=tsv(path.join(DIR,"notes",f)),H=tsv(path.join(DIR,"harmonies",id+".harmonies.tsv")),M=tsv(path.join(DIR,"measures",id+".measures.tsv"));
  const notes=[];for(const r of rows){if(r.gracenote||r.tied==="-1"||r.tied==="0")continue;const q=frac(r.quarterbeats),d=frac(r.duration_qb);if(!isFinite(q)||!isFinite(d))continue;notes.push({t:q*500,midi:+r.midi,dur:Math.max(30,d*500),v:64,left:+r.staff>=2?1:0})}
  notes.sort((a,b)=>a.t-b.t);if(notes.length<20)continue;const end=notes[notes.length-1].t+notes[notes.length-1].dur;
  const sig=rows[0].timesig||"4/4",[num,den]=sig.split("/").map(Number),beat=den===8&&num%3===0?750:500,beats=[];for(let t=0;t<=end+500;t+=500)beats.push(t);
  const time={beats,meter:Math.max(1,Math.round(num*4/den)),sig:"q",pickup:0,bpm:120};
  const g=(H.find(r=>r.globalkey)||{}).globalkey||"C",gpc=(PC[g[0].toUpperCase()]+(g.includes("#")?1:0)-(g.slice(1).includes("b")?1:0)+12)%12;
  let h,fr;try{h=chordRead.analyse(notes,[],{time,keyPc:g[0]===g[0].toLowerCase()?(gpc+3)%12:gpc});fr=figures.analyse(notes,{time,harmony:h,bpm:120,keyPc:h.key});texture.analyse(notes,{time,harmony:h,fig:fr,bpm:120})}catch(e){console.warn(id,e.message);continue}
  /* the same context texture.analyse builds, for bar-by-bar labels on DCML's own bar lines */
  const T=chordRead.TYPES||[],CH=(h.chords||[]).map(c=>{const ty=T.find(y=>y.sym===c.type);return ty?{t:c.t,tones:ty.tones.map(q=>(c.rootPc+q.iv)%12)}:null}).filter(Boolean);
  const ctx={beatAt:()=>500,chordAt:t=>{let c=null;for(const x of CH){if(x.t<=t+50)c=x;else break}return c},figs:(fr.figures||[]).map(f=>({h:f.hand,from:f.from,to:f.to,cyc:f.cell&&f.cell.rhythm?f.cell.rhythm.split(" ").filter(Boolean).length:99,read:f.read,known:!!f.known}))};
  const starts=[...new Set(M.map(r=>frac(r.quarterbeats)*500).filter(isFinite))].sort((a,b)=>a-b);
  const ph=[];for(const r of H)if(/\{/.test(r.phraseend||"")){const q=frac(r.quarterbeats);if(isFinite(q))ph.push(q*500)}ph.sort((a,b)=>a-b);if(ph.length<2)continue;
  const bars=[];for(let i=0;i<starts.length;i++){const a=starts[i],b=starts[i+1]!=null?starts[i+1]:end;if(b-a<100)continue;let k=-1;for(let j=0;j<ph.length;j++)if(ph[j]<=a+60)k=j;if(k<0)continue;
    const whole=texture.of(notes,a,b,ctx),R_=texture.of(notes.filter(n=>!n.left),a,b,ctx),L_=texture.of(notes.filter(n=>n.left),a,b,ctx);
    /* per figure: the figure (either hand) covering most of the bar gives its whole texture; none → the bar's own */
    let best=null,bc=0;for(const x of fr.figures||[]){const c=Math.min(b,x.to)-Math.max(a,x.from);if(c>bc&&x.tex){bc=c;best=x}}
    bars.push({a,ph:k,first:Math.abs(ph[k]-a)<beat||(bars.length&&bars[bars.length-1].ph!==k),whole,R:R_,L:L_,fig:best&&bc>=(b-a)/2?best.tex.whole:whole,figHas:!!(best&&bc>=(b-a)/2),f:texture.features(notes,a,b,500)})}
  if(bars.length<4)continue;
  /* note features scaled by their spread in this movement */
  const sd=k=>{const v=bars.map(b=>b.f[k]),m=v.reduce((s,x)=>s+x,0)/v.length;return Math.sqrt(v.reduce((s,x)=>s+(x-m)**2,0)/v.length)||1};const SD={vAvg:sd("vAvg"),vSd:sd("vSd"),ons:sd("ons"),reg:sd("reg")};
  for(const b of bars)b.z=Object.fromEntries(Object.keys(SD).map(k=>[k,b.f[k]/SD[k]]));
  for(const b of bars){const l=texture.label(b.whole);labels[l]=(labels[l]||0)+1}
  const D={"labels per bar (whole)":(a,b)=>texture.dLabel(a.whole,b.whole),"labels per figure (whole)":(a,b)=>texture.dLabel(a.fig,b.fig),
    "labels per bar (each hand)":(a,b)=>texture.dLabel(a.R,b.R)+texture.dLabel(a.L,b.L),"labels per bar (whole + each hand)":(a,b)=>texture.dLabel(a.whole,b.whole)+texture.dLabel(a.R,b.R)+texture.dLabel(a.L,b.L),
    "notes: vertical":(a,b)=>texture.dNotes(a.z,b.z,"v"),"notes: horizontal":(a,b)=>texture.dNotes(a.z,b.z,"h"),"notes: both":(a,b)=>texture.dNotes(a.z,b.z,"vh"),
    "labels per bar + notes both":(a,b)=>texture.dLabel(a.whole,b.whole)/3+texture.dNotes(a.z,b.z,"vh")};
  const row={id,bars:bars.length,phrases:ph.length,figShare:Math.round(100*bars.filter(b=>b.figHas).length/bars.length)};
  for(const[k,d]of Object.entries(D)){const r=aRHT(bars,d,false),r2=aRHT(bars,d,true);add(k,r);add(k+", first bar left out",r2);row[k]=r&&Math.round(r.s*1000)/1000}
  per.push(row);pieces++;process.stderr.write(".")}
const res={pieces,score:Object.fromEntries(Object.entries(R).map(([k,v])=>[k,Math.round(v.s/v.p*1000)/1000])),topLabels:Object.entries(labels).sort((a,b)=>b[1]-a[1]).slice(0,25),
  figShare:Math.round(per.reduce((s,r)=>s+r.figShare,0)/Math.max(1,per.length))};
console.log(JSON.stringify(res,null,1));if(OUT)fs.writeFileSync(OUT,JSON.stringify({...res,per},null,1));
