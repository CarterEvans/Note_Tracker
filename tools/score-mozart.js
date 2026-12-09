/* Score our chord reading against the expert chord labels of the DCML Mozart piano sonatas (Carter, 2026-12-09).
   For every 8th-note moment that has a label, does our chord have the same root? Also counts chords per bar (ours vs theirs).
   Usage: node tools/score-mozart.js <mozart_piano_sonatas dir> [--set key=value ...] [--max N]
   e.g. --set passWeight=1 to switch the half-weight rule off. Settings go into chordRead.TALLY. */
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.join(__dirname,".."),args=process.argv.slice(2),DIR=args[0]||"/tmp/corp/mozart_piano_sonatas";
const win={console};win.window=win;vm.createContext(win);
for(const f of["roll.js","tonal-chord.js","chord-read.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),win,{filename:f});
const{chordRead}=win;
args.forEach((a,i)=>{if(a==="--set"){const[k,v]=args[i+1].split("=");chordRead.TALLY[k]=v==="true"?true:v==="false"?false:+v}});
const MAX=args.includes("--max")?+args[args.indexOf("--max")+1]:1e9;
const ourTones=c=>{const ty=chordRead.TYPES&&Object.values(chordRead.TYPES).find(t=>t.sym===c.type);return ty&&ty.tones?ty.tones.map(t=>(c.rootPc+t.iv+120)%12):[c.rootPc]};
const tsv=f=>{const L=fs.readFileSync(f,"utf8").split(/\r?\n/).filter(Boolean),H=L[0].split("\t");return L.slice(1).map(l=>{const c=l.split("\t"),o={};H.forEach((h,i)=>o[h]=c[i]);return o})};
const frac=s=>{if(s==null||s==="")return NaN;const m=String(s).split("/");return m.length>1?+m[0]/+m[1]:+s};
const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11},MAJ={I:0,II:2,III:4,IV:5,V:7,VI:9,VII:11},MIN={I:0,II:2,III:3,IV:5,V:7,VI:8,VII:10};
const keyPc=k=>{let p=PC[k[0].toUpperCase()];for(const c of k.slice(1))p+=c==="#"?1:c==="b"?-1:0;return{t:(p+12)%12,m:k[0]===k[0].toLowerCase()}};
const rel=(num,t,m)=>{for(const p of num.split("/").reverse()){const acc=(p.match(/#/g)||[]).length-(p.match(/b/g)||[]).length,r=p.replace(/[#b]/g,"");t=(t+(m?MIN:MAJ)[r.toUpperCase()]+acc+24)%12;m=r===r.toLowerCase()}return{t,m}};
const miss={};const why={"same root":0,"no chord read":0,"our root is another tone of their chord":0,"our chord holds their root":0,"other":0};let tot=0,hit=0,ours=0,theirs=0,pieces=0;const per=[];
for(const f of fs.readdirSync(path.join(DIR,"notes")).filter(f=>f.endsWith(".notes.tsv")).sort()){if(pieces>=MAX)break;const id=f.replace(".notes.tsv","");
  const rows=tsv(path.join(DIR,"notes",f)),H=tsv(path.join(DIR,"harmonies",id+".harmonies.tsv"));
  const notes=[];for(const r of rows){if(r.gracenote)continue;const q=frac(r.quarterbeats),d=frac(r.duration_qb);if(!isFinite(q)||!isFinite(d)||r.tied==="-1"||r.tied==="0")continue;notes.push({t:q*500,midi:+r.midi,dur:Math.max(30,d*500),v:64,left:+r.staff>=2?1:0})}
  notes.sort((a,b)=>a.t-b.t);if(!notes.length)continue;const end=notes[notes.length-1].t+notes[notes.length-1].dur;
  const sig=rows[0].timesig||"4/4",beats=[];for(let t=0;t<=end+500;t+=500)beats.push(t);
  const time={beats,meter:sig==="6/8"?2:+sig.split("/")[0]||4,sig,pickup:0,bpm:120};
  const lab=[];for(const r of H){const q=frac(r.quarterbeats),d=frac(r.duration_qb);if(!isFinite(q)||!isFinite(d)||!r.chord_tones||!r.globalkey)continue;
    let k;try{const g=keyPc(r.globalkey);k=rel(r.localkey||"I",g.t,g.m)}catch(e){continue}if(!isFinite(+r.root))continue;
    lab.push({a:q*500,b:(q+d)*500,root:(k.t+((+r.root*7)%12)+24)%12,tones:r.chord_tones.split(",").map(x=>(k.t+((+x*7)%12)+24)%12)})}
  const g=keyPc(H.find(r=>r.globalkey).globalkey);
  let h;try{h=chordRead.analyse(notes,[],{time,keyPc:g.m?(g.t+3)%12:g.t})}catch(e){console.warn(id,e.message);continue}
  const cs=(h.chords||[]).slice().sort((a,b)=>a.t-b.t),at=t=>{let lo=0,hi=cs.length-1,r=null;while(lo<=hi){const m=(lo+hi)>>1;if(cs[m].t<=t){r=cs[m];lo=m+1}else hi=m-1}return r&&t<r.e?r:null};
  let pt=0,ph=0;for(const L of lab)for(let t=L.a+125;t<L.b;t+=250){const c=at(t);pt++;if(c&&c.rootPc!==L.root){const iv=(c.rootPc-L.root+12)%12;miss[iv]=(miss[iv]||0)+1}if(c&&c.rootPc===L.root){ph++;why["same root"]++}else if(!c)why["no chord read"]++;else if(L.tones.includes(c.rootPc))why["our root is another tone of their chord"]++;else if((c.readings||[]).length&&0)why.other++;else why[ourTones(c).includes(L.root)?"our chord holds their root":"other"]++}
  tot+=pt;hit+=ph;ours+=cs.length;theirs+=lab.length;pieces++;per.push([id,Math.round(100*ph/pt),cs.length,lab.length]);process.stderr.write(".")}
console.log(JSON.stringify({settings:{passWeight:chordRead.TALLY.passWeight},pieces,rootMatch:Math.round(1000*hit/tot)/10,ourChords:ours,theirChords:theirs,why:Object.fromEntries(Object.entries(why).map(([k,v])=>[k,Math.round(1000*v/tot)/10])),missByInterval:Object.fromEntries(Object.entries(miss).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[["same","b2","2","b3","3","4","#4","5","b6","6","b7","7"][k]+" above theirs",Math.round(1000*v/tot)/10])),worst:per.sort((a,b)=>a[1]-b[1]).slice(0,5)}));
