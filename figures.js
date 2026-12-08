/* ---- Figures: patterns of play (Carter's spec "Free play: what gets measured and recorded", decided 2026-12-08) ----
   Runs once a piece is over, after the chords (chord-read.js). Each hand's playing is read note by note; every note (a
   "cell", keys struck together in one hand count as one) is measured many ways (Conklin's multiple viewpoints):
     key(s), semitones from the previous note, chord slot (the note's place on the chord-tone ladder of the chord in force,
     or the nearest slot ± semitones), scale degree, direction, rhythm unit + place in the beat ("fast" under FAST ms),
     how long it's held, velocity, hand, which notes sound with it.
   A pattern is a run of cells that repeats in a LINKED reading: chord slot + rhythm, semitones + rhythm, or
   direction + rhythm (velocity, hand and length held only describe a pattern). At least MIN_NOTES notes, at least
   MIN_REPEATS times in the piece (overlapping repeats count, so one straight sweep counts), maximal patterns only.
   Each hand is then split into stretches, each labelled with its pattern of play: the cell (the smallest unit the hand
   repeats) stored chromatic (semitones from its first note + the chord tone it starts on), its chord reading
   ("0 2 1 2" = Alberti), rhythm units, how many times it repeats, the span, a name when one is known, and a short
   texture summary (Couturier, Bigo & Levé 2022: melody / harmony / static layer; together, parallel, oscillating,
   scale, sustained).
   Not here yet: the background check against the Bach chorales across all playing; Known figures (next step). */
const figures=(()=>{
  /* starting values (values doc) */
  const SET={FAST:120,MIN_NOTES:3,MIN_REPEATS:2,MAX_LEN:32,SAME:50};
  const PCN=["C","D♭","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],MAJ=[0,2,4,5,7,9,11];
  const DEGN={0:"1",1:"♭2",2:"2",3:"♭3",4:"3",5:"4",6:"♯4",7:"5",8:"♭6",9:"6",10:"♭7",11:"7"};
  const VALS=[[4,"w"],[3,"h."],[2,"h"],[1.5,"q."],[1,"q"],[.75,"e."],[2/3,"q3"],[.5,"e"],[1/3,"e3"],[.25,"s"]];
  const valOf=b=>{const[v,n]=VALS.reduce((a,x)=>Math.abs(x[0]-b)<Math.abs(a[0]-b)?x:a);return Math.abs(v-b)<=Math.max(.08,v*.2)?n:"~"};
  const SIX=[[0,"1"],[.25,"e"],[.5,"&"],[.75,"a"]],TRI=[[0,"1"],[1/3,"la"],[2/3,"li"]];
  const placeOf=f=>{const near=g=>g.reduce((a,x)=>Math.abs(x[0]-f)<Math.abs(a[0]-f)?x:a);const s=near(SIX),t=near(TRI);return Math.abs(t[0]-f)+.02<Math.abs(s[0]-f)?t[1]:Math.abs(s[0]-f)<=.1||f>.9?(f>.9?"1":s[1]):"~"};
  const sgn=x=>x>0?"+":x<0?"−":"0";
  /* ---------------- each hand's cells ---------------- */
  function cellsOf(notes,hand,ctx){const ns=notes.filter(n=>(n.left?1:0)===hand).sort((a,b)=>a.t-b.t||a.midi-b.midi),G=[];
    for(const n of ns){const g=G[G.length-1];if(g&&n.t-g.last<=SET.SAME&&n.t-g.t<=SET.SAME*3){g.ns.push(n);g.last=n.t}else G.push({t:n.t,last:n.t,ns:[n]})}
    return G.map((g,i)=>{const ms=g.ns.map(n=>n.midi).sort((a,b)=>a-b),main=hand?ms[0]:ms[ms.length-1],dur=Math.max(...g.ns.map(n=>n.dur||0)),nx=G[i+1];
      const ioi=nx?nx.t-g.t:dur||ctx.beatAt(g.t);const beat=ctx.beatAt(g.t),pos=ctx.posAt(g.t);
      const rhy=ioi<SET.FAST?"fast":valOf(ioi/beat)+"@"+placeOf(((pos%1)+1)%1);
      const ch=ctx.chordAt(g.t),key=ctx.key;
      return{t:Math.round(g.t),ms,main,size:new Set(ms.map(m=>m%12)).size,dur:Math.round(dur),ioi:Math.round(ioi),v:Math.max(...g.ns.map(n=>n.v||0)),hand:hand?"L":"R",rhy,
        deg:key!=null?DEGN[((main-key)%12+12)%12]:null,chord:ch,with:ctx.sounding(g.t,g.ns).map(m=>m)}})}
  /* the chord-tone ladder of a chord: the nearest slot of a key and how far off it is ("2", or "1−1" = a half step below slot 1) */
  function slotOf(m,ch){if(!ch)return null;const tones=ch.tones;let best=null;for(let d=0;d<=6&&!best;d++)for(const s of[-1,1]){const k=m+d*s;if(tones.includes(((k%12)+12)%12)){best={k,off:m-k};break}}
    if(!best)return null;let slot=0;for(let x=21;x<best.k;x++)if(tones.includes(x%12))slot++;return{slot,off:best.off}}
  const slotTxt=(s,base)=>s?String(s.slot-base)+(s.off?(s.off>0?"+":"−")+Math.abs(s.off):""):"?";
  /* the linked readings, one token per cell from the second on (how it got there from the previous cell + the previous cell's rhythm and size) */
  function views(C){const V={slot:[],semi:[],dir:[]};
    for(let i=1;i<C.length;i++){const a=C[i-1],b=C[i],r=a.rhy+"/"+a.size,d=b.main-a.main;
      const ch=b.chord||a.chord,sa=slotOf(a.main,ch),sb=slotOf(b.main,ch);
      V.slot.push((sa&&sb?(sb.slot-sa.slot)+(sb.off?"o"+sb.off:"")+(sa.off?"f"+sa.off:""):"?"+d)+"|"+r);
      V.semi.push(d+"|"+r);V.dir.push(sgn(d)+"|"+r)}
    return V}
  /* ---------------- finding patterns ---------------- */
  /* every run of tokens (2+ tokens = 3+ notes) that turns up MIN_REPEATS+ times (overlaps allowed), only the maximal ones:
     a pattern is dropped when one a token longer has as many repeats at the same places */
  function repeats(T){const n=T.length,minT=SET.MIN_NOTES-1,found=[];let groups=new Map();
    for(let i=0;i+minT<=n;i++){const k=T.slice(i,i+minT).join(" ");if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)}
    let L=minT;while(groups.size&&L<=SET.MAX_LEN){const rep=[...groups].filter(([,s])=>s.length>=SET.MIN_REPEATS);if(!rep.length)break;
      for(const[k,s]of rep)found.push({L,starts:s,key:k});
      const next=new Map();for(const[,s]of rep)for(const i of s){if(i+L>=n)continue;const k=T.slice(i,i+L+1).join(" ");if(!next.has(k))next.set(k,[]);next.get(k).push(i)}
      groups=next;L++}
    const byL=new Map();for(const p of found){if(!byL.has(p.L))byL.set(p.L,[]);byL.get(p.L).push(p)}
    return found.filter(p=>{const longer=byL.get(p.L+1)||[],ss=p.starts.join(",");
      return!longer.some(q=>q.starts.length===p.starts.length&&(q.starts.join(",")===ss||q.starts.map(x=>x+1).join(",")===ss))})}
  /* the smallest unit a token run repeats (its period) */
  const periodOf=T=>{for(let p=1;p<=T.length/2;p++){let ok=true;for(let i=p;i<T.length&&ok;i++)if(T[i]!==T[i-p])ok=false;if(ok)return p}return T.length};
  /* ---------------- names over the codes ---------------- */
  function nameOf(cell,C,s,e){const ints=[];for(let i=s+1;i<=e;i++)ints.push(C[i].main-C[i-1].main);const fast=C.slice(s,e).every(c=>c.rhy==="fast");
    const abs=ints.map(Math.abs),alt=ints.every((d,i)=>!i||Math.sign(d)===-Math.sign(ints[i-1]));
    if(fast&&alt&&abs.every(d=>d>=1&&d<=2))return"trill";
    if(fast&&alt&&abs.every(d=>d>=3))return abs.every(d=>d===12)?"octave tremolo":"tremolo";
    if(abs.every(d=>d===0))return C[s].size>=3?"repeated chord stabs":C[s].size===2?"repeated double notes":"repeated note";
    if(cell.slots==="0 2 1 2")return"Alberti bass";
    if(C.slice(s,e+1).every(c=>c.size>=3))return"chord stabs";
    if(C.slice(s,e+1).every(c=>c.size===1&&c.ms.length===2&&c.ms[1]-c.ms[0]===12))return"octaves";
    if(abs.every(d=>d>=1&&d<=2)&&(ints.every(d=>d>0)||ints.every(d=>d<0)))return"scale run "+(ints[0]>0?"up":"down");
    if(C.slice(s,e+1).every(c=>c.size===1)&&abs.every(d=>d>=3&&d<=12)){if(ints.every(d=>d>0))return"arpeggio up";if(ints.every(d=>d<0))return"arpeggio down";return"broken chord"}
    return null}
  /* texture summary of a stretch: its layer and how it moves */
  function textureOf(C,s,e,other){const seg=C.slice(s,e+1),chords=seg.filter(c=>c.size>=2).length,ints=[];for(let i=s+1;i<=e;i++)ints.push(C[i].main-C[i-1].main);
    const held=seg.filter(c=>c.dur>=c.ioi*1.5&&c.ioi>=300).length,same=ints.filter(d=>d===0).length;
    const layer=same>=ints.length*.7||held>=seg.length*.7?"static":chords>=seg.length*.6?"harmony":"melody";
    const alt=ints.length>=2&&ints.every((d,i)=>!i||Math.sign(d)===-Math.sign(ints[i-1])&&d!==0),steps=ints.length&&ints.every(d=>Math.abs(d)>=1&&Math.abs(d)<=2);
    const together=other.length&&seg.filter(c=>other.some(o=>Math.abs(o.t-c.t)<=SET.SAME)).length>=seg.length*.7;
    const par=chords>=seg.length*.6&&seg.every((c,i)=>!i||c.ms.length===seg[i-1].ms.length&&c.ms.every((m,k)=>Math.sign(m-seg[i-1].ms[k])===Math.sign(c.main-seg[i-1].main)));
    const motion=[together?"together":"",par&&ints.some(d=>d)?"parallel":"",alt?"oscillating":"",steps&&!alt?"scale":"",held>=seg.length*.5?"sustained":""].filter(Boolean);
    return{layer,motion}}
  /* ---------------- the whole piece ---------------- */
  /* notes [{t,midi,dur,v,left}], opt {time (time analysis), harmony (chordRead result), keyPc} */
  function analyse(input,opt={}){const notes=(input||[]).filter(n=>n&&n.midi!=null).map(n=>({...n}));if(notes.length<SET.MIN_NOTES)return null;
    const tm=opt.time&&opt.time.beats&&opt.time.beats.length>=2?opt.time.beats:null,P0=60000/(opt.bpm||(opt.time&&opt.time.bpm)||90);
    const idx=t=>{let lo=0,hi=tm.length-1;if(t<=tm[0])return 0;if(t>=tm[hi])return hi-1;while(hi-lo>1){const m=(lo+hi)>>1;if(tm[m]<=t)lo=m;else hi=m}return lo};
    const beatAt=t=>tm?Math.max(1,tm[Math.min(idx(t)+1,tm.length-1)]-tm[idx(t)])||P0:P0;
    const posAt=t=>{if(!tm)return(t-notes[0].t)/P0;const k=idx(t);return k+(t-tm[k])/beatAt(t)};
    const H=opt.harmony&&opt.harmony.chords||[],T=window.chordRead&&chordRead.TYPES||[];
    const chordAt=t=>{let c=null;for(const x of H){if(x.t<=t+SET.SAME)c=x;else break}if(!c)return null;const ty=T.find(y=>y.sym===c.type);return ty?{name:c.name,root:c.rootPc,tones:ty.tones.map(q=>(c.rootPc+q.iv)%12),degs:ty.tones.map(q=>q.deg)}:null};
    const sounding=(t,own)=>notes.filter(n=>!own.includes(n)&&n.t<=t+SET.SAME&&n.t+(n.dur||0)>t).map(n=>n.midi);
    const ctx={beatAt,posAt,chordAt,sounding,key:opt.keyPc??null};
    const hands={};const all={R:null,L:null};
    for(const hand of[0,1])all[hand?"L":"R"]=cellsOf(notes,hand,ctx);
    for(const h of["R","L"]){const C=all[h];if(C.length<SET.MIN_NOTES){hands[h]={cells:C.length,patterns:[],stretches:[]};continue}
      const V=views(C),pats=[];
      for(const view of["slot","semi","dir"])for(const p of repeats(V[view]))pats.push({...p,view,notes:p.L+1});
      /* one pattern per place: the most specific reading (chord slot, then semitones, then direction) of the same run */
      const seen=new Map();for(const p of pats){const k=p.L+":"+p.starts.join(",");if(!seen.has(k))seen.set(k,p)}
      const P=[...seen.values()].map(p=>{const toks=V[p.view].slice(p.starts[0],p.starts[0]+p.L),per=periodOf(toks);return{...p,period:per,cover:new Set(p.starts.flatMap(s=>Array.from({length:p.L+1},(_,k)=>s+k))).size}});
      /* stretches: each cell goes to the pattern that covers the most of the hand (then the longer, then the more specific) */
      const rank=p=>p.cover*10+({slot:3,semi:2,dir:1})[p.view]+p.notes*.001;
      const owner=new Array(C.length).fill(null);for(const p of[...P].sort((a,b)=>rank(b)-rank(a)))for(const s of p.starts)for(let k=0;k<=p.L;k++)if(owner[s+k]==null)owner[s+k]=p;
      const stretches=[];for(let i=0;i<C.length;i++){const p=owner[i],x=stretches[stretches.length-1];if(x&&x.p===p&&p)x.e=i;else stretches.push({p,s:i,e:i})}
      const other=all[h==="R"?"L":"R"];
      hands[h]={cells:C.length,patterns:P.map(p=>describe(p,C,V)).sort((a,b)=>b.cover-a.cover).slice(0,12),
        stretches:stretches.filter(x=>x.p&&x.e-x.s+1>=SET.MIN_NOTES).map(x=>{const d=describe(x.p,C,V,x.s,x.e);return{...d,from:C[x.s].t,to:C[x.e].t+C[x.e].dur,texture:textureOf(C,x.s,x.e,other)}})}}
    /* every cell's readings, kept for the matrix and later checks */
    const cells={};for(const h of["R","L"])cells[h]=all[h].map(c=>({t:c.t,ms:c.ms,rhy:c.rhy,deg:c.deg,dur:c.dur,v:c.v,size:c.size,slot:c.chord?slotTxt(slotOf(c.main,c.chord),0):null,chord:c.chord&&c.chord.name,with:c.with.length?c.with:undefined}));
    return{v:1,hands,cells,set:{...SET}}}
  /* a pattern (or one stretch of it) in words and codes */
  function describe(p,C,V,s0,e0){const s=s0??p.starts[0],per=p.period,cell=C.slice(s,per<p.L?s+per:s+p.L+1),first=C[s];
    const ch=first.chord,base=slotOf(first.main,ch),startTone=ch&&base?(base.off?"("+(base.off>0?"+":"−")+Math.abs(base.off)+") ":"")+ch.degs[ch.tones.indexOf(((first.main-base.off)%12+12)%12)]:null;
    const chrom=cell.map(c=>c.ms.length>1?"["+c.ms.map(m=>m-first.main).join(" ")+"]":String(c.main-first.main)).join(" ");
    const slots=base?cell.map(c=>slotTxt(slotOf(c.main,c.chord||ch),base.slot)).join(" "):null;
    const span=Math.max(...C.slice(s,(e0??s+p.L)+1).flatMap(c=>c.ms))-Math.min(...C.slice(s,(e0??s+p.L)+1).flatMap(c=>c.ms));
    const reps=s0!=null?Math.round((e0-s0+1)/Math.max(1,per)*10)/10:p.starts.length;
    const out={view:p.view,notes:p.notes,repeats:reps,count:p.starts.length,cover:p.cover,cell:{chrom,start:startTone,slots,rhythm:cell.map(c=>c.rhy).join(" "),rootOff:ch?((first.main-ch.root)%12+12)%12:null},span,hand:C[0].hand,code:V[p.view].slice(p.starts[0],p.starts[0]+p.L).join(" ")};
    out.name=nameOf(out.cell,C,s,e0??s+p.L);return out}
  const VIEW={slot:"chord slots",semi:"semitones",dir:"direction"};
  const stretchText=x=>(x.name?x.name+": ":"")+"cell "+x.cell.chrom+(x.cell.slots?" (slots "+x.cell.slots+(x.cell.start?", from the "+x.cell.start:"")+")":"")+" · "+x.cell.rhythm.replace(/\/\d+/g,"")+" · ×"+x.repeats+" · span "+x.span+" st · "+x.texture.layer+(x.texture.motion.length?", "+x.texture.motion.join(", "):"")+" · by "+VIEW[x.view];
  const text=f=>{if(!f)return"";return["R","L"].map(h=>{const s=f.hands[h].stretches;return s.length?(h==="R"?"RH":"LH")+": "+s.slice(0,4).map(x=>x.name||x.cell.chrom).join(" → ")+(s.length>4?" …":""):""}).filter(Boolean).join(" · ")};
  /* what is kept with the piece: the stretches (the cells can be worked out again from the kept notes) */
  const store=f=>f?{v:f.v,R:f.hands.R.stretches.map(slim),L:f.hands.L.stretches.map(slim)}:null;
  const slim=x=>({from:x.from,to:x.to,name:x.name||undefined,cell:x.cell,repeats:x.repeats,span:x.span,view:x.view,tex:x.texture});
  return{analyse,text,stretchText,store,SET,slotOf,repeats,periodOf};
})();
window.figures=figures;
