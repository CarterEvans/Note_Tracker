/* ---- Line figures: playing shaped by its own line, not by the chord (Carter 2026-12-18: "similarly to how we create figures for
   chords, we should create figures for other types of play like a scale run, bass line") ----
   Built only for kinds the app can already read:
     scale run, melody line, trill, tremolo, repeated note  = the pieces finder's pieces (pieces.js), one figure per piece,
       cut at the piece's own edges (they may cross chord changes);
     walking bass = the left hand's lowest notes stepping (1-2 semitones, one direction, 3+ notes, each within a beat of the
       next), from its first note to the note it lands on.
   SAME FIGURE = same kind + the same steps counted in the scale of the key (C D E F = G A B C = up 1 1 1) + the same rhythm,
   starting on any note. A note outside the key counts half a step. Each place keeps its notes and the chords under it.
   lineFigures.analyse(notes, {pieces, time, keyPc, chords}) -> {groups:[{id, hand, kind, key, label, places:[{a,b,notes,chords,rhythm}]}]} */
const lineFigures=(()=>{
  const SET={BASS_MIN:3,BASS_GAP:1,SAME:40};
  const KINDS={scale:"Scale run",line:"Melody line",trill:"Trill",tremolo:"Tremolo",repeated:"Repeated note",walk:"Walking bass"};
  const MAJ=[0,2,4,5,7,9,11];
  /* a key's scale position: C=0 D=1 … B=6 per octave; a note outside the key sits half way */
  const posOf=(m,k)=>{const r=((m-k)%12+12)%12,o=Math.floor((m-k-r)/12),i=MAJ.indexOf(r);return o*7+(i>=0?i:MAJ.findIndex(x=>x>r)-0.5)};
  const stepsOf=(ms,k)=>ms.slice(1).map((m,i)=>k==null?m-ms[i]:posOf(m,k)-posOf(ms[i],k));
  const fmt=s=>s.map(x=>(x>0?"+":"")+x).join(" ");
  const dirWord=s=>{const u=s.filter(x=>x>0).length,d=s.filter(x=>x<0).length;return u&&!d?"up":d&&!u?"down":u||d?"up and down":"same note"};
  function clock(time){const B=time&&time.beats&&time.beats.length>=2?time.beats:null;
    return t=>{if(!B)return t/500;if(t<=B[0])return(t-B[0])/(B[1]-B[0]);for(let k=0;k<B.length-1;k++)if(t<B[k+1])return k+(t-B[k])/(B[k+1]-B[k]);const n=B.length-1;return n+(t-B[n])/(B[n]-B[n-1])}}
  /* the left hand's walking bass runs */
  function walks(notes,q){const L=(notes||[]).filter(n=>n.left===1||n.left===true).sort((a,b)=>a.t-b.t),on=[];
    for(const n of L){const o=on[on.length-1];if(o&&n.t-o.t<SET.SAME){if(n.midi<o.midi){o.midi=n.midi;o.dur=n.dur}}else on.push({t:n.t,midi:n.midi,dur:n.dur})}
    const st=(x,y)=>{const d=y.midi-x.midi;return Math.abs(d)>=1&&Math.abs(d)<=2&&q(y.t)-q(x.t)<=SET.BASS_GAP+1e-6?Math.sign(d):0},out=[];
    for(let i=0;i<on.length-1;){const d=st(on[i],on[i+1]);if(!d){i++;continue}let j=i+1;while(j+1<on.length&&st(on[j],on[j+1])===d)j++;
      if(j-i+1>=SET.BASS_MIN)out.push(on.slice(i,j+1));i=j}
    return out}
  function analyse(notes,opt={}){const q=clock(opt.time),k=opt.keyPc!=null?opt.keyPc:null,chords=opt.chords||[],groups=new Map(),out=[];
    const under=(a,b)=>{const c=chords.filter(c=>c.e>a&&c.t<b).map(c=>c.name);return c.filter((x,i)=>x!==c[i-1])};
    const add=(hand,kind,ms,rhythm,a,b,extra)=>{const s=stepsOf(ms,k),key=hand+"|"+kind+"|"+fmt(s)+"|"+rhythm;
      if(!groups.has(key)){const g={id:out.length,hand,kind,key,steps:s,label:KINDS[kind]+", "+ms.length+" notes "+dirWord(s)+(extra||""),places:[]};groups.set(key,g);out.push(g)}
      groups.get(key).places.push({a,b,notes:ms,chords:under(a,b),rhythm})};
    for(const H of["R","L"])for(const p of(opt.pieces&&opt.pieces[H])||[]){if(!KINDS[p.kind]||p.kind==="walk")continue;
      const ms=(p.notes||[]).map(x=>Array.isArray(x)?Math.max(...x):x);if(ms.length<2)continue;
      add(H,p.kind,ms,p.rhythm||"",p.t,p.to,"")}
    for(const w of walks(notes,q)){const p0=q(w[0].t),r=w.map(n=>Math.round((q(n.t)-p0)*4)/4).join(" ");
      add("L","walk",w.map(n=>n.midi),r,w[0].t,w[w.length-1].t+1," into the next chord")}
    return{groups:out}}
  return{SET,KINDS,analyse,walks,stepsOf};
})();
window.lineFigures=lineFigures;
