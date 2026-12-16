/* Sub-shape pass (Carter, 2026-12-08): like mine-figures.js, but counts every 3-8 note shape inside the figures across
   pieces (Conklin-style corpus patterns), keeping the longest. Based on: Mines piano music for candidate known figures (Carter, 2026-12-08): runs the app's own figure finding (figures.js over
   chord-read.js) on every piece of the corpora build-figure-background.js reads, and keeps figures that turn up in many
   DIFFERENT pieces (not ones repeated inside one piece), counted per style, near-duplicates merged under their family.
   Nothing from the scores is kept: only the figure codes and how many pieces each appears in.
   Usage: node tools/mine-figures.js <corpus folder> [--shard k/n --part out-k.json]; node tools/mine-figures.js --merge parts... [--min 20 --top 30]
   Output: tools/out/figure-candidates.json + .md */
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.join(__dirname,".."),args=process.argv.slice(2),DIR=args[0]||"/tmp/corp";
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null},MAX=+(opt("--max")||1e9),PIJ=opt("--pijama"),PART=opt("--part"),SH=(opt("--shard")||"0/1").split("/").map(Number);
let seq=0;const mine=()=>(seq++%SH[1])===SH[0];
const win={console};win.window=win;vm.createContext(win);
for(const f of["tonal-chord.js","figure-background.js","roll.js","chord-read.js","figures.js","pieces.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const {chordRead,figures}=win;
const PCS={C:0,"B#":0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,Fb:4,F:5,"E#":5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11,Cb:11};
const keys={},count={pieces:0,notes:0,by:{}};let STYLE="classical";
const LMIN=3,LMAX=+(process.env.LMAX||8),BMAX=+(process.env.BMAX||1e9),COMBO="slot|dur";
/* --pitch (Carter, 2026-12-16): pitch pattern only, any rhythm counts as the same shape (note values written "-") */
const PITCH=args.includes("--pitch");
/* --both (Carter, 2026-12-16): only the both-hands stream (figures.js BOTH), windows that use notes from both hands; each
   example keeps which hand played each note ("hm": per event, one letter per note low to high) for the grand staff */
const BOTH=args.includes("--both");
/* beats in a note-length symbol ("e", "q.", "s3", "fast") */
const BV={w:4,h:2,q:1,e:.5,s:.25,t:.125,fast:.125},beatsOf=d=>{const m=/^(fast|[whqest])(\.*)(3?)/.exec(d||"");if(!m)return null;let b=BV[m[1]]*(m[2]?1.5:1);if(m[3])b*=2/3;return b};
/* every 3-8 event window of a hand's chord-slot + note-length symbols that repeats inside the piece (so it is a figure
   there), counted once per piece; the window's first move is dropped (it leads in from outside). One example kept. */
function add(style,notes,time,keyPc){if(notes.length<20)return;style=style==="classical"?STYLE:style;let T=null;
  try{const h=chordRead.analyse(notes,[],{time,keyPc});T=figures.tokensOf(notes,{time,harmony:h,both:BOTH})}catch(e){console.warn("skip",e.message);return}
  for(const hand of(BOTH?["B"]:["R","L"])){if(!T[hand])continue;const toks=PITCH&&T[hand][COMBO]?T[hand][COMBO].map(x=>x==null?x:x.split("|")[0]+"|-"):T[hand][COMBO],E=T.events[hand];if(!toks)continue;
    for(let L=LMIN;L<=LMAX;L++){const seen=new Map();
      for(let i=0;i+L<=toks.length;i++){const w=toks.slice(i,i+L);if(w.some(x=>x==null))continue;if(BMAX<1e9){const b=w.reduce((a,x)=>a+(beatsOf(x.split("|")[1])||0),0);if(b>BMAX)continue}if(E.slice(i,i+L).every(e=>e.size===1)&&new Set(E.slice(i,i+L).map(e=>e.main)).size===1&&L>3)continue;const hm=BOTH?E.slice(i,i+L).map(e=>e.ms.map(m=>e.ns.some(n=>n.midi===m&&!n.left)?"R":"L").join("")).join(" "):null;if(BOTH&&!(/L/.test(hm)&&/R/.test(hm)))continue;
        const k=hand+"|"+["·"+w[0].slice(w[0].indexOf("|")),...w.slice(1)].join(" ");seen.set(k,(seen.get(k)||0)+1);if(seen.get(k)===2){const ex=E.slice(i,i+L),b=ex[0].main;
          const g=keys[style+"\u0002"+k]||(keys[style+"\u0002"+k]={pieces:0,ex:ex.map(e=>e.size>1?"["+e.ms.map(m=>m-b).join(" ")+"]":String(e.main-b)).join(" "),...(hm?{hm}:{})});g.pieces++}}}}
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
if(args[0]==="--merge"){/* parts of separate runs over the same pieces (per-hand + --both): pieces counted once per run name ("bshape-2.json" -> "bshape") */
  const runs={};for(const f of args.slice(1).filter(a=>a.endsWith(".json"))){const o=JSON.parse(fs.readFileSync(f,"utf8")),rn=path.basename(f).replace(/-\d+\.json$/,""),R=runs[rn]||(runs[rn]={pieces:0,notes:0,by:{}});R.pieces+=o.count.pieces;R.notes+=o.count.notes;for(const[s,n]of Object.entries(o.count.by))R.by[s]=(R.by[s]||0)+n;
    for(const r of Object.values(runs)){count.pieces=Math.max(count.pieces,r.pieces);count.notes=Math.max(count.notes,r.notes);for(const[s,n]of Object.entries(r.by))count.by[s]=Math.max(count.by[s]||0,n)}
    for(const[k,g]of Object.entries(o.keys)){const G=keys[k];if(!G)keys[k]=g;else G.pieces+=g.pieces}}}
else for(const sub of fs.readdirSync(DIR)){const p=path.join(DIR,sub);STYLE=/mozart/i.test(sub)?"classical":/rom/i.test(sub)?"romantic":"classical";if(/pop909/i.test(sub))pop(p);else if(fs.statSync(p).isDirectory())dcml(p)}
if(PART){for(const k in keys)if(keys[k].pieces<3)delete keys[k];fs.writeFileSync(PART,JSON.stringify({count,keys}));console.log("\npart",PART,count.pieces,"pieces",Object.keys(keys).length,"shapes",Math.round((Date.now()-t0)/1000),"s");process.exit(0)}
const ALL=args.includes("--all"),MIN=+(opt("--min")||20),TOP=ALL?1e9:+(opt("--top")||30),out={built:new Date().toISOString().slice(0,10),pieces:count.by,styles:{}};
const NN=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],nn=x=>NN[((x%12)+12)%12]+(x>=12?"'".repeat(Math.floor(x/12)):x<0?",".repeat(Math.ceil(-x/12)):"");
const spell=ch=>(ch||"").replace(/\[([^\]]*)\]/g,(m,a)=>a.split(" ").map(Number).map(nn).join("+")).split(" ").map(t=>/^-?\d+$/.test(t)?nn(+t):t).join(" ");
const parse=k=>{const[hand,...rest]=k.split("|");const toks=k.slice(2).split(" ").map(t=>t.split("|"));return{hand,toks}};
for(const style of Object.keys(count.by)){const min=ALL?MIN:Math.min(MIN,Math.ceil(count.by[style]*.25));
  let L=Object.entries(keys).filter(([k,g])=>k.startsWith(style+"\u0002")&&g.pieces>=min).map(([k,g])=>({k:k.split("\u0002")[1],...g}));
  /* the longest shapes: a shorter one goes when a longer one containing it is in at least 95% as many pieces (nearly always together) */
  const by=new Map(L.map(x=>[x.k,x]));const inner=k=>{const[h,...r]=[k.slice(0,1),...k.slice(2).split(" ")];return r};
  for(const x of L){const t=inner(x.k);if(t.length<4)continue;for(const cut of[t.slice(1),t.slice(0,-1)]){const head=cut[0];const kk=x.k[0]+"|"+["·"+head.slice(head.indexOf("|")),...cut.slice(1)].join(" ");const y=by.get(kk);if(y&&x.pieces>=.95*y.pieces)y.drop=true}}
  /* rotations of one cycle (same notes started at another point) are one figure: keep the one in most pieces */
  L=L.filter(x=>ALL||!x.drop).sort((a,b)=>b.pieces-a.pieces||b.k.length-a.k.length);const rot=new Set(),keep=[];
  for(const x of L){const ex=x.ex.split(" ");if(rot.has(x.k[0]+"|"+x.ex))continue;keep.push(x);
    const n=ex.length;for(let r=1;r<n;r++){const sh=[...ex.slice(r),...ex.slice(0,r)];rot.add(x.k[0]+"|"+sh.join(" "))}}
  const fam=x=>{const ev=x.ex.split(/ (?![^\[]*\])/),pit=ev.map(e=>e.startsWith("[")?null:+e),block=ev.every(e=>e.startsWith("[")),fast=/fast/.test(x.k);
    const d=pit.slice(1).map((v,i)=>v!=null&&pit[i]!=null?v-pit[i]:null);
    if(block)return new Set(ev).size===1?"Block chord › repeated":"Block chord";
    if(pit.every(v=>v!=null)&&new Set(pit).size===1)return"Repeated note";
    if(fast&&d.every(v=>v!=null&&Math.abs(v)<=2)&&d.every((v,i)=>!i||Math.sign(v)===-Math.sign(d[i-1])))return"Trill";
    const plain=!/[of]-?\d/.test(x.k.replace(/^[RL]\|/,"").split(" ").map(t=>t.split("|")[0]).join(" "));
    if(d.every(v=>v!=null&&Math.abs(v)>=1&&Math.abs(v)<=2)&&(d.every(v=>v>0)||d.every(v=>v<0)))return"Scale run › "+(d[0]>0?"up":"down");
    if(!plain)return"Line";
    if(d.every(v=>v!=null&&v>0))return"Arpeggio › up";if(d.every(v=>v!=null&&v<0))return"Arpeggio › down";
    const s=x.k.slice(2).split(" ").map(t=>t.split("|")[0]);if(/^· 2 -1 1/.test(s.join(" "))&&ev.length>=4)return"Broken chord › Alberti";
    return ev.some(e=>e.startsWith("["))?"Broken chord (with chords)":"Broken chord"};
  const rows=keep.slice(0,TOP).map(x=>{const t=x.k.slice(2).split(" ").map(z=>z.split("|"));return{hand:x.k[0],family:fam(x),slots:t.map(z=>z[0]).join(" "),rhythm:t.map(z=>z[1]).join(" "),spelled:spell(x.ex),notes:t.length,beats:Math.round(t.reduce((a,z)=>a+(beatsOf(z[1])||0),0)*100)/100,inside:!!x.drop,...(x.hm?{hm:x.hm}:{}),pieces:x.pieces,share:Math.round(x.pieces/count.by[style]*100)}});
  out.styles[style]={pieces:count.by[style],min,rows}}
fs.mkdirSync(path.join(ROOT,"tools","out"),{recursive:true});fs.writeFileSync(path.join(ROOT,"tools","out",(PITCH?"pitch-":"")+(ALL?"shape-all.json":"shape-candidates.json")),ALL?JSON.stringify(out):JSON.stringify(out,null,1));
console.log(JSON.stringify(count.by),Math.round((Date.now()-t0)/1000)+" s")
