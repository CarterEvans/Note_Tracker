/* Mines piano music for candidate known figures (Carter, 2026-12-08): runs the app's own figure finding (figures.js over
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
const {chordRead,figures,pieces}=win;
/* small pieces (pieces.js, figures as slots part 1): kind + settings words per hand, counted per corpus piece */
const pcGroups={};
/* long figures by their parts (Carter, 2026-12-16: "longer figures are described with the smaller figures that make them up"):
   each whole figure found in a piece, written as the small pieces (pieces.js) inside one cycle, in order; figures with the
   same parts in the same order count as one across pieces, whatever key, chord or exact notes */
const lgGroups={};
const PCS={C:0,"B#":0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,Fb:4,F:5,"E#":5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11,Cb:11};
const groups={},count={pieces:0,notes:0,by:{}};let STYLE="classical";
/* one shape = hand + chord slots (or exact intervals when not all chord tones) + whether notes are struck together; its
   rhythms are kept under it; pieces are counted once per shape */
function add(style,notes,time,keyPc){if(notes.length<20)return;style=style==="classical"?STYLE:style;let res=null;
  try{const h=chordRead.analyse(notes,[],{time,keyPc});res=figures.analyse(notes,{time,harmony:h,bpm:time&&time.bpm,keyPc:h?h.key:keyPc});
    try{const pc=pieces.analyse(notes,{time,harmony:h,bpm:time&&time.bpm,keyPc:h?h.key:keyPc}),seenP=new Set();
      for(const hand of["R","L"])for(const x of(pc.hands[hand]||[])){const w=String(x.words||x.kind).replace(/, \d+ notes?$/,""),k=style+"|"+hand+"|"+w;
        const g=pcGroups[k]||(pcGroups[k]={style,hand,kind:x.kind,words:w,pieces:0,n:0,rh:{}});g.n++;const r=(x.rhythm||"").split(" ").slice(0,8).join(" ");g.rh[r]=(g.rh[r]||0)+1;if(!seenP.has(k)){seenP.add(k);g.pieces++}}
      const seenL=new Set();
      for(const f of res.figures||[]){if(!f.cyc)continue;const hs=f.hand==="B"?["R","L"]:[f.hand],a=f.cyc.from-5,b=f.cyc.to-5;
        const parts=hs.flatMap(hd=>(pc.hands[hd]||[]).filter(x=>x.t>=a&&x.t<b).map(x=>({t:x.t,w:(f.hand==="B"?(hd==="R"?"RH ":"LH "):"")+String(x.words||x.kind).replace(/, \d+ notes?$/,"")}))).sort((x,y)=>x.t-y.t);
        /* the same part several times in a row is written once with ×n */
        const P=[];for(const x of parts){const l=P[P.length-1];if(l&&l.w===x.w)l.n++;else P.push({w:x.w,n:1})}const pw=P.map(x=>x.w+(x.n>1?" ×"+x.n:""));
        if(parts.length<2)continue;const key=style+"|"+f.hand+"|"+pw.join(" → ");
        /* the progression under one cycle: main chords as numerals, quality dropped, repeats merged (Carter, 2026-12-16) */
        const rn=[];for(const c of(h&&h.chords||[])){if(c.kind!=="main"||c.t<a-5||c.t>=b)continue;const m=String(c.roman||"").match(/^[b#\u266d\u266f]*(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)/);if(m&&rn[rn.length-1]!==m[0])rn.push(m[0])}
        const prog=rn.length>=2?rn.slice(0,8).join(" \u2013 "):"";
        const g=lgGroups[key]||(lgGroups[key]={style,hand:f.hand,parts:pw,nparts:parts.length,pieces:0,n:0,ex:null,progs:{}});g.n++;if(prog){g.progs=g.progs||{};g.progs[prog]=(g.progs[prog]||0)+1}
        if(!g.ex){let hm=null;if(f.hand==="B"){const ns=notes.filter(n=>n.t>=a&&n.t<b).sort((x,y)=>x.t-y.t),E=[];for(const n of ns){const e=E[E.length-1];if(e&&n.t-e.last<60){e.ns.push(n);e.last=n.t}else E.push({last:n.t,ns:[n]})}
            const toks=String(f.cell.chrom).split(/ (?![^\[]*\])/);if(E.length===toks.length)hm=E.map(e=>[...new Map(e.ns.map(n=>[n.midi,n])).values()].sort((x,y)=>x.midi-y.midi).map(n=>n.left?"L":"R").join("")).join(" ")}
          g.ex={chrom:f.cell.chrom,rhythm:String(f.cell.rhythm||"").replace(/@\S+/g,""),family:figures.familyOf({name:f.name,form:f.form,cell:f.cell,known:null}).label,hm}}
        if(!seenL.has(key)){seenL.add(key);g.pieces++}}
    }catch(e){console.warn("pieces skip",e.message)}}catch(e){console.warn("skip",e.message);return}
  const pid=style+":"+(count.pieces);const seen=new Set();
  for(const f of res.figures||[]){const c=f.cell||{},sizes=(c.sizes||[]).join(","),shape=f.hand+"|"+(c.slots&&!/[+−]/.test(c.slots)?"slots "+c.slots:"chrom "+c.chrom)+"|"+sizes;
    const fam=figures.familyOf({name:f.name,form:f.form,cell:c,known:null});const k=style+"|"+shape;
    const g=groups[k]||(groups[k]={style,hand:f.hand,family:fam.family,specific:fam.specific,form:f.form,slots:c.slots,chrom:c.chrom,sizes,pieces:0,figs:0,rh:{},chance:[]});
    g.figs++;g.rh[c.rhythm]=(g.rh[c.rhythm]||0)+1;if(f.chance&&f.chance.p!=null&&g.chance.length<50)g.chance.push(f.chance.p);if(!seen.has(k)){seen.add(k);g.pieces++}}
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
    for(const[k,g]of Object.entries(o.lgGroups||{})){const G=lgGroups[k];if(!G){lgGroups[k]=g;continue}G.pieces+=g.pieces;G.n+=g.n;G.progs=G.progs||{};for(const p in g.progs||{})G.progs[p]=(G.progs[p]||0)+g.progs[p]}
    for(const[k,g]of Object.entries(o.pcGroups||{})){const G=pcGroups[k];if(!G){pcGroups[k]=g;continue}G.pieces+=g.pieces;G.n+=g.n;for(const r in g.rh)G.rh[r]=(G.rh[r]||0)+g.rh[r]}
    for(const[k,g]of Object.entries(o.groups)){const G=groups[k];if(!G){groups[k]=g;continue}G.pieces+=g.pieces;G.figs+=g.figs;for(const r in g.rh)G.rh[r]=(G.rh[r]||0)+g.rh[r];G.chance.push(...g.chance.slice(0,50-G.chance.length))}}}
else for(const sub of fs.readdirSync(DIR)){const p=path.join(DIR,sub);STYLE=/mozart/i.test(sub)?"classical":/rom/i.test(sub)?"romantic":"classical";if(/pop909/i.test(sub))pop(p);else if(fs.statSync(p).isDirectory())dcml(p)}
if(PART){fs.writeFileSync(PART,JSON.stringify({count,groups,pcGroups,lgGroups}));console.log("\npart",PART,count.pieces,"pieces",Math.round((Date.now()-t0)/1000),"s");process.exit(0)}
const MIN=+(opt("--min")||20),TOP=+(opt("--top")||30),out={built:new Date().toISOString().slice(0,10),pieces:count.by,min:MIN,styles:{}};
/* families worked out again with the current rules (a figure whose family came from its shape alone) */
for(const g of Object.values(groups))if(["Arpeggio","Broken chord","Line","Scale run"].includes(g.family)&&!/^(Alberti)/.test(g.specific||"")){const same=g.chrom&&!/\[/.test(g.chrom)&&new Set(g.chrom.split(" ")).size===1;const f=same?{family:"Repeated note",specific:""}:figures.familyOf({form:g.form,cell:{slots:g.slots,chrom:g.chrom}});g.family=f.family;g.specific=f.specific}
/* each shape spelled from C, so it can be read: "C E G E", chords as "C+E+G" */
const NN=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],nn=x=>NN[((x%12)+12)%12]+(x>=12?"'".repeat(Math.floor(x/12)):x<0?",".repeat(Math.ceil(-x/12)):"");
const spell=ch=>(ch||"").replace(/\[([^\]]*)\]/g,(m,a)=>a.split(" ").map(Number).map(nn).join("+")).split(" ").map(t=>/^-?\d+$/.test(t)?nn(+t):t).join(" ");
for(const style of Object.keys(count.by)){const min=Math.min(MIN,Math.ceil(count.by[style]*.25)),L=Object.values(groups).filter(g=>g.style===style&&g.pieces>=min);
  /* families first (most general), each family's shapes by how many pieces they're in */
  const fams={};for(const g of L)(fams[g.family]=fams[g.family]||[]).push(g);
  const rank=Object.entries(fams).map(([f,gs])=>({family:f,pieces:gs.reduce((a,g)=>a+g.pieces,0),shapes:gs.sort((a,b)=>b.pieces-a.pieces)})).sort((a,b)=>b.pieces-a.pieces);
  const flat=L.sort((a,b)=>b.pieces-a.pieces).slice(0,TOP),keep=new Set(flat);
  out.styles[style]={pieces:count.by[style],min,families:rank.map(r=>({family:r.family,pieces:r.pieces,shapes:r.shapes.filter(g=>keep.has(g)).map(g=>({hand:g.hand,spelled:spell(g.chrom),specific:g.specific,form:g.form,slots:g.slots,chrom:g.chrom,sizes:g.sizes,pieces:g.pieces,share:Math.round(g.pieces/count.by[style]*100),rhythms:Object.entries(g.rh).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r,n])=>r)}))})).filter(r=>r.shapes.length)}}
/* long figures by parts: every one with 3+ parts (even if only in one piece, so each part can show every long figure that uses it), and any in 2+ pieces */
const lgOut={built:out.built,pieces:count.by,styles:{}};
for(const style of Object.keys(count.by))lgOut.styles[style]=Object.values(lgGroups).filter(g=>g.style===style&&(g.pieces>=2||g.nparts>=3)).sort((a,b)=>b.pieces-a.pieces||b.parts.length-a.parts.length).map(g=>({hand:g.hand,parts:g.parts,nparts:g.nparts,pieces:g.pieces,share:Math.round(g.pieces/count.by[style]*100),times:g.n,family:g.ex.family,spelled:spell(g.ex.chrom),rhythm:g.ex.rhythm,hm:g.ex.hm||undefined,progs:Object.entries(g.progs||{}).sort((x,y)=>y[1]-x[1]).slice(0,3)}));
fs.mkdirSync(path.join(ROOT,"tools","out"),{recursive:true});fs.writeFileSync(path.join(ROOT,"tools","out","long-figures.json"),JSON.stringify(lgOut));
/* every whole figure (the in-piece finder's longest repeats, Carter 2026-12-16 "look through the corpus like we look through
   our piece") found in 2+ pieces of a style, any length, each with its rhythms and how many pieces use each */
const allOut={built:out.built,pieces:count.by,styles:{}};
for(const style of Object.keys(count.by))allOut.styles[style]=Object.values(groups).filter(g=>g.style===style&&g.pieces>=2).sort((a,b)=>b.pieces-a.pieces).map(g=>({hand:g.hand,family:g.family,specific:g.specific,spelled:spell(g.chrom),slots:g.slots,notes:String(g.chrom||"").split(" ").filter(Boolean).length,pieces:g.pieces,share:Math.round(g.pieces/count.by[style]*100),rhythms:Object.entries(g.rh).sort((a,b)=>b[1]-a[1]).slice(0,40).map(([r,n])=>[r.replace(/@\S+/g,""),n])}));
fs.mkdirSync(path.join(ROOT,"tools","out"),{recursive:true});fs.writeFileSync(path.join(ROOT,"tools","out","figure-all.json"),JSON.stringify(allOut));
fs.writeFileSync(path.join(ROOT,"tools","out","figure-candidates.json"),JSON.stringify(out,null,1));
/* small pieces: every kind+settings in 5+ corpus pieces, per style */
const pout={built:out.built,pieces:count.by,styles:{}};for(const style of Object.keys(count.by))pout.styles[style]=Object.values(pcGroups).filter(g=>g.style===style&&g.pieces>=5).sort((a,b)=>b.pieces-a.pieces).map(g=>({hand:g.hand,kind:g.kind,words:g.words,pieces:g.pieces,share:Math.round(g.pieces/count.by[style]*100),times:g.n,rhythms:Object.entries(g.rh).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r])=>r)}));
fs.writeFileSync(path.join(ROOT,"tools","out","pieces-candidates.json"),JSON.stringify(pout,null,1));
console.log(JSON.stringify(count.by),Math.round((Date.now()-t0)/1000)+" s")
