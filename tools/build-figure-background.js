/* Builds figure-background.js: count tables of the figure symbols (figures.js) in piano music, the background for the
   chance test (Carter's build plan, 2026-12-08). Only counts are shipped, never the scores.
   Corpora (put them in one folder and pass it as the first argument):
     POP909-Dataset   https://github.com/music-x-lab/POP909-Dataset  (MIT)           -> pop:   PIANO track, split at middle C
     mozart_piano_sonatas https://github.com/DCMLab/mozart_piano_sonatas (CC BY-NC-SA 4.0) -> classical: staff 1 = RH, 2 = LH
     romantic_piano_corpus https://github.com/DCMLab/romantic_piano_corpus (CC BY-NC-SA 4.0, submodules)  -> classical
     PiJAMA (Zenodo, CC BY-NC 4.0) is not reachable from the cloud: run this on your computer with --pijama <folder of .mid>
   Usage: node tools/build-figure-background.js <corpus folder> [--max N] [--pijama dir]
          in parallel: ... --shard k/n --part out-k.json (each process reads every n-th piece), then
          node tools/build-figure-background.js --merge out-1.json out-2.json ...
   Each piece is read the way the app reads playing: a steady beat from the score (POP909: its beat file), chords from
   chord-read.js with the piece's key, then figures.tokensOf. Per hand and reading: how often each symbol occurs (uni) and
   each pair of symbols in a row (bi); rare ones are dropped. */
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.join(__dirname,".."),args=process.argv.slice(2),DIR=args[0]||"/tmp/corp";
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null},MAX=+(opt("--max")||1e9),PIJ=opt("--pijama"),PART=opt("--part"),SH=(opt("--shard")||"0/1").split("/").map(Number);
let seq=0;const mine=()=>(seq++%SH[1])===SH[0];
const win={console};win.window=win;vm.createContext(win);
for(const f of["tonal-chord.js","chord-read.js","figures.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const {chordRead,figures}=win;
const PCS={C:0,"B#":0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,Fb:4,F:5,"E#":5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11,Cb:11};
const tables={},count={pieces:0,notes:0,by:{}};
function add(style,notes,time,keyPc){if(notes.length<20)return;let h=null,T=null;
  try{h=chordRead.analyse(notes,[],{time,keyPc});T=figures.tokensOf(notes,{time,harmony:h})}catch(e){console.warn("skip",e.message);return}
  for(const hand of["R","L"])for(const[combo,toks]of Object.entries(T[hand])){const k=hand+":"+combo,t=tables[k]||(tables[k]={n:0,uni:{},bi:{}});
    for(let i=0;i<toks.length;i++){const x=toks[i];if(x==null)continue;t.n++;t.uni[x]=(t.uni[x]||0)+1;const y=toks[i-1];if(y!=null&&i>0){const b=y+" "+x;t.bi[b]=(t.bi[b]||0)+1}}}
  count.pieces++;count.notes+=notes.length;count.by[style]=(count.by[style]||0)+1}
const beatsTo=(end,q=500)=>Array.from({length:Math.ceil(end/q)+2},(_,i)=>i*q);
/* ---- DCML (Mozart, Romantic): notes TSVs, quarter beats ---- */
const frac=s=>{if(s==null||s==="")return NaN;if(String(s).includes("/")){const[a,b]=String(s).split("/");return+a/+b}return+s};
function dcml(dir){if(!fs.existsSync(dir))return;const meta=fs.existsSync(path.join(dir,"metadata.tsv"))?tsv(path.join(dir,"metadata.tsv")):[];
  const nd=path.join(dir,"notes");if(!fs.existsSync(nd)){for(const sub of fs.readdirSync(dir))if(fs.statSync(path.join(dir,sub)).isDirectory())dcml(path.join(dir,sub));return}
  for(const f of fs.readdirSync(nd).filter(f=>f.endsWith(".notes.tsv"))){if(count.pieces>=MAX)return;if(!mine())continue;const id=f.replace(".notes.tsv",""),rows=tsv(path.join(nd,f)),m=meta.find(r=>r.piece===id||r.fname===id)||{};
    const ak=(m.annotated_key||"").trim(),keyPc=ak&&PCS[ak[0].toUpperCase()+ak.slice(1).replace(/[^#b]/g,"")]!=null?PCS[ak[0].toUpperCase()+ak.slice(1).replace(/[^#b]/g,"")]:null,minor=ak&&ak[0]===ak[0].toLowerCase();
    const notes=[];let meter=4;for(const r of rows){if(r.gracenote)continue;const q=frac(r.quarterbeats),d=frac(r.duration_qb);if(!isFinite(q)||!isFinite(d)||r.tied==="-1"||r.tied==="0")continue;notes.push({t:q*500,midi:+r.midi,dur:Math.max(30,d*500),v:64,left:+r.staff>=2?1:0});if(r.timesig)meter=+r.timesig.split("/")[0]||4}
    notes.sort((a,b)=>a.t-b.t);if(!notes.length)continue;const end=notes[notes.length-1].t+notes[notes.length-1].dur;
    const sig=rows[0]&&rows[0].timesig||"4/4",time={beats:beatsTo(end),meter:sig==="6/8"?2:+sig.split("/")[0]||4,sig,pickup:0,bpm:120};
    add("classical",notes,time,keyPc!=null?(minor?(keyPc+3)%12:keyPc):null);process.stdout.write(".")}}
function tsv(f){const L=fs.readFileSync(f,"utf8").split(/\r?\n/).filter(Boolean),H=L[0].split("\t");return L.slice(1).map(l=>{const c=l.split("\t"),o={};H.forEach((h,i)=>o[h]=c[i]);return o})}
/* ---- MIDI files (POP909 PIANO track, PiJAMA) ---- */
function midi(file){const b=fs.readFileSync(file);let p=0;const u32=()=>{const v=b.readUInt32BE(p);p+=4;return v},u16=()=>{const v=b.readUInt16BE(p);p+=2;return v};
  const vlq=()=>{let v=0,c;do{c=b[p++];v=(v<<7)|(c&127)}while(c&128);return v};
  if(b.toString("ascii",0,4)!=="MThd")return null;p=8;u16();const nt=u16(),div=u16();p=14;const tracks=[],tempos=[];
  for(let k=0;k<nt;k++){if(b.toString("ascii",p,p+4)!=="MTrk")break;p+=4;const len=u32(),end=p+len;let tick=0,run=0,name="";const ev=[];
    while(p<end){tick+=vlq();let st=b[p];if(st<128)st=run;else p++;run=st;const ty=st>>4;
      if(st===255){const mt=b[p++],l=vlq();if(mt===81)tempos.push([tick,(b[p]<<16)|(b[p+1]<<8)|b[p+2]]);if(mt===3)name=b.toString("latin1",p,p+l);p+=l}
      else if(st===240||st===247){p+=vlq()}else if(ty===8||ty===9){const n=b[p++],v=b[p++];ev.push([tick,ty===9&&v>0?1:0,n,v])}else if(ty===12||ty===13)p++;else p+=2}
    p=end;tracks.push({name,ev})}
  tempos.sort((a,b)=>a[0]-b[0]);if(!tempos.length||tempos[0][0]>0)tempos.unshift([0,500000]);
  const ms=t=>{let s=0,last=0,us=tempos[0][1];for(const[tk,v]of tempos){if(tk>t)break;s+=(tk-last)*us/div/1000;last=tk;us=v}return s+(t-last)*us/div/1000};
  return tracks.map(tr=>{const on=new Map(),out=[];for(const[tk,o,n,v]of tr.ev){if(o){on.set(n,[tk,v])}else if(on.has(n)){const[a,vv]=on.get(n);on.delete(n);const t=ms(a);out.push({t,midi:n,dur:Math.max(30,ms(tk)-t),v:vv})}}
    return{name:tr.name,notes:out.sort((a,b)=>a.t-b.t)}})}
function pop(dir){const root=path.join(dir,"POP909");if(!fs.existsSync(root))return;
  for(const id of fs.readdirSync(root).filter(x=>/^\d+$/.test(x))){if(count.pieces>=MAX)return;if(!mine())continue;const d=path.join(root,id),tr=midi(path.join(d,id+".mid"));if(!tr)continue;
    const pn=tr.find(t=>/piano/i.test(t.name));if(!pn)continue;const notes=pn.notes.map(n=>({...n,left:n.midi<60?1:0}));
    let beats=null;try{beats=fs.readFileSync(path.join(d,"beat_midi.txt"),"utf8").split(/\n/).filter(Boolean).map(l=>+l.split(/\s+/)[0]*1000)}catch(e){}
    let keyPc=null;try{const k=fs.readFileSync(path.join(d,"key_audio.txt"),"utf8").split(/\n/)[0].split(/\s+/)[2]||"";const[pc,mo]=k.split(":");if(PCS[pc]!=null)keyPc=mo&&mo.startsWith("min")?(PCS[pc]+3)%12:PCS[pc]}catch(e){}
    const time=beats&&beats.length>4?{beats,meter:4,sig:"4/4",pickup:0,bpm:Math.round(60000/((beats[beats.length-1]-beats[0])/(beats.length-1)))}:null;
    add("pop",notes,time,keyPc);process.stdout.write("p")}}
function pijama(dir){for(const f of walk(dir).filter(f=>/\.midi?$/i.test(f))){if(count.pieces>=MAX)return;if(!mine())continue;const tr=midi(f);if(!tr)continue;const notes=tr.flatMap(t=>t.notes).sort((a,b)=>a.t-b.t).map(n=>({...n,left:n.midi<60?1:0}));add("jazz",notes,null,null);process.stdout.write("j")}}
const walk=d=>fs.readdirSync(d).flatMap(f=>{const p=path.join(d,f);return fs.statSync(p).isDirectory()?walk(p):[p]});
const t0=Date.now();
if(args[0]==="--merge"){for(const f of args.slice(1).filter(a=>a.endsWith(".json"))){const o=JSON.parse(fs.readFileSync(f,"utf8"));count.pieces+=o.count.pieces;count.notes+=o.count.notes;for(const[s,n]of Object.entries(o.count.by))count.by[s]=(count.by[s]||0)+n;
    for(const[k,t]of Object.entries(o.tables)){const T=tables[k]||(tables[k]={n:0,uni:{},bi:{}});T.n+=t.n;for(const x in t.uni)T.uni[x]=(T.uni[x]||0)+t.uni[x];for(const x in t.bi)T.bi[x]=(T.bi[x]||0)+t.bi[x]}}}
else for(const sub of fs.readdirSync(DIR)){const p=path.join(DIR,sub);if(/pop909/i.test(sub))pop(p);else if(fs.statSync(p).isDirectory())dcml(p)}
if(PIJ)pijama(PIJ);
if(PART){fs.writeFileSync(PART,JSON.stringify({count,tables}));console.log("\npart",PART,count.pieces,"pieces",Math.round((Date.now()-t0)/1000),"s");process.exit(0)}
/* drop rare symbols and pairs (they fall back to smoothing) */
const MINU=+(opt("--minu")||3),MINB=+(opt("--minb")||80);for(const t of Object.values(tables)){t.v=Object.keys(t.uni).length;for(const k in t.uni)if(t.uni[k]<MINU)delete t.uni[k];for(const k in t.bi)if(t.bi[k]<MINB)delete t.bi[k]}
const out={name:"piano background ("+Object.entries(count.by).map(([s,n])=>n+" "+s).join(", ")+")",built:new Date().toISOString().slice(0,10),pieces:count.pieces,notes:count.notes,figuresSet:figures.SET,t:tables};
const js="/* Background for the figure chance test (figures.js): counts of figure symbols in piano music, built by\n   tools/build-figure-background.js from POP909 (MIT) and the DCML Mozart sonatas + Romantic piano corpus (CC BY-NC-SA 4.0;\n   these counts are shared under the same licence). Counts only, no scores. */\nwindow.figureBackground="+JSON.stringify(out)+";\n";
fs.writeFileSync(path.join(ROOT,"figure-background.js"),js);console.log("\n"+out.name,count.notes,"notes,",(js.length/1e6).toFixed(2),"MB,",Math.round((Date.now()-t0)/1000),"s")
