/* Block chords, progressions and progression figures across the corpus (Carter, 2026-12-08): the passes the sub-shape
   list missed. Per piece and style, counted once per piece when the thing repeats inside the piece:
   - block chords: voicing type (bottom chord tone = inversion, top chord tone, close/open, size) + note length, any chord
   - progressions: 2-4 main chords in a row as roman numerals (the chord in force, from chord-read.js) + beats each
   - progression figures: a figure's progression + chord lengths + form + rhythm (figures.js layers), per hand
   Also checks how arpeggios are read: how many chords chord-read finds inside one cycle of an arpeggio/broken-chord figure.
   Usage: node tools/mine-progs.js <corpus> --shard k/n --part f.json; node tools/mine-progs.js --merge parts... [--min 20 --top 30] */
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.join(__dirname,".."),args=process.argv.slice(2),DIR=args[0]||"/tmp/corp";
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null},MAX=+(opt("--max")||1e9),PIJ=opt("--pijama"),PART=opt("--part"),SH=(opt("--shard")||"0/1").split("/").map(Number);
let seq=0;const mine=()=>(seq++%SH[1])===SH[0];
const win={console};win.window=win;vm.createContext(win);
for(const f of["tonal-chord.js","figure-background.js","roll.js","chord-read.js","figures.js","pieces.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const {chordRead,figures}=win;
const PCS={C:0,"B#":0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,Fb:4,F:5,"E#":5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11,Cb:11};
const K={},count={pieces:0,notes:0,by:{}},arp={};let STYLE="classical";
const put=(style,kind,key,ex)=>{const k=style+"\u0002"+kind+"\u0002"+key;const g=K[k]||(K[k]={pieces:0,ex});g.pieces++;if(ex&&ex.len&&kind==="prog"){g.lens=g.lens||{};g.lens[ex.len]=(g.lens[ex.len]||0)+1}};
const DEG=d=>({1:"root",3:"3rd",5:"5th",7:"7th",9:"9th"})[d]||d;
function add(style,notes,time,keyPc){if(notes.length<20)return;style=style==="classical"?STYLE:style;let h,T,res;
  try{h=chordRead.analyse(notes,[],{time,keyPc});T=figures.tokensOf(notes,{time,harmony:h,both:true});res=figures.analyse(notes,{time,harmony:h,bpm:time&&time.bpm,keyPc:h?h.key:keyPc})}catch(e){console.warn("skip",e.message);return}
  const seen=new Map(),mark=(kind,key,ex)=>{const k=kind+"\u0002"+key;const c=(seen.get(k)||{n:0,ex});c.n++;seen.set(k,c)};
  /* numeral only: quality marks (7, sus4, add9, maj7, o, +) dropped so I and Imaj7 count together */
  const base=rn=>{const m=String(rn||"").match(/^[b#\u266d\u266f]*(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)/);return m?m[0]:null};
  /* 1. block chords (3+ keys struck together) by voicing type + note length, 2 in a row of the same type */
  for(const hand of["R","L"]){const E=T.events[hand]||[];const vt=e=>{if(e.size<3||!e.chord)return null;const ms=e.ms,deg=m=>{const k=e.chord.tones.indexOf(m%12);return k<0?"x":e.chord.degs[k]};
      const lo=deg(ms[0]),hi=deg(ms[ms.length-1]),span=ms[ms.length-1]-ms[0];if(lo==="x"||hi==="x")return null;
      return{key:hand+"|bottom "+DEG(lo)+"|top "+DEG(hi)+"|"+(span<=12?"close":"open")+(ms[ms.length-1]%12===ms[0]%12?"|octave":"")+"|"+e.val,ex:{root:e.chord.root,ms,len:e.val}}};
    for(let i=0;i+2<=E.length;i++){const a=vt(E[i]),b=vt(E[i+1]);if(a&&b&&a.key===b.key)mark("block",a.key,a.ex)}}
  /* 2. progressions: main chords in a row as numerals (2-4 chords); chord lengths kept as the commonest example */
  const H=(h&&h.chords||[]).filter(c=>c.kind==="main"&&base(c.roman)),beat=x=>{if(!time||!time.beats)return null;const B=time.beats;let k=0;while(k+1<B.length&&B[k+1]<=x)k++;const q=B[k+1]?B[k+1]-B[k]:500;return k+(x-B[k])/q};
  const rows=[];for(const c of H){const rn=base(c.roman);if(rows.length&&rows[rows.length-1].rn===rn)continue;rows.push({rn,t:c.t})}
  rows.forEach((r,i)=>{const nx=rows[i+1];r.len=nx&&time?Math.round((beat(nx.t)-beat(r.t))*2)/2:null});
  for(let L=2;L<=4;L++)for(let i=0;i+L<=rows.length;i++){const w=rows.slice(i,i+L);if(w.some(x=>x.len!=null&&x.len>8))continue;
    mark("prog",w.map(x=>x.rn).join(" \u2013 "),{len:w.map(x=>x.len).join(" ")})}
  /* 3. progression figures: figure shape + the chord loop it runs over (shortest repeating unit, 1-4 chords) */
  for(const f of res.figures||[]){const fam=figures.familyOf({name:f.name,form:f.form,cell:f.cell,known:null}).label;
    const evs=(T.events[f.hand]||[]).filter(e=>e.t>=f.cyc.from-5&&e.t<f.cyc.to-5),all=(T.events[f.hand]||[]).filter(e=>e.t>=f.from-5&&e.t<f.to-5);
    const seq=[];for(const e of all){const r=e.chord&&e.chord.kind==="main"&&base(e.chord.rn);if(r&&seq[seq.length-1]!==r)seq.push(r)}
    const inCyc=new Set(evs.map(e=>e.chord&&e.chord.i)).size,shape=f.hand+"|"+fam+"|"+(f.cell.slots||f.cell.chrom)+"|"+(f.cell.rhythm||"").replace(/@\S+/g,"")+"|"+(inCyc>1?inCyc+" chords per cycle":"1 chord per cycle");
    const ex={root:(evs[0]&&evs[0].chord?evs[0].chord.root:0),ev:evs.map(e=>({ms:e.ms,val:e.val}))},got=new Map();
    const chordy=!/^(Line|Scale run|Trill|Tremolo|Repeated)/.test(fam);
    for(let L=2;L<=4;L++)for(let i=0;i+L<=seq.length;i++){const w=seq.slice(i,i+L).join(" \u2013 ");got.set(w,(got.get(w)||0)+1)}
    /* the example is the whole stretch over the progression (Carter, 2026-12-16: show every chord, not one cycle): the
       events from the first chord of the run's first time through to the end of its last chord, chord names kept */
    const groups=[];for(const e of all){const r=e.chord&&e.chord.kind==="main"&&base(e.chord.rn);const g=groups[groups.length-1];if(r&&(!g||g.rn!==r))groups.push({rn:r,root:e.chord.root,ev:[e]});else if(g)g.ev.push(e)}
    const spanEx=w=>{const R=w.split(" \u2013 ");for(let i=0;i+R.length<=groups.length;i++)if(R.every((r,j)=>groups[i+j].rn===r)){const G=groups.slice(i,i+R.length),ev=[];
        for(const g of G)for(const e of g.ev){if(ev.length>=48)break;ev.push({ms:e.ms,val:e.val,c:g===G[0]||e!==g.ev[0]?undefined:g.rn})}return{root:G[0].root,ev,chords:G.map(g=>({rn:g.rn,n:g.ev.length}))}}return ex};
    if(chordy)for(const[w,n]of got)if(n>=2)mark("pfig",w+"|"+shape,spanEx(w));
    /* arpeggio check: chords read inside one cycle of a broken-chord / arpeggio figure */
    if(/^(Arpeggio|Broken chord)/.test(fam)&&f.cell&&f.cell.chrom&&!/\[/.test(f.cell.chrom)){const a=arp[style]||(arp[style]={cycles:0,one:0,hist:{}});a.cycles++;if(inCyc<=1)a.one++;a.hist[inCyc]=(a.hist[inCyc]||0)+1}}
  for(const[k,c]of seen)if(c.n>=2||k.startsWith("pfig")){const[kind,key]=k.split("\u0002");put(style,kind,key,c.ex)}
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
if(args[0]==="--merge"){for(const f of args.slice(1).filter(a=>a.endsWith(".json"))){const o=JSON.parse(fs.readFileSync(f,"utf8"));count.pieces+=o.count.pieces;for(const[s,n]of Object.entries(o.count.by))count.by[s]=(count.by[s]||0)+n;
    for(const[k,g]of Object.entries(o.K)){if(!K[k])K[k]=g;else{K[k].pieces+=g.pieces;if(g.lens){const L=K[k].lens=K[k].lens||{};for(const x in g.lens)L[x]=(L[x]||0)+g.lens[x]}}}for(const[s,a]of Object.entries(o.arp)){const A=arp[s]||(arp[s]={cycles:0,one:0,hist:{}});A.cycles+=a.cycles;A.one+=a.one;for(const n in a.hist)A.hist[n]=(A.hist[n]||0)+a.hist[n]}}}
else for(const sub of fs.readdirSync(DIR)){const p=path.join(DIR,sub);STYLE=/mozart/i.test(sub)?"classical":/rom/i.test(sub)?"romantic":"classical";if(/pop909/i.test(sub))pop(p);else if(fs.statSync(p).isDirectory())dcml(p)}
if(PART){const PR=+(process.env.PRUNE||3);for(const k in K)if(K[k].pieces<PR)delete K[k];fs.writeFileSync(PART,JSON.stringify({count,K,arp}));console.log("\npart",PART,count.pieces,"pieces",Object.keys(K).length,"keys",Math.round((Date.now()-t0)/1000),"s");process.exit(0)}
const ALL=args.includes("--all"),MIN=+(opt("--min")||20),TOP=ALL?1e9:+(opt("--top")||30),out={built:new Date().toISOString().slice(0,10),pieces:count.by,arp,styles:{}};
for(const style of Object.keys(count.by)){const min=ALL?MIN:Math.min(MIN,Math.ceil(count.by[style]*.25)),st=out.styles[style]={pieces:count.by[style],min};
  for(const kind of["block","prog","pfig"]){let L=Object.entries(K).filter(([k,g])=>k.startsWith(style+"\u0002"+kind+"\u0002")&&g.pieces>=min).map(([k,g])=>({key:k.split("\u0002")[2],pieces:g.pieces,share:Math.round(g.pieces/count.by[style]*100),ex:g.ex}));
    /* progressions: a shorter one goes when a longer one containing it is in nearly as many pieces; rotations of a loop are one */
    if(kind==="prog"){const by=new Map(L.map(x=>[x.key,x]));for(const x of L){const R=x.key.split(" \u2013 ");if(R.length<3)continue;
        for(const[a,b]of[[1,R.length],[0,R.length-1]]){const y=by.get(R.slice(a,b).join(" \u2013 "));if(y&&x.pieces>=.95*y.pieces)y.drop=true}}
      const rot=new Set();L=L.filter(x=>!x.drop).sort((a,b)=>b.pieces-a.pieces).filter(x=>{const R=x.key.split(" \u2013 ");if(rot.has(x.key))return false;for(let k=1;k<R.length;k++)rot.add([...R.slice(k),...R.slice(0,k)].join(" \u2013 "));return true});
      for(const x of L){const g=K[style+"\u0002prog\u0002"+x.key];x.lens=Object.entries(g.lens||{}).filter(([l])=>!/null/.test(l)).sort((a,b)=>b[1]-a[1]).slice(0,3)}}
    /* progression figures: a cell that is a shorter cell played twice ("0 0 · q q" = "0 · q") is the same figure; at most 3 figures per chord run */
    if(kind==="pfig"){const unit=k=>{const P=k.split("|"),sl=P[3].split(" "),rh=P[4].split(" ");for(let p=1;p<sl.length;p++){if(sl.length%p)continue;if(sl.every((x,i)=>x===sl[i%p])&&rh.every((x,i)=>x===rh[i%p])){P[3]=sl.slice(0,p).join(" ");P[4]=rh.slice(0,p).join(" ");break}}return P.join("|")};
      const best=new Map();for(const x of L.sort((a,b)=>b.pieces-a.pieces)){const u=unit(x.key);if(!best.has(u))best.set(u,{...x,key:u})}
      const per={};L=[...best.values()].filter(x=>{const pr=x.key.split("|")[0];per[pr]=(per[pr]||0)+1;return ALL||per[pr]<=3})}
    st[kind]=L.sort((a,b)=>b.pieces-a.pieces).slice(0,TOP)}}
fs.mkdirSync(path.join(ROOT,"tools","out"),{recursive:true});fs.writeFileSync(path.join(ROOT,"tools","out",ALL?"prog-all.json":"prog-candidates.json"),ALL?JSON.stringify(out):JSON.stringify(out,null,1));
console.log(JSON.stringify(count.by),JSON.stringify(arp),Math.round((Date.now()-t0)/1000)+" s")
