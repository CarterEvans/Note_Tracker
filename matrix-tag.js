/* ---- Pattern matrix part 2 (Carter, 2026-12-05): reading what you play into the matrix ----
   Notes played in Free play and Jazz improv, saved recordings and Carter created patterns are read into matrix values:
     tempo     the tempo you're playing at, found from the gaps between key presses (Free play uses it unless you untick it)
     chords    the music is cut where the harmony changes; each stretch gets its chord (root, type, degree in the key),
               and each hand its figure, inversion, spacing, inversion movement and rhythm
     links     how one chord led into the next: the chords (by degree in the key), inversions, how far the bass and the top
               moved, notes kept, and the step from the last note of one chord to the first of the next. Which chord may
               follow which comes from theory (the progressions); HOW it gets there comes from players (Carter's decision),
               so sight reading's "as players connect them" uses these
     rhythm    built from units: each note value (w h q e s, dotted, triplets) with where it lands in the beat
               (1 e & a, or the triplet places 1 la li); a rhythm that is a library or Carter created rhythm keeps its name
     melody    single-note lines: each note's role against the chord under it (chord tone, passing, neighbour, chromatic
               approach, enclosure, appoggiatura, acciaccatura, cambiata, échappée, suspension, retardation, anticipation,
               tension, blue note), the line's motion, contour, size, placement, landing and scale (Carter's list, ties
               broken by tier, modes of the same notes told apart by the chord underneath)
   Records are kept in this browser: localStorage "mxPlayed" (chords and lines) and "mxLinks" (links), both in backups.
   Their field names and values are stable, like the matrix tag, so they can be pooled with other players later. */
const matrixTag=(()=>{
  const VERSION=2,PL=window.patternLib;/* 2: bar lines on the metronome/score grid start at the first note, no rolls in written music (2026-12-17) */
  const PCN=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  const KEYPC=f=>((f*7)%12+12)%12;   /* a major key's tonic from its fifths */
  const MAJ=[0,2,4,5,7,9,11];

  /* ---------------- tempo ----------------
     the eighth-note length that turns the gaps between key presses into the simplest written lengths (the same reading
     as the Carter created patterns page): plain values cost nothing, dotted a little, sixteenths and triplets more;
     60-140 BPM is preferred */
  const LENS=[[.5,.6],[2/3,.6],[1,0],[4/3,.6],[1.5,.3],[2,0],[3,.3],[4,0],[6,.3],[8,0]];
  function detectBpm(onsets){
    const on=[...onsets].sort((a,b)=>a-b),gaps=[];for(let i=1;i<on.length;i++){const g=on[i]-on[i-1];if(g>60&&g<4000)gaps.push(g)}
    if(gaps.length<3)return null;let best=null,bc=Infinity;
    for(let bpm=40;bpm<=200;bpm++){const u=30000/bpm;let c=0;
      for(const g of gaps){const x=g/u;let m=Infinity;for(const[v,w]of LENS)m=Math.min(m,Math.abs(x-v)/v*4+w);c+=m}
      c=c/gaps.length+(bpm<60?(60-bpm)/40:bpm>140?(bpm-140)/60:0);if(c<bc-1e-9){bc=c;best=bpm}}
    return best}
  /* Free play keeps the last presses, so the tempo follows you from one phrase to the next */
  const live={on:[],bpm:null};
  const AUTO="mxAutoTempo",auto=()=>{try{return localStorage.getItem(AUTO)!=="0"}catch(e){return true}};
  function tempo(times){if(!auto())return null;live.on.push(...times);if(live.on.length>48)live.on.splice(0,live.on.length-48);
    const now=live.on[live.on.length-1];live.on=live.on.filter(t=>now-t<20000);const b=detectBpm(live.on);if(b)live.bpm=live.bpm?Math.round(live.bpm*.4+b*.6):b;return live.bpm}

  /* ---------------- rhythm units ---------------- */
  const TOK=[[8,"w"],[6,"h."],[4,"h"],[3,"q."],[2,"q"],[1.5,"e."],[4/3,"q3"],[1,"e"],[2/3,"e3"],[.5,"s"]];
  const tokOf=l=>{const[v,t]=TOK.reduce((a,b)=>Math.abs(b[0]-l)<Math.abs(a[0]-l)?b:a);return Math.abs(v-l)<=Math.max(.15,v*.15)?t:"~"};
  /* where a note lands in its beat, on whichever grid (sixteenths or triplets) fits that beat's notes better */
  const SIX=[[0,"1"],[.5,"e"],[1,"&"],[1.5,"a"]],TRI=[[0,"1"],[2/3,"la"],[4/3,"li"]];
  /* pos: start of each note in eighths from the first; returns the units and the beat phase used */
  function units(pos,lens,rests){
    /* the beat lines: the phase (first note on the beat, or on the "and") that puts the most notes on beats */
    const on=ph=>pos.filter(p=>{const x=((p-ph)%2+2)%2;return Math.min(x,2-x)<.2}).length,phase=on(1)>on(0)*1.3?1:0;
    /* a note a hair before a beat belongs to that beat */
    const beats=new Map();pos.forEach((p,i)=>{const b=Math.floor((p-phase)/2+.1);if(!beats.has(b))beats.set(b,[]);beats.get(b).push(i)});
    const where=new Array(pos.length).fill("1");
    for(const[b,ix]of beats){const off=ix.map(i=>pos[i]-phase-2*b),err=g=>off.reduce((t,x)=>t+Math.min(...g.map(([v])=>Math.abs(x-v))),0),g=err(TRI)<err(SIX)-.05?TRI:SIX;
      ix.forEach((i,k)=>{const x=off[k];where[i]=g.reduce((a,c)=>Math.abs(c[0]-x)<Math.abs(a[0]-x)?c:a)[1]})}
    const out=[];pos.forEach((p,i)=>{out.push(tokOf(lens[i])+"@"+where[i]);if(rests&&rests[i]>.4)out.push("r"+tokOf(rests[i])+"@-")});
    return{units:out,phase}}
  /* the units, and the name of the library or Carter created rhythm they are (or repeat), if any */
  function rhythm(pos,lens,rests){const u=units(pos,lens,rests),id=PL.rhythmOf(lens),r=PL.rhythm(id);return{units:u.units,name:r?r.path[r.path.length-1]:null,id:r?r.id:null}}

  /* ---------------- chords ---------------- */
  const TPL=[["maj",[0,4,7]],["min",[0,3,7]],["dim",[0,3,6]],["aug",[0,4,8]],["dom7",[0,4,7,10]],["maj7",[0,4,7,11]],["min7",[0,3,7,10]],["hdim7",[0,3,6,10]],
    ["dim7",[0,3,6,9]],["six",[0,4,7,9]],["sus4",[0,5,7]],["sus2",[0,2,7]],["add9",[0,2,4,7]]];
  /* the tone that makes each type what it is (beyond the root) */
  const NEED={maj:[4],min:[3],dim:[3,6],aug:[4,8],dom7:[4,10],maj7:[4,11],min7:[3,10],hdim7:[3,6,10],dim7:[3,6,9],six:[4,9],sus4:[5],sus2:[2],add9:[2,4]};
  /* the best chord for some pitch classes (with weights), given the bass: null if none explains them */
  function fit(cnt,bass,lineOnly,hard){const total=[...cnt.values()].reduce((a,b)=>a+b,0);let best=null;
    /* two note names (C and E, C and G) aren't a chord on their own */
    if(!lineOnly&&cnt.size<3)return null;
    for(let root=0;root<12;root++){if(!cnt.has(root))continue;
      for(const[type,iv]of TPL){if(lineOnly&&["sus2","sus4","add9","six"].includes(type))continue;const tpl=iv.map(i=>(root+i)%12);if(!NEED[type].every(i=>cnt.has((root+i)%12))){
          /* a bare root and fifth reads as a major or minor chord without its third */
          if(!(lineOnly&&(type==="maj")&&cnt.has((root+7)%12)&&!cnt.has((root+3)%12)&&!cnt.has((root+4)%12)))continue}
        /* the colour tone of a sus, 6th or add9 chord has to be struck with the chord (or in the left hand), not just passed through */
        if(["sus2","sus4","six","add9"].includes(type)&&!NEED[type].every(i=>hard?hard.has((root+i)%12):(cnt.get((root+i)%12)||0)>=2))continue;
        /* with chords being played, a 7th only counts when it's in the chord (a melody note passing through doesn't make one) */
        if(!lineOnly&&hard&&iv.length===4&&!hard.has(tpl[3]))continue;
        /* from a line alone, a 7th chord needs its 7th heard at least twice (a scale passing through the 7th once is still a triad) */
        if(lineOnly&&iv.length===4&&(cnt.get(tpl[3])||0)<3)continue;
        if(!lineOnly&&hard&&hard.size>=2&&!hard.has(root))continue;
        if(type.startsWith("sus")&&(cnt.has((root+3)%12)||cnt.has((root+4)%12)))continue;
        const covered=tpl.reduce((t,p)=>t+(cnt.get(p)||0),0),out=total-covered;if(out>Math.floor(total/(lineOnly?2:4)))continue;
        const s=covered*10-out*12-tpl.filter(p=>!cnt.has(p)).length*4+(root===bass?6:0)-(iv.length>3?1:0);
        if(!best||s>best.s)best={root,type,iv,tpl,s}}}
    return best}
  /* groups of keys struck together (within 60 ms), from notes {t, midi, left, dur} */
  /* keys struck together: each within 60 ms of the one before (40 until 2026-12-09) and the whole chord within 150 ms (a chord is often
     played slightly rolled: Carter's P-225 chords spread over 50-110 ms) */
  function groupsOf(notes){if(window.rolled)rolled.mark(notes);/* a rolled chord (roll.js) is one group too */const g=[];for(const n of[...notes].sort((a,b)=>a.t-b.t)){const x=g[g.length-1];if(x&&(n.t-x.last<60&&n.t-x.t<150||window.rolled&&rolled.same(x,n))){x.ns.push(n);x.last=n.t}else g.push({t:n.t,last:n.t,ns:[n]})}
    g.forEach(x=>x.ns.sort((a,b)=>a.midi-b.midi));return g}
  /* cuts the music where the harmony changes: a group joins the stretch while one chord still explains it all; a full
     chord with another root, or a long pause, starts a new one */
  /* a chord is two or more keys struck together in one hand (one key in each hand at once is two lines, not a chord) */
  const isChord=g=>[0,1].some(h=>new Set(g.ns.filter(n=>n.left===h).map(n=>n.midi%12)).size>=2);
  /* ---- which notes make the chord (Carter, 2026-12-05) ----
     Every note gets a role before chords are read:
       chord    keys struck together in one hand (not just an octave), the left hand, a key held a beat or more while
                other notes sound, or a note in a broken chord/arpeggio (three or more notes in a row moving by leaps)
       melody   everything else: single notes moving by step, passing and neighbour notes, chromatic approaches,
                a melody over the chord (even with leaps), scale runs
       orn      trills, turns, mordents, grace notes (Schleifer) — the main note a mordent or slide lands on is not one
       cluster  three or more keys struck together that are no chord shape (C D E): kept apart, never named
       stray    a brushed key: very soft and very short — left out altogether
     Only chord notes name chords and decide where a new one starts. A stretch of music with no chord notes at all
     (a melody or scale played alone) is read from all its notes, as before, and marked implied. */
  const ORN=["trill","turn","invTurn","upperMordent","lowerMordent","schleifer"];
  function classify(notes,unit){const G=groupsOf(notes);
    for(const n of notes)n.role="melody";
    for(const g of G){for(const h of[0,1]){const ns=g.ns.filter(n=>n.left===h),pcs=[...new Set(ns.map(n=>n.midi%12))];if(pcs.length<2)continue;
      const srt=[...pcs].sort((a,b)=>a-b),seconds=srt.slice(1).filter((p,i)=>p-srt[i]<=2).length+((srt[0]+12-srt[srt.length-1])<=2?1:0);
      if(pcs.length>=3&&seconds>=2&&!fit(new Map(pcs.map(p=>[p,2])),ns[0].midi%12,false,new Set(pcs)))ns.forEach(n=>n.role="cluster");else ns.forEach(n=>n.role="chord")}}
    /* left-hand notes are chord notes, except single notes running by step (3 or more: a scale or a walking line's
       passing notes, which may also be right-hand notes the hand split gave to the left hand) */
    {const L=G.filter(g=>g.ns.filter(n=>n.left).length===1).map(g=>g.ns.find(n=>n.left)),stepwise=new Set();
      for(let i=0;i+2<L.length;i++){const st=k=>{const d=Math.abs(L[k+1].midi-L[k].midi);return d>=1&&d<=2&&L[k+1].t-L[k].t<unit*8};if(st(i)&&st(i+1))[L[i],L[i+1],L[i+2]].forEach(n=>stepwise.add(n))}
      for(const n of notes)if(n.left&&n.role==="melody"&&!stepwise.has(n))n.role="chord"}
    /* held a beat or more while something else starts */
    for(const n of notes)if(n.role==="melody"&&n.dur&&n.dur>=unit*2-40&&notes.some(o=>o!==n&&o.t>n.t+30&&o.t<n.t+n.dur-30))n.role="chord";
    for(const h of[0,1]){const gs=[];for(const g of G){const ns=g.ns.filter(n=>n.left===h);if(ns.length)gs.push({t:g.t,ms:ns.map(n=>n.midi),dur:ns[0].dur,ns})}
      /* ornaments: their quick notes are decoration (the note a mordent, slide or 5-note turn ends on is a real note) */
      for(const f of handFigures(gs,unit,()=>null,h))if(ORN.includes(f.fig)){const keepLast=f.fig!=="trill"&&!(f.fig.endsWith("Turn")||f.fig==="turn")||f.n===5;
        for(let k=f.i;k<f.i+f.n-(keepLast?1:0);k++)gs[k].ns.forEach(n=>{if(n.role==="melody"||gs[k].ns.length===1)n.role="orn"})}
      /* broken chords: three or more single notes in a row, each a leap (a 3rd up to an octave) from the last */
      const S=gs.filter(g=>g.ns.length===1&&g.ns[0].role!=="orn");let run=[S[0]].filter(Boolean);
      /* …unless the other hand's chord is sounding under it: then it's a melody that leaps */
      const other=notes.filter(n=>n.left!==h&&n.role==="chord"),under=n=>other.some(o=>o.t<=n.t+30&&n.t<(o.dur?o.t+o.dur:o.t+unit*2));
      const flush=()=>{if(run.length>=3)run.forEach(g=>{if(g.ns[0].role==="melody"&&!under(g.ns[0]))g.ns[0].role="chord"})};
      for(let i=1;i<S.length;i++){const d=Math.abs(S[i].ns[0].midi-S[i-1].ns[0].midi);if(d>=3&&d<=12&&S[i].t-S[i-1].t<unit*8)run.push(S[i]);else{flush();run=[S[i]]}}flush()}
    return notes}
  function regions(groups,unit){const out=[];let cur=null;
    const close=()=>{if(cur&&cur.fit)out.push(cur);cur=null};
    /* chord notes (keys struck together, and the left hand) count double, so a melody's passing notes don't break the chord */
    const add=(c,g)=>{for(const n of g.ns){const w=isChord(g)||n.left?2:1;c.set(n.midi%12,(c.get(n.midi%12)||0)+w)}return c};
    /* the pitch classes struck as chords or in the left hand */
    const hardOf=(h,g)=>{const x=new Set(h);for(const n of g.ns)if(isChord(g)||n.left)x.add(n.midi%12);return x};
    for(const g of groups){const pcs=[...new Set(g.ns.map(n=>n.midi%12))];
      if(cur&&g.t-cur.last>Math.max(1800,unit*8))close();
      /* a new set of chord notes struck together (C E G, then C E G B) is a new chord; the same notes again in
         another inversion are the same chord */
      if(cur&&cur.fit&&!cur.line&&g.ns.length>=2&&pcs.some(p=>!cur.set.has(p)))close();
      if(cur){const chordy=cur.chordy||isChord(g),hard=hardOf(cur.hard,g),f=fit(add(new Map(cur.cnt),g),cur.bass,!chordy,hard);
        /* a full chord with another root starts a new stretch */
        const own=pcs.length>=3?fit(new Map(pcs.map(p=>[p,1])),g.ns[0].midi%12):null,other=own&&cur.fit&&own.root!==cur.fit.root;
        if(f&&!other){cur.cnt=add(cur.cnt,g);cur.fit=f;cur.chordy=chordy;cur.hard=hard;cur.groups.push(g);cur.last=g.t;pcs.forEach(p=>cur.set.add(p));continue}
        /* single notes that don't name a chord yet keep gathering, up to four */
        if(!cur.fit&&cur.groups.length<4){cur.cnt=add(cur.cnt,g);cur.hard=hard;cur.groups.push(g);cur.last=g.t;pcs.forEach(p=>cur.set.add(p));cur.bass=Math.min(...cur.groups.map(x=>x.ns[0].midi))%12;continue}
        close()}
      cur={cnt:add(new Map(),g),bass:g.ns[0].midi%12,groups:[g],last:g.t,fit:null,chordy:isChord(g),hard:hardOf([],g),set:new Set(pcs),line:!!g.line};cur.fit=fit(cur.cnt,cur.bass,!cur.chordy,cur.hard)}
    close();
    return out.map(r=>({...r,root:r.fit.root,type:r.fit.type,tpl:r.fit.tpl,start:r.groups[0].t,end:r.last}))}
  /* ---------------- one hand's figure over a chord ---------------- */
  /* g: that hand's groups (each sorted MIDI list with t), tpl: the chord's pitch classes, root */
  function figure(gs,tpl,root,unit){
    const sizes=gs.map(g=>g.ms.length),ct=m=>tpl.includes(m%12),n=gs.length;
    if(!n)return null;
    const rolled=gs.some(g=>g.rolled);
    if(n===1){const g=gs[0].ms;if(g.length>=3)return rolled?"rolled":"block";if(g.length===2&&g[1]-g[0]===12)return"octave";return g.length===2?"block":"root"}
    if(sizes.every(s=>s>=3))return rolled?"rolled":"block";
    if(sizes.every(s=>s===2)&&gs.every(g=>g.ms[1]-g.ms[0]===12))return"octave";
    if(sizes.every((s,i)=>i%2===0?s===1:s>=2)&&n>=2){const gap=gs[1].ms[0]-gs[0].ms[0];return gap>=10?"stride":"split"}
    if(sizes.every(s=>s===1)){const seq=gs.map(g=>g.ms[0]);
      if(!seq.every(ct))return seq.filter(m=>!ct(m)).length<=Math.ceil(seq.length/2)&&seq.slice(1).every((m,i)=>Math.abs(m-seq[i])<=4)?"passing":null;
      const pcs=new Set(seq.map(m=>m%12));
      if(pcs.size===2&&pcs.has(root)&&pcs.has((root+7)%12))return seq.length>=4&&Math.max(...seq)-Math.min(...seq)>=12?"broken":"rootFifth";
      if(pcs.size===1)return seq.length>1&&new Set(seq).size>1?"octave":"root";
      const span=Math.max(...seq)-Math.min(...seq),d=seq.slice(1).map((m,i)=>Math.sign(m-seq[i])).filter(Boolean);
      const up=d.every(x=>x>0),down=d.every(x=>x<0),turn=d.findIndex((x,i)=>i&&x!==d[i-1]),ud=!up&&!down&&turn>0&&d.slice(0,turn).every(x=>x>0)&&d.slice(turn).every(x=>x<0);
      if(seq.length>=4&&seq[0]<seq[2]&&seq[2]<seq[1]&&seq[1]===seq[3])return"alberti";
      if(span>=12){const O=span>=34?"All":span>=22?"2":"1",dir=up?"Up":down?"Down":ud?"UpDown":null;return dir?"arp"+O+dir:null}
      return up?"brUp":down?"brDown":ud?"brUpDown":null}
    return null}
  /* inversion (by the chord tone in the bass), spacing and inversion movement of a hand's chord shapes */
  function voicingOf(gs,root,type,tpl,unit){
    const toneIx=m=>{const r=((m-root)%12+12)%12,iv=TPL.find(x=>x[0]===type)[1],i=iv.indexOf(r);return i<0?null:type==="add9"?[0,3,1,2][i]:i};
    const shapes=gs.filter(g=>g.ms.length>=2),first=shapes[0]?shapes[0].ms:gs.slice(0,Math.min(gs.length,tpl.length)).map(g=>g.ms[0]).sort((a,b)=>a-b);
    const inv=toneIx(first[0]);let space="close";const span=first[first.length-1]-first[0],pcs=new Set(first.map(m=>m%12));
    if(first.length>=3){if(span>12)space="open";else if(span===12&&first.length>=4)space="octTop";
      const r=x=>pcs.has((root+x)%12),sev=["dom7","maj7","min7","hdim7","dim7","six"].includes(type);
      if(sev&&first.length===3&&r(0)&&(r(3)||r(4))&&(r(10)||r(11)||r(9))&&!r(7))space="shell";
      if(sev&&!r(0)&&(r(3)||r(4))&&(r(10)||r(11))&&r(2))space="rootless"}
    /* movement (Carter, 2026-12-05): the chord's shapes in the order played — each block of keys struck together, or
       each pass of a broken figure (its notes split into the figure's repeating length) — and how their lowest note and
       inversion move: stay, climb, descend, climb and back (or mixed) */
    const SH=shapesOf(gs).map(sh=>({t:sh.t,ms:sh.ms,inv:toneIx(sh.ms[0])}));let move="stay",step=null;
    if(SH.length>=2){const b=SH.map(x=>x.ms[0]),d=b.slice(1).map((x,i)=>Math.sign(x-b[i]));
      if(d.every(x=>x===0))move="stay";else if(d.every(x=>x>=0))move="climb";else if(d.every(x=>x<=0))move="descend";
      else{const t=d.findIndex((x,i)=>i&&x<0&&d.slice(0,i).some(y=>y>0));if(t>0&&d.slice(0,t).every(x=>x>=0)&&d.slice(t).every(x=>x<=0))move="climbBack";else move="mixed"}
      if(move!=="stay"){const ch=SH.slice(1).filter((x,i)=>x.ms[0]!==SH[i].ms[0]).map(x=>x.t),gap=ch.length>1?(ch[ch.length-1]-ch[0])/(ch.length-1)/unit:SH.length===2?(SH[1].t-SH[0].t)/unit:null;
        step=gap?(Math.abs(gap/2-1)<.35?"beat":Math.abs(gap/4-1)<.3?"half":Math.abs(gap/8-1)<.3?"bar":null):null}}
    const tops=SH.map(x=>x.ms[x.ms.length-1]),td=tops.slice(1).map((x,i)=>Math.sign(x-tops[i])),top=!td.length?null:td.every(x=>x===0)?"same":td.every(x=>x>=0)?"up":td.every(x=>x<=0)?"down":"mixed";
    return{inv:inv===null?null:String(inv),space,move:move==='mixed'?null:move,moveAll:move,step,shapes:SH.map(x=>({ms:x.ms,inv:x.inv})),top}}
  /* a hand's chord shapes in order: blocks as they are; runs of single notes cut into passes of the figure's length
     (the smallest repeating contour of 3+ notes, or the number of different notes when it only rises or falls) */
  function shapesOf(gs){const out=[];let run=[];
    const flush=()=>{if(!run.length)return;const ms=run.map(g=>g.ms[0]),d=ms.slice(1).map((m,i)=>Math.sign(m-ms[i]));let p=null;
      if(d.length&&(d.every(x=>x>0)||d.every(x=>x<0)))p=new Set(ms.map(m=>m%12)).size;
      else for(let q=3;q<=8&&!p;q++)if(d.length>=2*q-1&&d.every((x,i)=>i+q>=d.length||d[i+q]===x))p=q;
      p=p||Math.max(2,new Set(ms.map(m=>m%12)).size);
      for(let i=0;i<run.length;i+=p){const ch=run.slice(i,i+p);if(ch.length<Math.min(p,2))continue;out.push({t:ch[0].t,ms:[...new Set(ch.map(g=>g.ms[0]))].sort((a,b)=>a-b)})}run=[]};
    for(const g of gs){if(g.ms.length>=2){flush();out.push({t:g.t,ms:[...g.ms].sort((a,b)=>a-b)})}else run.push(g)}flush();
    return out.sort((a,b)=>a.t-b.t)}

  /* ---------------- scales (Carter's list, 2026-12-05) ----------------
     tier: 1 core and pentatonic, 2 modes, 3 melodic and harmonic minor modes, 4 symmetrical and bebop, 5 global.
     Scales with the same notes from the same tonic are one scale with other names (aliases). Quarter tones can't come from
     a piano, so maqam and gamelan scales are their nearest 12-key versions (approx). */
  const SCALES=[
    [1,"major","Major (Ionian)",[0,2,4,5,7,9,11]],[1,"minor","Natural minor (Aeolian)",[0,2,3,5,7,8,10]],[1,"harmMinor","Harmonic minor",[0,2,3,5,7,8,11]],
    [1,"melMinor","Melodic minor (jazz minor)",[0,2,3,5,7,9,11]],[1,"harmMajor","Harmonic major",[0,2,4,5,7,8,11]],[1,"majPent","Major pentatonic",[0,2,4,7,9]],
    [1,"minPent","Minor pentatonic",[0,3,5,7,10]],[1,"majBlues","Major blues",[0,2,3,4,7,9]],[1,"minBlues","Minor blues",[0,3,5,6,7,10]],
    [2,"dorian","Dorian",[0,2,3,5,7,9,10]],[2,"phrygian","Phrygian",[0,1,3,5,7,8,10]],[2,"lydian","Lydian",[0,2,4,6,7,9,11]],[2,"mixolydian","Mixolydian",[0,2,4,5,7,9,10]],[2,"locrian","Locrian",[0,1,3,5,6,8,10]],
    [3,"dorianB2","Dorian ♭2 (Phrygian ♯6)",[0,1,3,5,7,9,10]],[3,"lydAug","Lydian augmented",[0,2,4,6,8,9,11]],[3,"lydDom","Lydian dominant",[0,2,4,6,7,9,10]],
    [3,"mixoB6","Mixolydian ♭6 (Aeolian dominant)",[0,2,4,5,7,8,10]],[3,"locrianS2","Locrian ♯2 (half-diminished)",[0,2,3,5,6,8,10]],[3,"altered","Altered (Super Locrian)",[0,1,3,4,6,8,10]],
    [3,"locrianS6","Locrian ♯6",[0,1,3,5,6,9,10]],[3,"ionianS5","Ionian ♯5",[0,2,4,5,8,9,11]],[3,"dorianS4","Dorian ♯4 (Ukrainian Dorian)",[0,2,3,6,7,9,10]],
    [3,"phrygDom","Phrygian dominant",[0,1,4,5,7,8,10]],[3,"lydianS2","Lydian ♯2",[0,3,4,6,7,9,11]],[3,"superLocBb7","Super Locrian 𝄫7 (altered diminished)",[0,1,3,4,6,8,9]],
    [4,"wholeTone","Whole tone",[0,2,4,6,8,10]],[4,"dimWH","Diminished (whole-half)",[0,2,3,5,6,8,9,11]],[4,"dimHW","Diminished (half-whole)",[0,1,3,4,6,7,9,10]],
    [4,"majBebop","Major bebop",[0,2,4,5,7,8,9,11]],[4,"domBebop","Dominant bebop",[0,2,4,5,7,9,10,11]],[4,"minBebop","Minor bebop",[0,2,3,4,5,7,9,10]],[4,"augmented","Augmented",[0,3,4,7,8,11]],
    [5,"dblHarm","Double harmonic major (Byzantine)",[0,1,4,5,7,8,11]],[5,"hungMinor","Hungarian minor",[0,2,3,6,7,8,11]],[5,"hungMajor","Hungarian major",[0,3,4,6,7,9,10]],
    [5,"neapMinor","Neapolitan minor",[0,1,3,5,7,8,11]],[5,"neapMajor","Neapolitan major",[0,1,3,5,7,9,11]],[5,"enigmatic","Enigmatic",[0,1,4,6,8,10,11]],
    [5,"prometheus","Prometheus",[0,2,4,6,9,10]],[5,"tritone","Tritone",[0,1,4,6,7,10]],[5,"hirajoshi","Hirajoshi",[0,2,3,7,8]],[5,"inSen","In Sen",[0,1,5,7,10]],
    [5,"iwato","Iwato",[0,1,5,6,10]],[5,"yo","Yo",[0,2,5,7,9]],[5,"kumoi","Kumoi",[0,2,3,7,9]],[5,"hijaz","Maqam Hijaz (piano approximation)",[0,1,4,5,7,8,10]],
    [5,"bayati","Maqam Bayati (piano approximation)",[0,1,3,5,7,8,10]],[5,"kurd","Maqam Kurd",[0,1,3,5,7,8,10]],[5,"pelog","Pelog (piano approximation)",[0,1,3,7,8]],
    [5,"slendro","Slendro (piano approximation)",[0,2,5,7,9]],[5,"bhairav","Bhairav (raga)",[0,1,4,5,7,8,11]],[5,"kafi","Kafi (raga)",[0,2,3,5,7,9,10]],
    [9,"chromatic","Chromatic",[0,1,2,3,4,5,6,7,8,9,10,11]]];
  /* each scale's main entry and its other names (same notes, same tonic) */
  const SC=(()=>{const by=new Map();for(const[tier,id,name,iv]of SCALES){const k=iv.join();if(!by.has(k))by.set(k,{tier,id,name,iv,aliases:[]});else by.get(k).aliases.push(name)}return[...by.values()]})();
  /* the scale a line comes from. Among scales holding every note: the lowest tier, then the fewest unused notes, so a
     rare scale only wins when the line plays the note that sets it apart. Then, of the scales with the very same notes
     (C major, D dorian, G mixolydian…), the one built on the chord underneath, or else the key's tonic, last or first note */
  function scaleOf(pcs,ctx){const S=[...new Set(pcs)];if(S.length<3)return null;const cands=[];
    for(const s of SC)for(let t=0;t<12;t++){const set=new Set(s.iv.map(i=>(i+t)%12));if(!S.every(p=>set.has(p)))continue;
      const bonus=(t===ctx.chordRoot?4:0)+(t===ctx.tonic?2:0)+(t===ctx.last?1.5:0)+(t===ctx.first?1:0);
      cands.push({s,t,mask:[...set].sort((a,b)=>a-b).join(),score:s.tier*10+(set.size-S.length)*3-bonus})}
    if(!cands.length)return null;cands.sort((a,b)=>a.score-b.score);const top=cands[0];
    const same=cands.filter(c=>c.mask===top.mask),onChord=same.filter(c=>c.t===ctx.chordRoot).sort((a,b)=>a.s.tier-b.s.tier)[0],pick=onChord||top;
    const also=[];for(const c of cands){if(c.mask===pick.mask||also.some(a=>a.mask===c.mask))continue;if(c.s.tier<=Math.max(2,pick.s.tier))also.push(c);if(also.length>=2)break}
    const nm=c=>PCN[c.t]+" "+c.s.name;
    return{id:pick.s.id,tonic:PCN[pick.t],name:nm(pick),aliases:pick.s.aliases,sameNotesAs:pick!==top?nm(top):null,ambiguous:S.length<5,alsoFits:S.length<5?also.map(nm):[]}}

  /* ---------------- melody lines ---------------- */
  const ROLE_NAMES={chord:"chord tone",tension:"tension",blue:"blue note",passing:"passing",neighbor:"neighbor",chromatic:"chromatic approach",enclosure:"enclosure",
    appoggiatura:"appoggiatura",acciaccatura:"acciaccatura",cambiata:"cambiata",echappee:"échappée",suspension:"suspension",retardation:"retardation",anticipation:"anticipation",other:"other"};
  /* each note's role against the chord in force (chordAt(i) gives {root, tpl} or null; next chord likewise) */
  function roles(line,chordAt,nextChordAt,keyPc){
    const ms=line.map(n=>n.midi),out=new Array(ms.length).fill(null);
    const isCt=(i,m=ms[i])=>{const c=chordAt(i);return!!c&&c.tpl.includes(m%12)},inKey=m=>MAJ.includes(((m-keyPc)%12+12)%12);
    const step=d=>d!==0&&Math.abs(d)<=2;
    /* a five-note cambiata: chord tone, step down, a third down, then up by step to land */
    for(let i=0;i+3<ms.length;i++){const a=ms[i+1]-ms[i],b=ms[i+2]-ms[i+1],c=ms[i+3]-ms[i+2];if(isCt(i)&&!isCt(i+1)&&step(a)&&a<0&&(b===-3||b===-4)&&step(c)&&c>0)out[i+1]="cambiata"}
    /* enclosure: above and below (or below and above) a chord tone, then the chord tone */
    for(let i=0;i+2<ms.length;i++){const t=ms[i+2];if(!isCt(i+2))continue;const a=ms[i]-t,b=ms[i+1]-t;if(a&&b&&Math.sign(a)!==Math.sign(b)&&Math.abs(a)<=2&&Math.abs(b)<=2&&(!isCt(i)||!isCt(i+1))){if(!out[i]&&!isCt(i))out[i]="enclosure";if(!out[i+1]&&!isCt(i+1))out[i+1]="enclosure"}}
    ms.forEach((m,i)=>{if(out[i])return;const c=chordAt(i);if(!c){out[i]="other";return}
      if(isCt(i)){out[i]="chord";return}
      const p=ms[i-1],q=ms[i+1],d1=p===undefined?null:m-p,d2=q===undefined?null:q-m,n=line[i],strong=n.pos==="1",long=n.len>=2;
      const rel=((m-c.root)%12+12)%12,major=c.tpl.includes((c.root+4)%12),toKey=((m-keyPc)%12+12)%12;
      const nx=nextChordAt(i);
      /* held over from the chord before and resolving by step */
      if(d1===0&&i>0&&chordAt(i-1)&&chordAt(i-1)!==c&&chordAt(i-1).tpl.includes(m%12)&&d2!==null&&step(d2)){out[i]=d2<0?"suspension":"retardation";return}
      /* a note of the next chord played early, just before it arrives */
      if(nx&&nx!==c&&nx.tpl.includes(m%12)&&(q===undefined||q===m||chordAt(i+1)===nx)&&!strong){out[i]="anticipation";return}
      /* very short, just before the note it decorates */
      if(n.len<=.4&&q!==undefined&&step(d2)&&line[i+1].len>=n.len*2.5){out[i]="acciaccatura";return}
      if(d1!==null&&d2!==null){
        if(step(d1)&&step(d2)&&Math.sign(d1)===Math.sign(d2)){out[i]=Math.abs(d1)===1&&Math.abs(d2)===1&&!inKey(m)?"chromatic":"passing";return}
        if(step(d1)&&step(d2)&&p===q){out[i]="neighbor";return}
        if(Math.abs(d1)>2&&step(d2)&&Math.sign(d1)!==Math.sign(d2)){out[i]="appoggiatura";return}
        if(step(d1)&&Math.abs(d2)>2&&Math.sign(d1)!==Math.sign(d2)){out[i]="echappee";return}}
      if(d2!==null&&Math.abs(d2)===1&&isCt(i+1)&&!inKey(m)){out[i]="chromatic";return}
      /* the blues' ♭3, ♭5 and ♭7 (of the key) against a major chord */
      if(major&&[3,6,10].includes(toKey)){out[i]="blue";return}
      /* a colour tone that stays: 9, 11 or 13 held or on the beat, not stepping away */
      if((long||strong)&&[1,2,3,5,6,8,9].includes(rel)){out[i]="tension";return}
      if(step(d1||0)||step(d2||0)){out[i]=d1!==null&&d2!==null&&p===q?"neighbor":"passing";return}
      out[i]="other"});
    return out}
  /* a line's shape: motion, contour, size, placement and landing */
  function shape(line){const ms=line.map(n=>n.midi),d=ms.slice(1).map((m,i)=>m-ms[i]);
    const mo={steps:d.filter(x=>x&&Math.abs(x)<=2).length,skips:d.filter(x=>Math.abs(x)===3||Math.abs(x)===4).length,leaps:d.filter(x=>Math.abs(x)>=5).length,repeats:d.filter(x=>!x).length,largest:Math.max(0,...d.map(Math.abs))};
    const main=["steps","skips","leaps"].sort((a,b)=>mo[b]-mo[a])[0],motion=mo[main]>=d.length*.6?main:"mixed";
    const s=d.map(Math.sign).filter(Boolean),turns=s.filter((x,i)=>i&&x!==s[i-1]).length;
    const contour=!s.length?"flat":turns===0?(s[0]>0?"rising":"falling"):turns===1?(s[0]>0?"arch":"valley"):turns>=s.length/2?"zigzag":"wave";
    const range=Math.max(...ms)-Math.min(...ms),size={notes:ms.length,range:range<=7?"within a 5th":range<=12?"within an octave":"more than an octave",semitones:range};
    const placement=line[0].pos==="1"?"on the beat":line[1]&&line[1].pos==="1"&&line[0].pos!=="1"?"pickup":"off the beat";
    return{motion,moves:mo,contour,size,placement}}

  /* ---------------- one hand's figures (part 2.3) ----------------
     gs: that hand's groups in time order {t, ms (sorted MIDI)}; len(i): the time to the next group, in eighths.
     Found left to right, each figure taking its notes: glissando, trill, tremolo, murky bass, turn, inverted turn,
     mordents, Schleifer, broken 3rds/6ths, scale run, arpeggio, ornamental run, double notes. Over the whole hand:
     walking bass, boogie-woogie bass, tumbao, montuno (guajeo), pedal point. */
  const FIG_NAMES={glissando:"glissando",trill:"trill",tremolo:"tremolo",murky:"murky bass",turn:"turn",invTurn:"inverted turn",upperMordent:"upper mordent",lowerMordent:"lower mordent",
    schleifer:"Schleifer",broken3:"broken 3rds",broken6:"broken 6ths",scaleRun:"scale run",arpeggio:"arpeggio",ornRun:"ornamental run",double3:"double 3rds",double6:"double 6ths",doubleOct:"double octaves",
    walking:"walking bass",boogie:"boogie-woogie bass",tumbao:"tumbao",montuno:"montuno (guajeo)",pedalPoint:"pedal point",rolled:"rolled chord"};
  const WHITE=[0,2,4,5,7,9,11];
  function handFigures(gs,unit,chordAt,left){
    const L=gs.length,out=[],len=i=>i+1<L?(gs[i+1].t-gs[i].t)/unit:2,one=i=>i<L&&gs[i].ms.length===1,m=i=>gs[i].ms[0],step=d=>d!==0&&Math.abs(d)<=2;
    const add=(fig,i,n)=>out.push({fig,t:gs[i].t,i,n});
    let i=0;
    while(i<L){let n=0;
      /* glissando: six or more white keys sliding by step, very fast */
      if(one(i)){let j=i+1;while(one(j)&&step(m(j)-m(j-1))&&Math.sign(m(j)-m(j-1))===Math.sign(m(i+1)-m(i))&&gs[j].t-gs[j-1].t<75&&WHITE.includes(m(j)%12))j++;if(j-i>=6&&WHITE.includes(m(i)%12)){add("glissando",i,j-i);i=j;continue}}
      /* two keys alternating: a trill (a step apart, fast), tremolo (wider, fast), murky bass (octaves in the left hand, steady) */
      if(one(i)&&one(i+1)&&m(i)!==m(i+1)){let j=i+2;while(one(j)&&m(j)===m(j-2))j++;n=j-i;
        const d=Math.abs(m(i+1)-m(i)),fast=[...Array(n-1)].every((_,k)=>len(i+k)<=.6),steady=[...Array(n-1)].every((_,k)=>Math.abs(len(i+k)-1)<.3);
        if(n>=4&&fast&&d<=2){add("trill",i,n);i=j;continue}
        if(n>=4&&d===12&&left&&steady){add("murky",i,n);i=j;continue}
        if(n>=4&&fast&&d>=3){add("tremolo",i,n);i=j;continue}}
      /* a turn around a main note: above, main, below, main (inverted: below first), or main-above-main-below-main */
      if(one(i)&&one(i+1)&&one(i+2)&&one(i+3)){const a=m(i),b=m(i+1),c=m(i+2),d=m(i+3),quick=len(i)<=.6&&len(i+1)<=.6&&len(i+2)<=.6;
        if(quick&&b===d&&step(a-b)&&step(c-b)&&Math.sign(a-b)!==Math.sign(c-b)){add(a>b?"turn":"invTurn",i,4);i+=4;continue}
        if(quick&&one(i+4)&&a===c&&c===m(i+4)&&step(b-a)&&step(d-a)&&Math.sign(b-a)!==Math.sign(d-a)){add(b>a?"turn":"invTurn",i,5);i+=5;continue}}
      /* mordent: main, the note above (upper) or below (lower), main again, the first two quick */
      if(one(i)&&one(i+1)&&one(i+2)&&m(i)===m(i+2)&&step(m(i+1)-m(i))&&(len(i)<=.5&&len(i+1)<=.5||gs[i+1].t-gs[i].t<=200&&gs[i+2].t-gs[i+1].t<=200)&&len(i+2)>=1.5*len(i)){add(m(i+1)>m(i)?"upperMordent":"lowerMordent",i,3);i+=3;continue}
      /* Schleifer: two or three quick notes sliding by step into a longer one */
      for(const k of[3,2]){if([...Array(k+1)].every((_,q)=>one(i+q))&&[...Array(k)].every((_,q)=>len(i+q)<=.4&&step(m(i+q+1)-m(i+q))&&Math.sign(m(i+q+1)-m(i+q))===Math.sign(m(i+1)-m(i)))&&len(i+k)>=1.5*len(i)){n=k+1;break}n=0}
      if(n){add("schleifer",i,n);i+=n;continue}
      /* broken 3rds or 6ths: up a 3rd (6th), back a step, up a 3rd (6th)… */
      if(one(i)){let j=i+1,kind=null;const cls=d=>[3,4].includes(Math.abs(d))?"3":[8,9].includes(Math.abs(d))?"6":null;
        while(one(j)){const d=m(j)-m(j-1),even=(j-i)%2===1;if(even){const c=cls(d);if(!c||(kind&&c!==kind))break;kind=c}else if(!step(d))break;j++}
        if(j-i>=6&&kind){add("broken"+kind,i,j-i);i=j;continue}}
      /* runs: one direction, by step (scale) or through chord tones over an octave or more (arpeggio) */
      if(one(i)&&one(i+1)){const dir=Math.sign(m(i+1)-m(i));let j=i+1;while(one(j)&&Math.sign(m(j)-m(j-1))===dir&&dir)j++;n=j-i;
        const seg=gs.slice(i,j).map(g=>g.ms[0]),steps=seg.slice(1).every((x,k)=>step(x-seg[k])),c=chordAt(gs[i].t);
        if(n>=5&&steps){const fast=[...Array(n-1)].reduce((t,_,k)=>t+len(i+k),0)/(n-1)<=.5,offGrid=[...Array(n-1)].some((_,k)=>{const l=len(i+k);return![.5,2/3,1,4/3,1.5,2].some(v=>Math.abs(l-v)<.12)});
          add(fast&&offGrid?"ornRun":"scaleRun",i,n);i=j;continue}
        if(n>=4&&c&&seg.every(x=>c.tpl.includes(x%12))&&Math.max(...seg)-Math.min(...seg)>=12){add("arpeggio",i,n);i=j;continue}}
      /* double notes: three or more two-key shapes in a row, all 3rds, 6ths or octaves */
      const dcls=g=>g.ms.length===2?([3,4].includes(g.ms[1]-g.ms[0])?"3":[8,9].includes(g.ms[1]-g.ms[0])?"6":g.ms[1]-g.ms[0]===12?"Oct":null):null;
      if(dcls(gs[i])){let j=i+1;while(j<L&&dcls(gs[j])===dcls(gs[i]))j++;if(j-i>=3){add("double"+dcls(gs[i]),i,j-i);i=j;continue}}
      if(gs[i].rolled)add("rolled",i,1);
      i++}
    /* whole-hand figures (left hand) */
    if(left){const S=gs.filter(g=>g.ms.length===1),rel=g=>{const c=chordAt(g.t);return c?((g.ms[0]-c.root)%12+12)%12:null};
      if(S.length>=4){const ls=S.map((g,k)=>k+1<S.length?(S[k+1].t-g.t)/unit:2),iois=ls.slice(0,-1),med=[...iois].sort((a,b)=>a-b)[Math.floor(iois.length/2)],beat=med>=.8&&med<=4.4&&iois.filter(l=>Math.abs(l-med)<=med*.25).length>=iois.length*.75,
          moves=S.slice(1).map((g,k)=>Math.abs(g.ms[0]-S[k].ms[0])),varied=moves.filter(x=>x>0&&x<=5).length>=moves.length*.7;
        /* boogie-woogie: root, 3rd, 5th, 6th, flat 7th of one root (taken from the notes themselves: the line may be all there is) */
        const pcs=S.map(g=>g.ms[0]%12),pset=new Set(pcs);let boogieRoot=null;
        if(S.length>=6)for(const r of[S[0].ms[0]%12,...pset]){const rel2=new Set(pcs.map(p=>(p-r+12)%12));if([...rel2].every(x=>[0,4,7,9,10].includes(x))&&rel2.has(9)&&rel2.has(10)&&rel2.has(0)){boogieRoot=r;break}}
        if(boogieRoot===null&&S.length>=8){const rr=S.map(rel).filter(x=>x!==null);if(rr.length>=S.length*.8&&rr.filter(x=>[0,4,7,9,10].includes(x)).length>=rr.length*.85&&rr.includes(9)&&rr.includes(10))boogieRoot=-1}
        if(boogieRoot!==null){add("boogie",gs.indexOf(S[0]),S.length);if(boogieRoot>=0)out[out.length-1].root=boogieRoot}
        else if(beat&&varied)add("walking",gs.indexOf(S[0]),S.length);
        const and=S.filter(g=>{const x=((g.t-gs[0].t)/unit)%2;return Math.abs(x-1)<.25}).length;
        if(and>=S.length*.5&&S.map(rel).every(x=>x===0||x===7))add("tumbao",gs.indexOf(S[0]),S.length)}
      /* boogie with two keys: the root under a 5th, 6th, ♭7th, 6th… */
      const D=gs.filter(g=>g.ms.length===2);if(D.length>=4){const up=D.map(g=>{const c=chordAt(g.t);return c&&((g.ms[0]-c.root)%12+12)%12===0?g.ms[1]-g.ms[0]:null});if(up.every(x=>[7,9,10].includes(x))&&new Set(up).size>=2)add("boogie",gs.indexOf(D[0]),D.length)}
      /* pedal point: the same bass note held or repeated under two or more chords */
      const bass=gs.map(g=>g.ms[0]),runs=new Map();gs.forEach((g,k)=>{const c=chordAt(g.t);if(!c)return;const x=runs.get(bass[k])||new Set();x.add(c.root);runs.set(bass[k],x)});
      for(const[b,roots]of runs)if(roots.size>=2&&gs.filter(g=>g.ms[0]===b).length>=3){add("pedalPoint",gs.findIndex(g=>g.ms[0]===b),gs.filter(g=>g.ms[0]===b).length);break}}
    else{/* montuno: steady eighths with octave-doubled tops, eight or more */
      const ls=gs.map((g,k)=>len(k)),oct=gs.filter(g=>g.ms.length>=2&&g.ms[g.ms.length-1]-g.ms[0]===12).length;
      if(L>=8&&oct>=L*.5&&ls.slice(0,-1).filter(l=>Math.abs(l-1)<.25).length>=(L-1)*.7)add("montuno",0,L)}
    return out}
  /* ---------------- dynamics and articulation (part 2.3) ----------------
     loudness is read against your own range (the velocities you've played lately, kept in localStorage "mxVel") */
  const VEL="mxVel",velRange=()=>{let a;try{a=JSON.parse(localStorage.getItem(VEL))}catch(e){}a=Array.isArray(a)&&a.length>=20?[...a].sort((x,y)=>x-y):null;
    return a?[a[Math.floor(a.length*.05)],a[Math.floor(a.length*.95)]]:[25,110]};
  const keepVel=vs=>{let a;try{a=JSON.parse(localStorage.getItem(VEL))}catch(e){}a=(Array.isArray(a)?a:[]).concat(vs);if(a.length>400)a.splice(0,a.length-400);try{localStorage.setItem(VEL,JSON.stringify(a))}catch(e){}};
  const LEVELS=["pp","p","mp","mf","f","ff"];
  function dynamics(notes){const vs=notes.map(n=>n.v).filter(v=>v>0);if(vs.length<2)return null;const[lo,hi]=velRange(),span=Math.max(10,hi-lo);
    const lv=v=>LEVELS[Math.max(0,Math.min(5,Math.floor((v-lo)/span*6)))],mean=vs.reduce((a,b)=>a+b,0)/vs.length;
    /* shape: the trend of the line, a rise then fall (swell), or sudden steps (terraced) */
    const n=vs.length,xm=(n-1)/2,slope=vs.reduce((t,v,i)=>t+(i-xm)*(v-mean),0)/Math.max(1,vs.reduce((t,_,i)=>t+(i-xm)**2,0)),total=slope*(n-1);
    const peak=vs.indexOf(Math.max(...vs)),jumps=vs.slice(1).filter((v,i)=>Math.abs(v-vs[i])>=18).length;
    let sh="steady";if(Math.abs(total)>=15)sh=total>0?"crescendo":"decrescendo";
    else if(n>=5&&peak>0&&peak<n-1&&vs[peak]-vs[0]>=12&&vs[peak]-vs[n-1]>=12)sh="swell";
    if(jumps>=1&&jumps<=Math.max(1,n/5)&&sh==="steady")sh="terraced";
    /* several hairpins in a row (each figure rising then falling by 15 or more) */
    {let hp=0,lo2=vs[0],hi2=null;for(const v of vs){if(hi2===null){if(v-lo2>=15)hi2=v;else lo2=Math.min(lo2,v)}else{if(v>hi2)hi2=v;else if(hi2-v>=15){hp++;lo2=v;hi2=null}}}
      if(hp>=2&&Math.abs(total)<15*hp)sh="swells"}
    /* accents: notes well above the rest */
    const med=[...vs].sort((a,b)=>a-b)[Math.floor(n/2)],acc=notes.filter(x=>x.v>=med+15),where=acc.length?(acc.filter(x=>x.pos==="1").length>=acc.length/2?"on the beat":"off the beat"):null;
    const ghost=sh==="steady"||sh==="terraced"?vs.filter(v=>v<=lo+span*.12&&v<=med-20).length:0;
    return{level:lv(mean),shape:sh,accents:acc.length,accentsWhere:where,ghost,mean:Math.round(mean)}}
  /* how long keys are held for the time until the next one: legato (connected), tenuto (full), staccato (short);
     pedalled when the sustain pedal is down for most of the notes */
  function articulation(notes){const rs=notes.map((n,i)=>{const nx=notes[i+1];return n.dur&&nx?n.dur/Math.max(1,nx.t-n.t):null}).filter(x=>x!==null);
    const ped=notes.filter(n=>n.ped).length>=notes.length*.6;if(!rs.length)return ped?{kind:"pedalled",pedal:true}:null;
    const m=[...rs].sort((a,b)=>a-b)[Math.floor(rs.length/2)];return{kind:m>=.95?"legato":m>=.75?"tenuto":m<.5?"staccato":"non-legato",pedal:ped,held:Math.round(m*100)/100}}

  /* ---------------- repetition, transformations and the two hands (part 2.4) ----------------
     Each hand is read as one line (the right hand's top note, the left hand's bottom note).
     Motif: a cell of 4-6 notes (with a turn or a leap) that comes back; each return is labelled: exact, transposed,
     sequence (straight after, moved by the same amount, "tonal" when it keeps the scale steps), inversion, retrograde,
     retrograde inversion, augmentation (twice as slow), diminution (twice as fast), fragmentation (its first part alone).
     Ostinato: the same notes and rhythm three or more times in a row (a riff in the right hand, a ground bass in the left
     under changing chords). Vamp: two chords going back and forth; a longer progression repeated.
     Between the hands: imitation / canon / stretto, call and response, hocket, melody and accompaniment, bass line under
     chords (continuo), hands together, and the motion of the outer voices (parallel, contrary, octaves). */
  const FORM_NAMES={exact:"repeated",transposed:"transposed",sequence:"sequence",tonalSequence:"tonal sequence",inversion:"inversion",retrograde:"retrograde",retroInv:"retrograde inversion",
    augmentation:"augmentation",diminution:"diminution",fragmentation:"fragmentation",riff:"riff",ostinato:"ostinato",groundBass:"ground bass",vamp:"vamp",progRepeat:"repeated progression",
    imitation:"imitation",canon:"canon",stretto:"stretto",callResponse:"call and response",hocket:"hocket",melodyAcc:"melody and accompaniment",continuo:"bass line under chords (continuo)",
    together:"hands together",parallel:"parallel motion",contrary:"contrary motion",octaves:"hands in octaves"};
  const q2=x=>Math.round(x*2)/2,eqA=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  function lineOf(gs,left,unit){return gs.map((g,k)=>({m:left?g.ms[0]:g.ms[g.ms.length-1],t:g.t,len:k+1<gs.length?(gs[k+1].t-g.t)/unit:2,size:g.ms.length,ms:g.ms}))}
  function motifs(seq,keyPc){const out=[],N=seq.length,used=new Set();
    const dg=m=>{const r=((m-keyPc)%12+12)%12;let k=MAJ.indexOf(r);if(k<0)k=MAJ.indexOf(r-1);return Math.floor((m-keyPc)/12)*7+k};
    const cell=(i,L)=>{const s=seq.slice(i,i+L),iv=s.slice(1).map((x,k)=>x.m-s[k].m),st=s.slice(1).map((x,k)=>dg(x.m)-dg(s[k].m)),ry=s.slice(0,-1).map(x=>q2(x.len));return{i,L,iv,st,ry,m0:s[0].m}};
    const lively=c=>new Set(c.iv.reduce((a,x)=>(a.push(a[a.length-1]+x),a),[0])).size>=3&&(c.iv.some(x=>Math.abs(x)>=3)||c.iv.some((x,k)=>k&&Math.sign(x)&&Math.sign(c.iv[k-1])&&Math.sign(x)!==Math.sign(c.iv[k-1])));
    const rel=(a,b)=>{const neg=x=>x.map(v=>-v),rev=x=>[...x].reverse(),sameR=eqA(a.ry,b.ry),aug=eqA(a.ry.map(x=>x*2),b.ry),dim=eqA(a.ry.map(x=>x/2),b.ry);
      const rk=sameR?null:aug?"augmentation":dim?"diminution":null;if(!sameR&&!rk)return null;
      if(eqA(a.iv,b.iv))return rk||(a.m0===b.m0?"exact":"transposed");
      if(!rk&&eqA(a.st,b.st))return"tonal";
      if(!rk&&eqA(neg(a.iv),b.iv))return"inversion";
      if(!rk&&!eqA(rev(neg(a.iv)),a.iv)&&eqA(rev(neg(a.iv)),b.iv))return"retrograde";
      if(!rk&&!eqA(rev(a.iv),a.iv)&&eqA(rev(a.iv),b.iv))return"retroInv";return null};
    for(let pass=0;pass<2;pass++){let best=null;
      for(const L of[6,5,4])for(let i=0;i+L<=N;i++){if([...Array(L)].some((_,k)=>used.has(i+k)))continue;const a=cell(i,L);if(!lively(a))continue;const hits=[];
        for(let j=i+L;j+L<=N;j++){if([...Array(L)].some((_,k)=>used.has(j+k)))continue;const r=rel(a,cell(j,L));if(r){hits.push({j,r,d:seq[j].m-a.m0});j+=L-1}}
        if(hits.length&&(!best||hits.length*L>best.hits.length*best.L))best={i,L,a,hits}}
      if(!best)break;const uses={};let prevEnd=best.i+best.L;
      /* a transposed return straight after the last one is a sequence */
      for(const h of best.hits){let r=h.r==="tonal"?"transposed":h.r;
        if(r==="transposed"&&h.j<=prevEnd+1)r=h.r==="tonal"?"tonalSequence":"sequence";
        uses[r]=(uses[r]||0)+1;prevEnd=h.j+best.L;for(let k=0;k<best.L;k++)used.add(h.j+k)}
      for(let k=0;k<best.L;k++)used.add(best.i+k);
      /* fragmentation: the motif's first three notes on their own (same intervals and rhythm), outside its full returns */
      const F=Math.max(3,Math.ceil(best.L/2)),fa=cell(best.i,F);for(let j=0;j+F<=N;j++){if([...Array(F)].some((_,k)=>used.has(j+k)))continue;const c=cell(j,F);if(eqA(c.iv,fa.iv)&&eqA(c.ry,fa.ry)){uses.fragmentation=(uses.fragmentation||0)+1;j+=F-1}}
      out.push({notes:best.L,count:best.hits.length+1,intervals:best.a.iv,rhythm:best.a.ry,uses,at:best.i})}
    return out}
  /* the same group (keys and rhythm) over and over, straight after itself */
  function ostinato(seq){const N=seq.length;let best=null;
    for(let L=1;L<=8;L++)for(let i=0;i+L*3<=N;i++){let reps=1;
      /* same keys, and about the same length (within a third: live playing is never exact); the last key's length isn't known */
      const same=(a,b)=>seq[a].ms.join(",")===seq[b].ms.join(",")&&(b===N-1||Math.abs(seq[a].len-seq[b].len)<=Math.max(.35,seq[a].len*.35));
      while(i+(reps+1)*L<=N&&[...Array(L)].every((_,q)=>same(i+q,i+reps*L+q)))reps++;
      const notes=seq.slice(i,i+L).reduce((t,x)=>t+x.size,0),distinct=new Set(seq.slice(i,i+L).map(x=>x.ms.join(","))).size,single=seq.slice(i,i+L).every(x=>x.size===1),blocks=seq.slice(i,i+L).every(x=>x.size>=3);if(reps>=3&&notes>=2&&!blocks&&distinct>=(single?3:2)&&(!best||reps*L>best.reps*best.L))best={i,L,reps,notes}}
    return best}
  function between(R,L,G,unit){if(!R.length||!L.length)return null;const out={};
    const both=G.filter(g=>g.ns.some(n=>n.left===0)&&g.ns.some(n=>n.left===1));
    /* outer voices moving together: compare each struck-together pair with the previous one */
    const pairs=both.map(g=>({r:Math.max(...g.ns.filter(n=>!n.left).map(n=>n.midi)),l:Math.min(...g.ns.filter(n=>n.left).map(n=>n.midi))}));
    let par=0,con=0,obl=0,oct=0;pairs.forEach((p,k)=>{if((p.r-p.l)%12===0)oct++;if(!k)return;const a=Math.sign(p.r-pairs[k-1].r),b=Math.sign(p.l-pairs[k-1].l);if(a&&b&&a===b)par++;else if(a&&b)con++;else if(a||b)obl++});
    const mv=par+con+obl;out.motion=pairs.length>=4&&oct>=pairs.length*.8?"octaves":mv>=5?(par>=mv*.75?"parallel":con>=mv*.75?"contrary":null):null;
    /* imitation: a cell of four or more notes in one hand played again in the other, later */
    const iv=s=>s.slice(1).map((x,k)=>x.m-s[k].m),ry=s=>s.slice(0,-1).map(x=>q2(x.len));let im=null;
    /* the copied cell must have a shape of its own (a leap or a turn, 3+ notes): a plain scale matches any scale */
    const shaped=s=>{const v=iv(s);return new Set(s.map(x=>x.m)).size>=3&&(v.some(x=>Math.abs(x)>=3)||v.some((x,k)=>k&&x&&v[k-1]&&Math.sign(x)!==Math.sign(v[k-1])))};
    for(const[A,B,lead]of[[R,L,"R"],[L,R,"L"]])for(let i=0;i+4<=A.length&&!im;i++){if(!shaped(A.slice(i,i+4)))continue;for(let j=0;j+4<=B.length;j++){if(B[j].t<=A[i].t+30)continue;
      if(!eqA(iv(A.slice(i,i+4)),iv(B.slice(j,j+4)))||!eqA(ry(A.slice(i,i+4)),ry(B.slice(j,j+4))))continue;let n=4;
      while(i+n<A.length&&j+n<B.length&&A[i+n].m-A[i+n-1].m===B[j+n].m-B[j+n-1].m)n++;
      const delay=(B[j].t-A[i].t)/unit,span=(A[i+3].t-A[i].t)/unit;im={lead,notes:n,delay:q2(delay),interval:B[j].m-A[i].m,kind:n>=8?"canon":delay<span?"stretto":"imitation"};break}}
    if(im)out.imitation=im;
    /* who plays when: phrases separated by rests of two beats or more */
    const ph=G.length?(()=>{const p=[];for(const g of G){const h=g.ns.every(n=>n.left)?"L":g.ns.every(n=>!n.left)?"R":"B",x=p[p.length-1];if(x&&x.h===h&&g.t-x.e<unit*4)x.e=g.t;else p.push({h,s:g.t,e:g.t,n:1})}return p})():[];
    const hs=ph.map(p=>p.h).filter(h=>h!=="B"),alt=hs.slice(1).filter((h,k)=>h!==hs[k]).length;
    const singles=G.filter(g=>g.ns.length===1).length;
    if(G.length>=8&&singles>=G.length*.9&&alt>=G.length*.5&&ph.length>=G.length*.6)out.texture="hocket";
    else if(ph.length>=4&&ph.every(p=>p.h!=="B")&&alt>=3&&ph.filter(p=>p.h==="R").length>=2)out.texture="callResponse";
    else{const rChords=R.filter(x=>x.size>=3).length,lSingles=L.filter(x=>x.size===1).length,rSingles=R.filter(x=>x.size===1).length,lMulti=L.filter(x=>x.size>=2).length;
      if(rChords>=R.length*.6&&lSingles>=L.length*.7&&new Set(L.map(x=>x.m)).size>=3)out.texture="continuo";
      else if(rSingles>=R.length*.7&&lMulti>=L.length*.5&&R.length>=4)out.texture="melodyAcc";
      else if(both.length>=G.length*.7)out.texture="together"}
    return out}
  function formOf(HG,unit,keyPc,chords){const f={motifs:[],ostinato:[],between:null,progression:null};
    for(const left of[0,1]){const seq=lineOf(HG[left]||[],left,unit);if(seq.length<4)continue;const h=left?"L":"R";
      for(const m of motifs(seq,keyPc))f.motifs.push({hand:h,...m});
      const o=ostinato(seq);if(o){const span=seq.slice(o.i,o.i+o.L).reduce((t,x)=>t+x.len,0),t1=seq[o.i].t,t2=seq[Math.min(seq.length-1,o.i+o.L*o.reps-1)].t;
        const under=new Set(chords.filter(c=>c._r.end>=t1&&c._r.start<=t2).map(c=>c.root+c.type)).size;
        f.ostinato.push({hand:h,kind:left&&o.notes>=4&&under>=2&&span>=8?"groundBass":!left&&o.notes>=3?"riff":"ostinato",notes:o.notes,reps:o.reps})}}
    /* chords: two going back and forth (vamp), or a longer progression played again */
    const played=chords.filter(c=>!c.implied),ks=played.map(c=>c.root+c.type);for(const L of[2,3,4]){if(f.progression)break;for(let i=0;i+2*L<=ks.length;i++){let r=1;while(i+(r+1)*L<=ks.length&&eqA(ks.slice(i,i+L),ks.slice(i+r*L,i+(r+1)*L)))r++;
      if(r>=2&&new Set(ks.slice(i,i+L)).size===L){f.progression={kind:L===2?"vamp":"progRepeat",chords:L,reps:r,degrees:played.slice(i,i+L).map(c=>c.deg),names:played.slice(i,i+L).map(c=>chordSym(c))};break}}}
    return f}
  const formText=f=>{if(!f)return"";const parts=[];
    for(const m of f.motifs){const u=Object.entries(m.uses).map(([k,n])=>FORM_NAMES[k]+(n>1?" ×"+n:"")).join(", ");parts.push((m.hand==="L"?"LH":"RH")+" motif ("+m.notes+" notes) ×"+m.count+(u?": "+u:""))}
    for(const o of f.ostinato)parts.push((o.hand==="L"?"LH ":"RH ")+FORM_NAMES[o.kind]+" ×"+o.reps);
    if(f.progression)parts.push(FORM_NAMES[f.progression.kind]+" ("+(f.progression.names||f.progression.degrees.map(d=>d===null?"?":RN[d])).join(" ")+") ×"+f.progression.reps);
    const b=f.between;if(b){if(b.texture)parts.push(FORM_NAMES[b.texture]);if(b.imitation)parts.push(FORM_NAMES[b.imitation.kind]+" ("+(b.imitation.lead==="R"?"LH":"RH")+" follows "+b.imitation.delay/2+" beats later)");if(b.motion)parts.push(FORM_NAMES[b.motion])}
    return parts.join(" · ")};

  /* ---------------- reading a stretch of playing ---------------- */
  /* notes: [{t ms, midi, left 0/1, dur ms or null}], ctx: {src, bpm, fifths, beats} */
  function read(notes,ctx){
    if(notes.length<3)return{chords:[],lines:[],links:[]};
    const bpm=ctx.bpm||detectBpm(notes.map(n=>n.t))||80,unit=30000/bpm,fifths=ctx.fifths??guessFifths(notes),keyPc=KEYPC(fifths);
    /* a brushed key (very soft and very short) is left out; then every note gets its role (classify) */
    notes=notes.filter(n=>!(n.v&&n.v<=12&&n.dur&&n.dur<60)).map(n=>({...n}));classify(notes,unit);
    const G=groupsOf(notes),t0=notes.reduce((a,n)=>Math.min(a,n.t),Infinity);
    /* the groups chords are read from: only chord notes, except in a stretch (between long pauses) that has none */
    const gap=Math.max(1800,unit*8),CG=[];{let sec=[];const flushSec=()=>{const any=sec.some(g=>g.ns.some(n=>n.role==="chord"));
        for(const g of sec){const ns=any?g.ns.filter(n=>n.role==="chord"):g.ns.filter(n=>n.role!=="cluster");if(ns.length)CG.push({...g,ns,line:!any})}sec=[]};
      for(const g of G){if(sec.length&&g.t-sec[sec.length-1].last>gap)flushSec();sec.push(g)}flushSec()}
    const R=regions(CG,unit);
    /* a suspension or appoggiatura: a short chord whose one odd note steps into the next chord's note is that chord */
    for(let i=0;i+1<R.length;i++){const A=R[i],B=R[i+1];if(A.groups.some(g=>g.line)||B.start-A.end>unit*4||A.end-A.start>unit*4)continue;
      const sa=new Set(A.groups.flatMap(g=>g.ns.map(n=>n.midi%12))),sb=new Set(B.groups.flatMap(g=>g.ns.map(n=>n.midi%12))),xa=[...sa].filter(p=>!sb.has(p)),xb=[...sb].filter(p=>!sa.has(p));
      if(xa.length===1&&xb.length===1&&[1,2,10,11].includes((xa[0]-xb[0]+12)%12)){A.groups.forEach(g=>g.ns.forEach(n=>{if(n.midi%12===xa[0])n.role="suspension"}));B.groups=[...A.groups,...B.groups];B.start=A.start;R.splice(i,1);i--}}
    /* each chord lasts until the next one starts (or its stretch ends), so the melody over it is heard against it */
    R.forEach((r,i)=>{const nx=R[i+1],lim=nx?nx.start-1:Infinity,after=notes.filter(n=>n.t>r.end&&n.t<lim&&n.t-r.end<gap);if(after.length)r.end=Math.max(...after.map(n=>n.t))});
    const noteRoles={};for(const n of notes)noteRoles[n.role]=(noteRoles[n.role]||0)+1;
    /* a 7th chord read only from lines that move by step (scales) is a triad with passing notes: the 7th is just passed through */
    const TRIAD={maj7:"maj",dom7:"maj",min7:"min",hdim7:"dim",dim7:"dim"};
    for(const r of R){if(!TRIAD[r.type]||r.groups.some(isChord))continue;let st=0,all=0;
      for(const left of[0,1]){const ms=r.groups.flatMap(g=>g.ns.filter(n=>n.left===left).map(n=>n.midi));for(let k=1;k<ms.length;k++){all++;if(Math.abs(ms[k]-ms[k-1])<=2)st++}}
      if(all>=3&&st>=all*.7){r.type=TRIAD[r.type];r.tpl=r.tpl.slice(0,3)}}
    const degOf=root=>{const r=((root-keyPc)%12+12)%12,i=MAJ.indexOf(r);return{deg:i<0?null:i,rel:r}};
    const regionAt=t=>R.find(r=>t>=r.start-30&&t<=r.end+30)||null;
    /* one hand's groups inside a region (keys of that hand struck together; fast rising runs ending in a held note are a roll) */
    const handGroups=(r,left)=>{const gs=[];for(const g of r.groups){const ms=g.ns.filter(n=>n.left===left).map(n=>n.midi);if(ms.length)gs.push({t:g.t,ms})}
      for(let i=0;i+2<gs.length;i++){let j=i;while(j+1<gs.length&&gs[j+1].t-gs[j].t<90&&gs[j+1].ms[0]>gs[j].ms[gs[j].ms.length-1]&&gs[j].ms.length===1&&gs[j+1].ms.length===1)j++;
        if(j-i>=2){const ms=gs.slice(i,j+1).map(g=>g.ms[0]);if(ms[ms.length-1]-ms[0]<=12){gs.splice(i,j-i+1,{t:gs[i].t,ms,rolled:true})}}}
      return gs};
    const rhythmOfGroups=gs=>{if(!gs.length)return null;const pos=gs.map(g=>(g.t-t0)/unit),lens=gs.map((g,k)=>k+1<gs.length?(gs[k+1].t-g.t)/unit:(k?(g.t-gs[k-1].t)/unit:2));return rhythm(pos,lens)};
    const K=["Gb","Db","Ab","Eb","Bb","F","C","G","D","A","E","B","Fs"][Math.max(-6,Math.min(6,fifths))+6],key=K==="Gb"?"Fs":K;
    const HG={},figs={};
    for(const left of[0,1]){const gs=[];for(const g of G){const ns=g.ns.filter(n=>n.left===left);if(ns.length)gs.push({t:g.t,ms:ns.map(n=>n.midi),dur:ns[0].dur,ns})}HG[left]=gs;
      const ca=t=>{const r=regionAt(t);return r?{root:r.root,tpl:r.tpl}:null};figs[left]=gs.length?handFigures(gs,unit,ca,left):[]}
    const chords=R.map(r=>{const d=degOf(r.root),hands={};
      for(const[h,left]of[["R",0],["L",1]]){const gs=handGroups(r,left);if(!gs.length)continue;
        const hn=r.groups.flatMap(g=>g.ns.filter(n=>n.left===left)),fg={};for(const f of figs[left])if(f.t>=r.start-1&&f.t<=r.end+1)fg[f.fig]=(fg[f.fig]||0)+1;
        hands[h]={figures:fg,dynamics:dynamics(hn),articulation:articulation(r.groups.map(g=>g.ns.filter(n=>n.left===left).sort((a,b)=>b.midi-a.midi)[0]).filter(Boolean)),fig:figure(gs,r.tpl,r.root,unit),...voicingOf(gs,r.root,r.type,r.tpl,unit),rhythm:rhythmOfGroups(gs),notes:gs.reduce((t,g)=>t+g.ms.length,0)}}
      const hand=hands.R&&hands.L?"both":hands.R?"R":"L",main=hands.R&&hands.R.fig&&(hands.R.fig!=="passing"||!hands.L)?"R":hands.L?"L":"R",m=hands[main]||{};
      /* implied: no hand played two or more keys together, so the chord is read from a single line */
      const implied=!r.groups.some(isChord);
      const cell={chord:r.type,inv:m.inv??undefined,space:m.space,fig:m.fig||undefined,move:m.move||undefined,step:m.step||undefined,rhy:m.rhythm&&m.rhythm.id||undefined,time:ctx.beats?String(ctx.beats):undefined,key,hand};
      if(hand==="both"){const l=hands.L;cell.lfig=LFIG[l.fig]||undefined;cell.lrhy=l.rhythm&&l.rhythm.id||undefined}
      for(const k in cell)if(cell[k]===undefined||cell[k]===null)delete cell[k];
      const bassNote=r.groups[0].ns[0].midi,lastG=r.groups[r.groups.length-1].ns;
      /* the voicing (Carter): every key of the chord as played, where it is, its job in the chord; the bass on its own */
      const keyMap=new Map();for(const g of r.groups)for(const n of g.ns){const k=keyMap.get(n.midi)||{m:n.midi,n:noteName(n.midi),h:n.left?"L":"R",tone:toneName(n.midi,r.root,r.type),times:0};k.times++;keyMap.set(n.midi,k)}
      const keys=[...keyMap.values()].sort((a,b)=>a.m-b.m),voicing={keys,bass:keys.length?keys[0].n:null,inv:m.inv??null,shapes:m.shapes||[],move:m.moveAll||null,step:m.step||null,top:m.top||null};
      return{k:"chord",at:r.start,v:VERSION,d:Date.now(),s:ctx.src,main,root:PCN[r.root],type:r.type,deg:d.deg,rel:d.rel,implied,cell,voicing,tag:window.patternMatrix?patternMatrix.tag(cell):"",
        hands:Object.fromEntries(Object.entries(hands).map(([h,x])=>[h,{fig:x.fig,inv:x.inv,space:x.space,move:x.move,step:x.step,units:x.rhythm&&x.rhythm.units,rhythm:x.rhythm&&x.rhythm.name,figures:x.figures,dynamics:x.dynamics,articulation:x.articulation}])),
        /* balance between the hands: is one louder? the top note of chords brought out? */
        balance:hands.R&&hands.L&&hands.R.dynamics&&hands.L.dynamics?(hands.R.dynamics.mean-hands.L.dynamics.mean>=8?"right hand louder":hands.L.dynamics.mean-hands.R.dynamics.mean>=8?"left hand louder":"even"):null,
        topOut:(()=>{const c=r.groups.filter(g=>g.ns.length>=3&&g.ns.every(n=>n.v));if(c.length<2)return null;return c.filter(g=>g.ns[g.ns.length-1].v>=Math.max(...g.ns.slice(0,-1).map(n=>n.v))+10).length>=c.length*.6})(),
        _r:r,_bass:bassNote,_top:Math.max(...lastG.map(n=>n.midi)),_lo:Math.min(...lastG.map(n=>n.midi)),_firstTop:Math.max(...r.groups[0].ns.map(n=>n.midi))}});
    /* links: each chord to the next, when they follow straight on */
    const links=[];for(let i=1;i<chords.length;i++){const a=chords[i-1],b=chords[i];if(b._r.start-a._r.end>Math.max(1800,unit*8))continue;
      const mainA=a.main==="L"?1:0,lastA=a._r.groups.slice().reverse().find(g=>g.ns.some(n=>n.left===mainA)),firstB=b._r.groups.find(g=>g.ns.some(n=>n.left===mainA));
      const pa=new Set(a._r.groups[a._r.groups.length-1].ns.map(n=>n.midi%12)),pb=new Set(b._r.groups[0].ns.map(n=>n.midi%12));
      links.push({k:"link",at:b._r.start,v:VERSION,d:Date.now(),s:ctx.src,key,hand:a.main,
        from:{deg:a.deg,rel:a.rel,type:a.type,inv:a.cell.inv??null,fig:a.cell.fig||null},to:{deg:b.deg,rel:b.rel,type:b.type,inv:b.cell.inv??null,fig:b.cell.fig||null},
        /* bass and top: the playing hand's lowest and highest notes, from the end of one chord to the start of the next;
           low: the lowest note of all (the bass line) */
        ...(()=>{const ha=lastA?lastA.ns.filter(n=>n.left===mainA).map(n=>n.midi):[],hb=firstB?firstB.ns.filter(n=>n.left===mainA).map(n=>n.midi):[];
          return ha.length&&hb.length?{bass:Math.min(...hb)-Math.min(...ha),top:Math.max(...hb)-Math.max(...ha)}:{bass:0,top:0}})(),
        low:b._bass-a._lo,common:[...pa].filter(p=>pb.has(p)).length,
        joint:lastA&&firstB?firstB.ns.filter(n=>n.left===mainA)[0].midi-lastA.ns.filter(n=>n.left===mainA).slice(-1)[0].midi:null,
        implied:a.implied||b.implied})}
    /* melody lines: four or more single notes in a row in one hand, without long gaps */
    const lines=[];
    for(const left of[0,1]){const gs=HG[left];
      let run=[];const flush=()=>{if(run.length>=4||run.length===3&&figs[left].some(f=>f.t===run[0].t))lines.push({left,gs:run});run=[]};
      for(const g of gs){if(g.ms.length!==1){flush();continue}if(run.length&&g.t-run[run.length-1].t>Math.max(1500,unit*4))flush();run.push(g)}flush()}
    const lineRecs=lines.map(({left,gs})=>{
      const pos=gs.map(g=>(g.t-t0)/unit),lens=gs.map((g,k)=>k+1<gs.length?(gs[k+1].t-g.t)/unit:(g.dur?g.dur/unit:(k?(g.t-gs[k-1].t)/unit:2)));
      const u=units(pos,lens),line=gs.map((g,i)=>({midi:g.ms[0],t:g.t,len:lens[i],pos:u.units[i].split("@")[1]}));
      const rs=line.map(n=>regionAt(n.t)),chordAt=i=>rs[i]?{root:rs[i].root,tpl:rs[i].tpl,id:rs[i]}:null;
      const cache=new Map(),wrap=r=>{if(!r)return null;if(!cache.has(r))cache.set(r,{root:r.root,tpl:r.tpl});return cache.get(r)};
      const ca=i=>wrap(rs[i]),na=i=>{const r=rs[i];if(!r)return null;const j=R.indexOf(r);return wrap(R[j+1]||null)};
      const ro=roles(line,ca,na,keyPc),count={};ro.forEach(x=>count[x]=(count[x]||0)+1);
      const sh=shape(line),last=line[line.length-1],lr=rs[rs.length-1];
      const tone=lr?({0:"root",3:"3rd",4:"3rd",6:"5th",7:"5th",8:"5th",9:"6th",10:"7th",11:"7th"})[((last.midi-lr.root)%12+12)%12]||"other":"no chord";
      const firstR=rs.find(Boolean),implied=rs.some(Boolean)&&rs.every(r=>!r||!r.groups.some(g=>g.ns.length>=2||g.ns.some(n=>n.left!==left)));
      const sc=scaleOf(line.map(n=>n.midi%12),{chordRoot:firstR?firstR.root:null,tonic:keyPc,last:last.midi%12,first:line[0].midi%12});
      const rh=rhythm(pos,lens),ns=gs.map((g,i)=>({...g.ns[0],pos:line[i].pos})),t1=gs[0].t,t2=gs[gs.length-1].t;
      const fg={};for(const f of figs[left])if(f.t>=t1-1&&f.t<=t2+1)fg[f.fig]=(fg[f.fig]||0)+1;
      return{k:"line",at:t1,figures:fg,dynamics:dynamics(ns),articulation:articulation(ns),v:VERSION,d:Date.now(),s:ctx.src,hand:left?"L":"R",key,notes:line.length,roles:count,roleSeq:ro,...sh,
        landing:{tone,carries:new Set(rs.filter(Boolean)).size>1},scale:sc,units:rh.units,rhythm:rh.name,implied}});
    const clean=c=>{const x={...c};for(const k of Object.keys(x))if(k[0]==="_")delete x[k];return x};
    const form=formOf(HG,unit,keyPc,chords);form.between=between(lineOf(HG[0],0,unit),lineOf(HG[1],1,unit),G,unit);
    return{bpm,key,chords:chords.map(clean),lines:lineRecs,links,form,roles:noteRoles}}
  const LFIG={root:"root",octave:"octave",rootFifth:"rootFifth",broken:"broken",block:"block",split:"split",stride:"split",brUp:"broken",arp1Up:"broken"};
  /* the major key the notes fit best; ties go to the key already in use (live playing), then the first bass note as tonic */
  function guessFifths(notes,prefer){let best=0,bs=-Infinity;const t0=notes[0].t,firstBass=Math.min(...notes.filter(n=>n.t-t0<60).map(n=>n.midi))%12,first=notes[0].midi%12,lo=Math.min(...notes.map(n=>n.midi))%12;
    for(let f=-6;f<=6;f++){const t=KEYPC(f),s=notes.filter(n=>MAJ.includes(((n.midi-t)%12+12)%12)).length*10+(f===prefer?4:0)+(t===firstBass?3:0)+(t===lo?1:0)+(t===first?1:0)-Math.abs(f)*.1;if(s>bs){bs=s;best=f}}return best}

  /* ---------------- keeping records ---------------- */
  const PLAYED="mxPlayed",LINKS="mxLinks";
  const load=k=>{try{const x=JSON.parse(k==="mxScores"&&window.bigStore?bigStore.get(k):localStorage.getItem(k));return Array.isArray(x)?x:[]}catch(e){return[]}};
  const store=(k,list,cap)=>{const all=load(k).concat(list);if(all.length>cap)all.splice(0,all.length-cap);try{localStorage.setItem(k,JSON.stringify(all))}catch(e){}};
  let last={chord:null,line:null,bpm:null};
  /* ---- live playing (Free play, Jazz improv) ----
     Carter, 2026-12-05: the chord shown on the Free play screen is guessed instantly while you play, but nothing goes into
     Patterns or Statistics until the piece is over (an 8 s silence, leaving the screen, or ending it from code) and the
     whole piece has been analysed: chords, links, lines and form are read with everything before and after them in view,
     the pattern plays spotted while playing are counted, and the time analysis (time-analysis.js) is kept with it. */
  let buf=[],keyNow,lastCtx=null,endTimer=null,lastNoteAt=0;
  /* ---- passages: the raw playing is kept so any passage can be re-read later (Carter, 2026-12-05), with hindsight
     or with newer rules. A passage = one piece, up to an 8 s break. localStorage "mxPassages": newest 40, ≤15000 notes.
     Each note [ms from the passage start, midi, ms held, velocity, left hand 1/0, pedal 1/0]; ped = [[ms, down 1/0]]
     (every pedal press and lift); time = the time analysis. Records made from a passage carry its id (ps), so a re-read
     replaces them. Pattern plays spotted while playing wait in passage.plays (kept in memory only) until the end. */
  const PASS="mxPassages";let passage=null,pedNow=0;
  /* pieces of written music read for their figures (Carter, 2026-12-08) are kept apart, in "mxScores" (newest 12,
     ≤30000 notes), so they never push your own playing out; they're marked s:"xml" and are not your playing stats */
  const SPASS="mxScores";
  const passes=()=>[...load(PASS),...load(SPASS)].sort((a,b)=>a.d-b.d);
  const forStore=p=>{const{plays,...rest}=p;return rest};
  function savePass(p){const xml=p.s==="xml",K=xml?SPASS:PASS,all=load(K).filter(x=>x.id!==p.id);all.push(forStore(p));while(all.length>(xml?12:40)||all.length>1&&all.reduce((a,x)=>a+x.notes.length,0)>(xml?30000:15000))all.shift();try{if(xml&&window.bigStore)bigStore.set(K,JSON.stringify(all));else localStorage.setItem(K,JSON.stringify(all))}catch(e){}}
  /* a piece of written music (a Music library MusicXML score) read like your playing: each written note becomes a note
     at the score's tempo (left hand = the lower staff), on an exact beat grid, then chords and figures are read over it */
  /* a score as a passage (not saved): notes at the score tempo on an exact beat grid */
  function scorePass(piece){if(!piece||!piece.xml||typeof parseScore!=="function"||typeof buildTimeline!=="function")return null;
    const score=parseScore(piece.xml),tl=buildTimeline(score,{repeats:false}),bpm=tl.base||score.tempo||80,q=60000/bpm,m0=score.measures[0]||{beats:4,type:4};
    const all=[...tl.notes,...tl.other].sort((a,b)=>a.at-b.at||a.midi-b.midi),ns=all.slice(0,3000);if(ns.length<3)return null;
    const id="xml:"+piece.id;
    const six=m0.type===8&&m0.beats%3===0;
    const p={id,d:Date.now(),s:"xml",name:piece.name,bpm,auto:false,beats:six?m0.beats/2:Math.round(m0.beats*4/m0.type)||4,metro:true,grid:0,fifths:m0.fifths??0,t0:0,meterFix:six?"6/8":null,
      notes:ns.map(n=>[Math.round(n.at*q),n.midi,Math.max(1,Math.round(n.dur*q)),64,n.staff>1?1:0,0]),ped:[],chords:"",plays:[],cut:all.length>ns.length?all.length:undefined};
    return p}
  function scorePiece(piece){const p=scorePass(piece);if(!p)return null;const old=passes().find(x=>x.id===p.id);
    if(old&&old.v===VERSION&&old.notes.length===p.notes.length&&old.figures&&old.figures.v===2)return p.id;
    savePass(p);reread(p.id);return p.id}
  /* every piece in the Music library read for its figures in the background (Carter, 2026-12-08). Only the figures are
     kept, per piece, in "mxScoreFigs" {pieceId: {k, v, name, d, key, figures}}, so there's no cap on how many pieces;
     a piece is read again when it changes or the reading rules do, and a piece removed from the library is dropped */
  const SFIG="mxScoreFigs",sfLoad=()=>{try{return JSON.parse((window.bigStore?bigStore.get(SFIG):localStorage.getItem(SFIG))||"{}")||{}}catch(e){return{}}},
    sfSave=all=>{if(window.bigStore)bigStore.set(SFIG,JSON.stringify(all));else localStorage.setItem(SFIG,JSON.stringify(all))};
  const sfKey=pc=>pc.id+":"+pc.xml.length+":"+VERSION+":"+(window.figures?figures.SET.SAME+"/"+figures.SET.MIN_NOTES:"");
  function scoreFigures(piece){const all=sfLoad(),k=sfKey(piece);if(all[piece.id]&&all[piece.id].k===k)return all[piece.id];
    const p=scorePass(piece);let e={k,v:VERSION,name:piece.name,d:Date.now(),key:null,figures:null};
    if(p){try{const ns=passNotes(p),r=read(ns,{src:"xml",bpm:p.bpm,beats:p.beats,fifths:p.fifths});
      const time=window.timeRead?timeRead.analyse(ns,[],timeOpts(p,r)):null;
      const harmony=window.chordRead?chordRead.analyse(ns,[],{time,bpm:r.bpm,keyPc:KEYPC(p.fifths??guessFifths(ns))}):null;
      const fig=window.figures?figures.analyse(ns,{time,harmony,bpm:r.bpm,keyPc:harmony?harmony.key:null}):null;
      e.key=harmony?harmony.keyName||null:null;e.figures=window.figures?figures.store(fig):null}catch(x){console.warn("score figures",piece.name,x)}}
    const cur=sfLoad();cur[piece.id]=e;try{sfSave(cur)}catch(x){console.warn("score figures: storage full")}return e}
  let scan=null;
  /* reads the pieces that need it one at a time, in idle moments, so the page stays smooth; onStep(done, total) */
  function scoreScan(pieces,onStep){if(scan)scan.stop=true;const me=scan={stop:false};const ids=new Set(pieces.map(p=>p.id));
    {const all=sfLoad();let ch=false;for(const id in all)if(!ids.has(id)){delete all[id];ch=true}if(ch)try{sfSave(all)}catch(e){}}
    const todo=pieces.filter(p=>{const e=sfLoad()[p.id];return!e||e.k!==sfKey(p)}),total=pieces.length;let i=0;
    const later=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:1500}):setTimeout(f,60);
    const step=()=>{if(me.stop)return;if(i>=todo.length){if(onStep)onStep(total,total);scan=null;return}try{scoreFigures(todo[i])}catch(e){}i++;if(onStep)onStep(total-todo.length+i,total);later(step)};
    if(onStep)onStep(total-todo.length,total);later(step);return todo.length}
  const scoreFigs=()=>Object.entries(sfLoad()).map(([pid,e])=>({id:"xml:"+pid,s:"xml",name:e.name,d:e.d,figures:e.figures,key:e.key}));
  function passAdd(notes,ctx){const t0=passage?passage.t0:notes[0].t;
    if(!passage)passage={id:"ps"+Date.now().toString(36)+Math.floor(Math.random()*1e3),d:Date.now(),s:ctx.src,bpm:ctx.bpm||null,auto:!!ctx.auto,beats:ctx.beats||null,metro:!!ctx.metro,grid:ctx.grid??null,fifths:ctx.fifths??null,t0,notes:[],ped:pedNow?[[0,1]]:[],chords:"",plays:[]};
    if(passage.notes.length<3000)passage.notes.push(...notes.slice(0,3000-passage.notes.length).map(n=>[Math.round(n.t-t0),n.midi,n.dur==null?null:Math.round(n.dur),n.v||0,n.left?1:0,n.ped?1:0]));
    if(ctx.bpm)passage.bpm=ctx.bpm;if(ctx.metro){passage.metro=true;passage.grid=ctx.grid??passage.grid;passage.beats=ctx.beats||passage.beats}savePass(passage)}
  /* key releases and the pedal arrive as they happen, so the kept playing has every key's length and every pedal move */
  function release(midi,t){const fix=(arr,get,set)=>{for(let i=arr.length-1;i>=0;i--){const x=arr[i];if(get(x).midi===midi&&get(x).t<=t){if(get(x).dur==null)set(x,t-get(x).t);return}}};
    if(passage)fix(passage.notes,x=>({midi:x[1],dur:x[2],t:x[0]+passage.t0}),(x,d)=>{x[2]=Math.max(0,Math.round(d))});
    fix(buf,x=>x,(x,d)=>{x.dur=d})}
  function pedal(v,t){pedNow=v?1:0;if(passage){const last=passage.ped[passage.ped.length-1];if(!last||last[1]!==pedNow)passage.ped.push([Math.max(0,Math.round(t-passage.t0)),pedNow])}}
  const passNotes=p=>p.notes.map(([t,midi,dur,v,left,ped])=>p.s==="xml"?{t,midi,dur,v:v||null,left,ped:!!ped,written:true}:{t,midi,dur,v:v||null,left,ped:!!ped});
  const anyFormOf=f=>f&&(f.motifs.length||f.ostinato.length||f.progression||f.between&&(f.between.texture||f.between.imitation||f.between.motion));
  /* read a kept passage again with the current rules and the whole passage in view; its old records are replaced */
  function reread(id){const p=passes().find(x=>x.id===id);if(!p||p.notes.length<3)return null;
    let r;try{r=read(passNotes(p),{src:p.s,bpm:p.auto?null:p.bpm,beats:p.beats,fifths:p.fifths??undefined})}catch(e){console.warn("matrix re-read",e);return null}
    const tag=x=>({...x,ps:id,re:Date.now()}),f=r.form,anyForm=anyFormOf(f);
    const put=(k,list,cap)=>{if(p.s==="xml")return;const all=load(k).filter(x=>x.ps!==id).concat(list.map(tag));if(all.length>cap)all.splice(0,all.length-cap);try{localStorage.setItem(k,JSON.stringify(all))}catch(e){}};
    put(PLAYED,[...r.chords,...r.lines,...(anyForm?[{k:"form",v:VERSION,d:p.d,s:p.s,key:r.key,...f}]:[])],1500);put(LINKS,r.links,1000);
    /* the time analysis, from every key press and release and every pedal move */
    let time=null;try{if(window.timeRead)time=timeRead.analyse(passNotes(p),p.ped||[],timeOpts(p,r))}catch(e){console.warn("time analysis",e)}
    p.time=time;r.time=time;
    /* chords chosen with points over the whole piece (chord-read.js, Carter's decided chord rules 2026-12-07/08); kept with
       the piece only, alongside the older chord records, until Carter has tested it */
    let harmony=null;try{if(window.chordRead){const ns=passNotes(p);harmony=chordRead.analyse(ns,p.ped||[],{time,bpm:r.bpm,keyPc:KEYPC(p.fifths??guessFifths(ns))})}}catch(e){console.warn("chord points",e)}
    r.harmony=harmony;p.harmony=window.chordRead?chordRead.store(harmony):null;
    /* patterns of play, hand by hand (figures.js, Carter's figures spec 2026-12-08), read over the chords above */
    let fig=null;try{if(window.figures)fig=figures.analyse(passNotes(p),{time,harmony,bpm:r.bpm,keyPc:harmony?harmony.key:null})}catch(e){console.warn("figures",e)}
    /* texture labels (texture.js, Couturier's layers; Carter's "build it" 2026-12-09): per bar, and onto each figure before it is stored */
    let tex=null;try{if(window.texture)tex=texture.analyse(passNotes(p),{time,harmony,fig,bpm:r.bpm})}catch(e){console.warn("texture",e)}
    r.texture=tex;p.texture=window.texture?texture.store(tex):null;
    r.figures=fig;p.figures=window.figures?figures.store(fig):null;
    /* each hand cut into the small figures the app knows, with their settings (pieces.js, figures-as-slots part 1, Carter 2026-12-09) */
    let pcs=null;try{if(window.pieces)pcs=pieces.analyse(passNotes(p),{time,harmony,bpm:r.bpm,keyPc:harmony?harmony.key:null})}catch(e){console.warn("pieces",e)}
    r.pieces=pcs;p.pieces=window.pieces?pieces.store(pcs):null;
    /* frames: repeating orders of those pieces, with what filled each slot (frames.js, figures-as-slots parts 2–4, 2026-12-18) */
    let frs=null;try{if(window.frameFind&&p.pieces)frs=frameFind.analyseBars(p.pieces,time)}catch(e){console.warn("frames",e)}
    r.frames=frs;p.frames=frs;
    p.chords=passSummary(r);p.v=VERSION;p.re=Date.now();savePass(p);if(passage&&passage.id===id){passage.chords=p.chords;passage.time=time;passage.harmony=p.harmony;passage.texture=p.texture}
    try{dispatchEvent(new CustomEvent("matrix-reread",{detail:{id,...r}}))}catch(e){}return r}
  /* what the time analysis is told: the metronome's tempo, time signature and click grid when it was on; your own pick of time signature */
  function timeOpts(p,r){const o={chordTimes:r.chords.map(c=>c.at),meter:p.meterFix==="6/8"?"6/8":p.meterFix?parseInt(p.meterFix):null};
    if(p.metro&&p.bpm){const q=60000/p.bpm;o.metro=true;o.bpm=p.bpm;o.beats=p.beats;o.t0=p.grid!=null?((p.grid-p.t0)%q+q)%q-q:0}return o}
  function rereadAll(){return passes().map(p=>reread(p.id)).filter(Boolean).length}
  const passSummary=r=>r.chords.length?r.chords.map(chordSym).join(" → "):r.lines.length?r.lines.length+" line"+(r.lines.length>1?"s":"")+", no chords":"nothing found";
  /* pattern plays spotted while playing (patternlib.js) wait here until the piece is over */
  function holdPlays(plays){if(passage)passage.plays.push(...plays);else if(window.stats&&stats.addPlays)stats.addPlays(plays)}
  /* the piece is over: analyse it whole and only now save everything */
  const PIECE_END=8000;
  function end(){clearTimeout(endTimer);endTimer=null;const p=passage;passage=null;buf=[];if(!p)return null;
    savePass(p);const r=p.notes.length>=3?reread(p.id):null;
    if(p.plays.length&&window.stats&&stats.addPlays)stats.addPlays(p.plays);
    if(r){last={...last,roles:r.roles,chords:r.chords,chord:r.chords[r.chords.length-1]||last.chord,line:r.lines[r.lines.length-1]||last.line,form:anyFormOf(r.form)?r.form:null,time:r.time,harmony:r.harmony,figures:r.figures,ps:p.id,done:true};show()}
    try{dispatchEvent(new CustomEvent("matrix-piece",{detail:{id:p.id,...(r||{})}}))}catch(e){}
    /* BACHI reads the finished piece in the background, so the Analysis page has it ready (speed-up, 2026-12-09) */
    if(r&&window.bachi)setTimeout(()=>analysis.bachiBg(p.id),400);
    return r}
  /* (kept for older callers and tests: the display after a pause; nothing is saved) */
  function settle(){return null}
  function hear(notes,ctx){if(!notes.length)return null;const vs=notes.map(n=>n.v).filter(v=>v>0);if(vs.length)keepVel(vs);
    const start=Math.min(...notes.map(n=>n.t));
    /* a long silence: the piece before it is over */
    if(buf.length&&start-buf[buf.length-1].t>=PIECE_END)end();
    passAdd(notes,ctx);
    const prevN=buf.length;
    if(ctx.fifths===undefined||ctx.fifths===null){ctx={...ctx,fifths:guessFifths([...buf,...notes],prevN?keyNow:undefined)}}keyNow=ctx.fifths;lastCtx=ctx;
    buf=[...buf,...notes];if(buf.length>160)buf=buf.slice(-160);
    /* the instant guess for the screen */
    let r;try{r=read(buf,ctx)}catch(e){console.warn("matrix tag",e);return null}
    lastNoteAt=Math.max(...notes.map(n=>n.t));clearTimeout(endTimer);
    {const now=typeof performance!=="undefined"?performance.now():Date.now(),wait=Math.max(500,PIECE_END-(now-lastNoteAt));if(wait<PIECE_END*3)endTimer=setTimeout(end,wait)}
    let f=r.form;if(prevN){try{f=read(notes,ctx).form}catch(e){f=null}}
    const anyForm=anyFormOf(f);
    last={roles:r.roles,chords:r.chords.slice(-8),chord:r.chords[r.chords.length-1]||last.chord,line:r.lines[r.lines.length-1]||last.line,form:anyForm?f:null,bpm:ctx.bpm,auto:ctx.auto,time:null,harmony:null,figures:null,done:false};show();
    try{dispatchEvent(new CustomEvent("matrix-heard",{detail:{...r,form:f}}))}catch(e){}return{...r,form:f}}
  /* a saved recording: read for its summary (its notes were already counted live while it was played) */
  function take(tk){const on=new Map(),notes=[];let ped=false;
    for(const[t,type,n,v]of[...(tk.ev||[])].sort((a,b)=>a[0]-b[0])){if(type===1){const x={t,midi:n,dur:null,v:v||null,ped};notes.push(x);on.set(n,x)}else if(type===0&&on.has(n)){on.get(n).dur=t-on.get(n).t;on.delete(n)}else if(type===2)ped=!!n}
    if(notes.length<3)return null;const gs=groupsOf(notes.map(n=>({...n,left:0}))),H=PL.hands(gs.map(g=>g.ns.map(n=>n.midi)));gs.forEach((g,i)=>g.ns.forEach((n,k)=>{const x=notes.find(y=>y.t===n.t&&y.midi===n.midi);if(x)x.left=H[i][k]==="l"?1:0}));
    const r=read(notes,{src:"rec",bpm:tk.bpm,beats:tk.beats});return{v:VERSION,bpm:r.bpm,key:r.key,chords:r.chords.map(c=>({deg:c.deg,root:c.root,type:c.type,tag:c.tag})),lines:r.lines.map(l=>({hand:l.hand,scale:l.scale&&l.scale.name,contour:l.contour,figures:l.figures,dynamics:l.dynamics,articulation:l.articulation})),links:r.links.length,form:r.form,formText:formText(r.form)}}
  /* one of Carter's created patterns (played: [midi, ms from first, ms held, velocity, hand]) */
  function minePattern(p){if(!p.played||p.played.length<3)return null;
    const notes=p.played.map(([midi,t,held,v,h])=>({t,midi,dur:held||null,v:v||null,left:h==="l"?1:h==="r"?0:p.hand==="left"?1:0}));
    try{return read(notes,{src:"mine",bpm:p.bpm,beats:null})}catch(e){return null}}
  const cacheMine=new Map();
  const mineRead=p=>{const k=p.id+":"+(p.edited||0);if(!cacheMine.has(k))cacheMine.set(k,minePattern(p));return cacheMine.get(k)};
  /* every link known: from playing (kept) and from Carter created patterns (read fresh, so edits count) */
  function links(){const out=load(LINKS);if(PL&&PL.mine)for(const p of PL.mine.list().notes){const r=mineRead(p);if(r)out.push(...r.links)}return out}
  /* links from one degree of the key to another, the more often played the more likely to be picked */
  const four=t=>["dom7","maj7","min7","hdim7","dim7","six","add9"].includes(t);
  function linksFor(from,to,size,opt={}){const l=links().filter(x=>x.from.deg===from&&x.to.deg===to&&!x.implied);
    const same=l.filter(x=>four(x.from.type)===(size>3)),mine=same.length?same:l;if(mine.length||opt.corpus===false)return mine;return corpusFor(from,to,size)}
  /* links from openly available music (corpus-links.js), when you haven't played one yet: each row stands for as many
     links as times it was seen (up to 20), labelled with its source */
  const corpusCache=new Map();
  function corpusFor(from,to,size){const C=window.corpusLinks;if(!C)return[];const key=from+">"+to+":"+(size>3);if(corpusCache.has(key))return corpusCache.get(key);
    const all=[];for(const[src,rows]of Object.entries(C.rows))for(const[fd,ft,fi,td,tt,ti,bass,top,low,common,hand,n]of rows){if(fd!==from||td!==to)continue;
      const x={src,from:{deg:fd,type:ft,inv:fi===""?null:fi},to:{deg:td,type:tt,inv:ti===""?null:ti},bass,top,low,common,hand};for(let k=0;k<Math.min(20,n);k++)all.push(x)}
    const same=all.filter(x=>four(x.from.type)===(size>3)),out=same.length?same:all;corpusCache.set(key,out);return out}

  /* ---------------- showing it ---------------- */
  const TYPE={maj:"major",min:"minor",dim:"diminished",aug:"augmented",dom7:"dom 7th",maj7:"major 7th",min7:"minor 7th",hdim7:"half-dim 7th",dim7:"diminished 7th",six:"6th",sus4:"sus4",sus2:"sus2",add9:"add9"};
  const RN=["I","ii","iii","IV","V","vi","vii°"];
  const lab=(axis,v)=>window.patternMatrix?patternMatrix.label(axis,v):v;
  const figText=fg=>{const e=Object.entries(fg||{});return e.length?e.map(([k,n])=>(FIG_NAMES[k]||k)+(n>1?" ×"+n:"")).join(", "):""};
  const touchText=(d,a)=>[d?d.level+(d.shape!=="steady"?" "+d.shape:"")+(d.accents?", "+d.accents+" accent"+(d.accents>1?"s":"")+(d.accentsWhere?" "+d.accentsWhere:""):"")+(d.ghost?", "+d.ghost+" ghost":""):"",a?a.kind+(a.pedal&&a.kind!=="pedalled"?" with pedal":""):""].filter(Boolean).join(", ");
  /* chord names as Free play shows them: symbol, type in words, inversion and the bass note, e.g. "G7 (G dom 7th), 1st inversion (B in the bass)" */
  const SYM={maj:"",min:"m",dim:"dim",aug:"+",dom7:"7",maj7:"maj7",min7:"m7",hdim7:"m7♭5",dim7:"dim7",six:"6",sus4:"sus4",sus2:"sus2",add9:"add9"};
  const TONES={maj:[0,4,7],min:[0,3,7],dim:[0,3,6],aug:[0,4,8],dom7:[0,4,7,10],maj7:[0,4,7,11],min7:[0,3,7,10],hdim7:[0,3,6,10],dim7:[0,3,6,9],six:[0,4,7,9],sus4:[0,5,7],sus2:[0,2,7],add9:[0,4,7,2]};
  const INV=["root position","1st inversion","2nd inversion","3rd inversion"];
  const chordSym=c=>c.root+(SYM[c.type]??"");
  const noteName=m=>PCN[m%12]+(Math.floor(m/12)-1);
  function toneName(m,root,type){const i=((m-root)%12+12)%12;
    return({0:"root",3:"3rd",4:"3rd",5:type==="sus4"?"4th":"11th",6:"5th",7:"5th",8:type==="aug"?"5th":"♭13th",9:type==="dim7"?"7th":"6th",10:"7th",11:"7th",1:"♭9th",2:type==="sus2"?"2nd":"9th"})[i]}
  /* the voicing in words: "E4 G4 C5 over C3", and how it moves */
  function voicingText(c){const v=c&&c.voicing;if(!v||!v.keys.length)return"";const lo=v.keys.filter(k=>k.h==="L"),up=v.keys.filter(k=>k.h==="R");
    const keys=lo.length&&up.length?up.map(k=>k.n).join(" ")+" over "+lo.map(k=>k.n).join(" "):v.keys.map(k=>k.n).join(" ");
    const inv=k=>k===null||k===undefined?"?":INV[k];
    const mv=v.move&&v.move!=="stay"&&v.shapes.length>=2?(v.move==="mixed"?"moves ":lab("move",v.move).replace(/ \(.*/,"")+" ")+"("+v.shapes.slice(0,6).map(x=>inv(x.inv)).join(" → ")+(v.shapes.length>6?" …":"")+")"+(v.step?" "+lab("step",v.step):""):v.shapes.length>=2?"stays in "+inv(v.shapes[0].inv):"";
    return["Voicing: "+keys,mv,v.top&&v.top!=="same"&&v.shapes.length>=2?"top note "+(v.top==="mixed"?"moves around":"goes "+v.top):""].filter(Boolean).join(" · ")}
  function chordName(c,short){if(!c)return"";const k=c.cell&&c.cell.inv!==undefined?+c.cell.inv:null,t=TONES[c.type],bass=k!==null&&t&&t[k]!==undefined?PCN[(PCN.indexOf(c.root)+t[k])%12]:null;
    /* the inversion is the chord hand's (Carter's rule: the right hand's lowest note); with the other hand below it, say so */
    const both=c.hands&&c.hands.R&&c.hands.L,where=both?" lowest in the "+(c.main==="L"?"left":"right")+" hand":" in the bass";
    return chordSym(c)+(short?"":" ("+c.root+" "+TYPE[c.type]+")")+(k!==null?", "+INV[k]+(k&&bass?" ("+bass+where+")":""):"")}
  function chordText(c){if(!c)return"";const h=c.hands[c.main||(c.cell.hand==="L"?"L":"R")]||{};
    return[chordName(c)+(c.deg!==null?" · "+RN[c.deg]+" of the key":""),c.cell.space&&c.cell.space!=="close"?lab("space",c.cell.space):"",c.cell.fig?lab("fig",c.cell.fig):"",c.cell.move&&c.cell.move!=="stay"?lab("move",c.cell.move).replace(/ \(.*/,"")+(c.cell.step?" "+lab("step",c.cell.step):""):"",
      h.rhythm||(h.units?h.units.join(" "):""),figText(Object.assign({},...Object.values(c.hands).map(x=>x.figures||{}))),touchText(h.dynamics,h.articulation),c.balance&&c.balance!=="even"?c.balance:"",c.topOut?"top note brought out":"",c.implied?"(chord implied by the line)":""].filter(Boolean).join(" · ")}
  function lineText(l){if(!l)return"";const sc=l.scale;const noChord=l.landing&&l.landing.tone==="no chord",roles=noChord?"":Object.entries(l.roles).filter(([k])=>k!=="chord").map(([k,n])=>ROLE_NAMES[k]+" "+n).join(", ");
    return[(l.hand==="L"?"LH":"RH")+" line, "+l.notes+" notes",sc?sc.name+(sc.aliases.length?" (also "+sc.aliases.join(", ")+")":"")+(sc.sameNotesAs?" [same notes as "+sc.sameNotesAs+"]":"")+(sc.alsoFits.length?" — also fits "+sc.alsoFits.join(", "):""):"",
      l.contour,l.motion,l.size.range,l.placement,l.landing.tone==="no chord"?"":"lands on the "+l.landing.tone+(l.landing.carries?" of the next chord":""),noChord?"":roles?"non-chord tones: "+roles:"all chord tones",figText(l.figures),touchText(l.dynamics,l.articulation),l.rhythm||"",l.implied?"(chord implied)":""].filter(Boolean).join(" · ")}
  /* a line under Free play's chord names: the tempo heard, the last chord and the last line */
  function show(){const box=document.getElementById("mxRead");if(!box)return;
    box.querySelector(".t").textContent=last.bpm?"Tempo"+(last.auto?" heard":"")+": "+last.bpm+" BPM":"";
    box.querySelector(".c").textContent=last.chord?"Chord: "+chordText(last.chord):"";const vb=box.querySelector(".v");if(vb)vb.textContent=last.chord?voicingText(last.chord)+(last.roles&&(last.roles.melody||last.roles.orn)?" · not in the chord: "+[last.roles.melody?last.roles.melody+" melody/passing":"",last.roles.orn?last.roles.orn+" ornament":"",last.roles.cluster?last.roles.cluster+" cluster":""].filter(Boolean).join(", "):""):"";const pb=box.querySelector(".p");if(pb){const st=(last.chords||[]).slice(-8).map(c=>chordName(c,true));pb.textContent=st.length>1?"Chords: "+st.join(" → "):""}box.querySelector(".l").textContent=last.line?"Line: "+lineText(last.line):"";const fb=box.querySelector(".f");if(fb)fb.textContent=last.form?"Form: "+formText(last.form):"";harmonyOf(box.querySelector(".h"));figuresOf(box.querySelector(".fg"));sheetOf(document.getElementById("fpTimeSheet"));if(last.done)analysis.update()}
  /* the chords of the finished piece, chosen with points (chord-read.js): lead sheet and progression, and per chord its role,
     code, voicings and why it was chosen */
  function harmonyOf(el){if(!el)return;const h=last.harmony;if(!h||!h.chords.length||!window.chordRead){el.innerHTML="";return}const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
    el.innerHTML=`<b style="color:#bbb">Harmony (whole piece${h.keyName?", "+esc(h.keyName):""}):</b> ${esc(h.leadSheet)}${h.progression?`<br>Progression: ${esc(h.progression)}`:""}<details><summary style="cursor:pointer;color:#8ab">Each chord, and why</summary>${h.chords.map(c=>`<div style="margin:2px 0">${esc(chordRead.chordLine(c))}</div>`).join("")}</details>`}
  /* the patterns of play of the finished piece (figures.js): a plain list per hand */
  function figuresOf(el){if(!el)return;const f=last.figures;if(!f||!window.figures||!["R","L","B"].some(h=>f.hands[h]&&f.hands[h].stretches.length)){el.innerHTML="";return}const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
    el.innerHTML=`<b style="color:#bbb">Figures (whole piece):</b> ${esc(figures.text(f))}<details><summary style="cursor:pointer;color:#8ab">Each hand's patterns of play</summary>${["R","L","B"].map(h=>f.hands[h]&&f.hands[h].stretches.length?`<div><i>${(h==="R"?"Right hand":h==="L"?"Left hand":"Both hands")}</i></div>`+f.hands[h].stretches.map(x=>`<div style="margin:2px 0 2px 8px">${esc(figures.stretchText(x))}</div>`).join(""):"").join("")}</details>`}
  /* the finished piece as sheet music (Carter, 2026-12-06): the app's guess of the time signature and tempo, one tap to
     correct it (2/4, 3/4, 4/4, 6/8); the sheet redraws and the choice is kept with the piece */
  function sheetOf(el){if(!el)return;const tt=document.getElementById("fpTimeText");if(tt)tt.textContent=last.time&&window.timeRead?"Whole piece: "+timeRead.text(last.time):"";const p=last.ps&&last.time&&window.timeRead&&window.sheetRender?passes().find(x=>x.id===last.ps):null;
    if(!p)return;const a=last.time,sh=timeRead.sheet(passNotes(p),p.ped||[],a);if(!sh){el.innerHTML="";return}
    const cur=a.sig||a.meter+"/4",btn=v=>`<button type="button" data-sig="${v}" class="fpSig${v===cur?" on":""}"${a.metro?" disabled":""}>${v}</button>`;
    el.innerHTML=`<div class="fpSheetHead">🎼 <small>Last piece:</small> <b>${cur}</b> · ${a.bpm} BPM${a.sig==="6/8"?" (dotted quarter)":""} <small>(${timeRead.sure(a)})</small> ${a.metro?"":["2/4","3/4","4/4","6/8"].map(btn).join("")+(p.meterFix?' <button type="button" data-sig="" class="fpSig">↺ let the app guess</button>':"")}</div><div class="fpSheet"><svg></svg></div>`;
    sh.svg=el.querySelector("svg");sh.view=el.querySelector(".fpSheet");try{sheetRender(sh)}catch(e){console.warn("free play sheet",e);el.querySelector(".fpSheet").textContent="The sheet couldn't be drawn."}
    el.querySelectorAll("[data-sig]").forEach(b=>b.onclick=()=>{const q=passes().find(x=>x.id===p.id);if(!q)return;q.meterFix=b.dataset.sig||null;savePass(q);const r=reread(q.id);if(r){last={...last,time:r.time};show()}})}
  /* the piece analysis page (Carter, 2026-12-08): the finished piece full page, its sheet music, and under each spot of
     the music lanes with what the app read there: the chords (name, Roman numeral, role) and each hand's patterns of play.
     Tap a box for the whole reading. Works from what is kept with the piece, so it also opens older pieces after a reload. */
  const analysis=(()=>{let sel=null,picked=false;
    const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
    const el=()=>{let a=document.getElementById("fpAna");if(!a){a=document.createElement("div");a.id="fpAna";a.hidden=true}if(a.parentNode!==document.body)document.body.appendChild(a);return a};
    const ready=()=>passes().filter(p=>p.notes&&p.notes.length>=3);
    const chordInfo=c=>[`<b>${esc(c.name)}</b>${c.alt?" (or "+esc(c.alt)+")":""}${c.rn?" · "+esc(c.rn):""}`,c.role&&c.role!==c.rn?"role: "+esc(c.role):"",c.code?"code "+esc(c.code):"",c.fp?"fingerprint "+esc(c.fp):"",
      c.v&&c.v.R&&c.v.R.length?"RH voicings "+esc(c.v.R.slice(0,4).join(", ")):"",c.v&&c.v.L&&c.v.L.length?"LH voicings "+esc(c.v.L.slice(0,4).join(", ")):"",c.ped?"over a pedal ("+esc(c.ped.join(", "))+")":""].filter(Boolean).join(" · ");
    const figInfo=(h,x)=>`<b>${(h==="R"?"Right hand":h==="L"?"Left hand":"Both hands")}</b>: `+esc(window.figures?figures.stretchText({...x,texture:x.tex||{layer:"",motion:[]}}):(x.name||x.cell.chrom));
    function lanes(sh,p,svg){const vb=svg.getAttribute("viewBox").split(" ").map(Number),W=vb[2];let y=vb[1]+vb[3]+6;const X=t=>sh.at(sh.T(t)),out=[],LH=40;out.spans=[];let o="";
      const lane=(label,items,fill,txt,sub,info)=>{o+=`<text x="8" y="${y+16}" font-size="12" fill="#555" font-weight="700">${label}</text><line x1="96" y1="${y+LH}" x2="${W-5}" y2="${y+LH}" stroke="#ddd"/>`;
        if(!items.length)o+=`<text x="104" y="${y+22}" font-size="12" fill="#999" font-style="italic">nothing found</text>`;
        items.forEach((it,i)=>{const x1=Math.max(96,X(it.a)),x2=Math.max(x1+14,X(it.b)-2),w=x2-x1,k=out.length;out.push(info(it.x));out.spans.push(it.x&&it.x.fig!=null&&it.x.cell?{fig:it.x.fig}:{a:it.a,b:it.b,label:label+(txt(it.x)?": "+txt(it.x):"")});
          const chars=Math.max(1,Math.floor((w-6)/7)),cut=s=>s.length>chars?s.slice(0,Math.max(1,chars-1))+"…":s,f=typeof fill==="function"?fill(it.x):fill;
          o+=`<g class="anBox" data-k="${k}"><title>${esc(String(info(it.x)).replace(/<[^>]+>/g,""))}</title><rect x="${x1}" y="${y+3}" width="${w}" height="${LH-6}" rx="4" fill="${f}" stroke="#889" stroke-width="1"/>`+
            `<text x="${x1+4}" y="${y+18}" font-size="13" font-weight="700" fill="#222">${esc(cut(txt(it.x)))}</text><text x="${x1+4}" y="${y+32}" font-size="11" fill="#444">${esc(cut(sub(it.x)))}</text></g>`});y+=LH+4};
      const h=p.harmony,f=p.figures;
      lane("Chords",(h&&h.chords||[]).map(c=>({a:c.t,b:c.e,x:c})),c=>c.kind==="passing"?"#fdf3d8":c.kind==="movement"?"#e9f5e9":"#e4ecff",c=>c.name,c=>[c.rn,c.kind&&c.kind!=="main"?c.kind:""].filter(Boolean).join(" · "),chordInfo);
      /* BACHI (trained model, trial, 2026-12-09): its own chord lane under ours */
      if(window.bachi){const bk=bachiKey(p),b=p.bachi&&p.bachi.k===bk?p.bachi:null;
        if(b)lane("BACHI",b.chords.map(c=>({a:c.t,b:c.e,x:c})),"#ffe9d6",c=>c.name,c=>c.words.replace(/^\S+ /,""),c=>`<b>${esc(c.name)}</b> · ${esc(c.words)} <small>(BACHI, a trained chord model: trial)</small>`);
        else{o+=`<text x="8" y="${y+16}" font-size="12" fill="#555" font-weight="700">BACHI</text><text x="104" y="${y+22}" font-size="12" fill="#999" font-style="italic">${esc(bachiNote())}</text>`;y+=40+4}}
      /* Carter's rule (2026-12-17): chords change only where a chord-setting figure starts; BACHI pop names each stretch */
      if(window.chordRule&&p.time){const bk=window.bachi?bachiKey(p):null,b=p.bachi&&p.bachi.k===bk?p.bachi:null,r=chordRule.analyse(passNotes(p),p.time,b&&b.chords);
        lane(r.named==="bachi"?"Your rule":"Your rule*",r.chords.map(c=>({a:c.t,b:c.e,x:c})),c=>c.src==="bachi"?"#e3f4e1":"#f1f1f1",c=>c.name,c=>[c.moves?"moves → "+[...new Set(c.moves.map(m=>m.chord))].join(", "):"",c.lead?"bass walks "+c.lead.dir+" → "+c.lead.to:""].filter(Boolean).join(" · ")||c.why,
          c=>`<b>${esc(c.name)}</b>${c.words?" · "+esc(c.words):""} · starts at a ${esc(c.why)}${c.bass!=null?" · bass "+esc(["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"][c.bass%12]):""}${c.leadWords?"<br><b>Leading bass line:</b> "+esc(c.leadWords):""}${c.moveWords?"<br><b>Movement inside the chord:</b> "+esc(c.moveWords):""}<br><small>Your rule: the chord changes only where a block chord, an arpeggio or a held note starts; runs and melody never change it. `+(c.src==="bachi"?"Named by BACHI (pop model).":"Rough name: the chord model hasn't run yet.")+`</small>`)}
      /* chord figures per hand (recognition order step 3) */
      {const C=cfOf(p);if(C&&C.groups.length)for(const H of["R","L"]){const items=C.groups.filter(g=>g.hand===H).flatMap(g=>g.places.map(q=>({a:q.a,b:q.b,x:{g,q}})));if(!items.length)continue;
        lane(H==="R"?"RH per chord":"LH per chord",items,H==="R"?"#fdeedd":"#e2ecfb",it=>"Chord figure "+(it.g.id+1),it=>"×"+it.g.places.length+" · "+it.g.label,it=>`<b>Chord figure ${it.g.id+1}</b> over ${esc(it.q.chord)} · ${H==="R"?"right":"left"} hand · played ${it.g.places.length}×<br>${esc(it.g.label)}`)}}
      {const C=lfOf(p);if(C&&C.groups.length)for(const H of["R","L"]){const items=C.groups.filter(g=>g.hand===H).flatMap(g=>g.places.map(q=>({a:q.a,b:Math.max(q.b,q.a+1),x:{g,q}})));if(!items.length)continue;
        lane(H==="R"?"RH lines":"LH lines",items,H==="R"?"#f3e8fd":"#e4f6ee",it=>lineFigures.KINDS[it.g.kind],it=>"×"+it.g.places.length+" · "+it.g.label,it=>`<b>Line figure ${it.g.id+1}</b> · ${esc(it.g.label)} · ${H==="R"?"right":"left"} hand · played ${it.g.places.length}×${it.q.chords.length?"<br>Over "+esc(it.q.chords.join(" → ")):""}`)}}
      const figNo=x=>x.fig!=null?"Figure "+(x.fig+1):"";
      /* both hands (the hands-ignored search, 2026-12-16): its own lane under the two hands, only when it found something */
      const HL=f&&f.B&&f.B.length?["R","L","B"]:["R","L"];
      for(const hd of HL)lane(hd==="R"?"Right hand":hd==="L"?"Left hand":"Both hands",(f&&f[hd]||[]).map(x=>({a:x.from,b:x.to,x})),hd==="R"?"#f3e8ff":hd==="L"?"#e2f6f3":"#fff2d6",x=>x.fig!=null?figNo(x)+" · "+(x.family||(window.figures&&figures.familyOf?figures.familyOf(x).label:x.form||"")):x.name||x.cell.chrom,x=>"×"+x.repeats+(x.odd&&x.odd.length?" · "+x.odd.length+" odd (?)":"")+(x.known?" · known":""),x=>figInfo(hd,x)+(x.fig!=null?` <a href="#anFig${x.fig}" style="color:#8ab">see ${figNo(x)}</a>`:""));
      /* an odd note inside a figure: "?" over its spot in the lane */
      {let yy=y-HL.length*(LH+4);for(const hd of HL){for(const x of(f&&f[hd]||[]))for(const t of x.odd||[])o+=`<text x="${X(t)}" y="${yy+LH-4}" font-size="14" font-weight="700" fill="#d92d35" text-anchor="middle"><title>An odd note inside the figure</title>?</text>`;yy+=LH+4}}
      /* texture per bar (texture.js): Couturier's label, plain words under it */
      if(window.texture&&p.texture)lane("Texture",(p.texture.bars||[]).map(b=>({a:b.t,b:b.e,x:b})),"#f4f1e8",b=>texture.label(b.whole),b=>texture.words(b.whole),b=>`<b>Texture</b> (bar): <b>${esc(texture.label(b.whole))}</b> = ${esc(texture.words(b.whole))}<br>Right hand: ${esc(texture.label(b.R))} = ${esc(texture.words(b.R))}<br>Left hand: ${esc(texture.label(b.L))} = ${esc(texture.words(b.L))}`);
      const g=document.createElementNS("http://www.w3.org/2000/svg","g");g.innerHTML=o;svg.appendChild(g);
      const nh=y+4-vb[1];svg.setAttribute("viewBox",`${vb[0]} ${vb[1]} ${W} ${nh}`);svg.setAttribute("height",nh);return out}
    function render(){const a=el();if(a.hidden)return;const list=ready();let p=list.find(x=>x.id===sel)||list[list.length-1];
      const head=`<div class="anHead"><h2>Piece analysis</h2>${list.length?`<select class="anPick">${list.slice(-20).reverse().map(x=>`<option value="${x.id}"${p&&x.id===p.id?" selected":""}>${new Date(x.d).toLocaleString([],{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})} · ${x.notes.length} notes${x.s==="mypat"?" · Known figures":x.s==="xml"?" · 📄 "+esc(x.name||"written music")+(x.cut?" (first 3000 of "+x.cut+")":""):""}</option>`).join("")}</select>`:""}<button type="button" class="anClose" title="Back to Home">✕ Close</button></div>`;
      if(!p){a.innerHTML=head+`<p class="fpNone">Play something on Home, then pause for 8 seconds: the piece shows up here with its chords and patterns of play under the sheet.</p>`;wire(a);return}
      sel=p.id;if(!p.time||!p.harmony||!p.figures||(window.texture&&!p.texture)||p.v!==VERSION||(window.figures&&(p.figures.v!==2||figures.FV&&p.figures.fv!==figures.FV))||(window.pieces&&(!p.pieces||p.pieces.v!==pieces.V))||(window.frameFind&&p.pieces&&(!p.frames||p.frames.v!==frameFind.V))||(window.chordRead&&p.harmony.v!==2)){reread(p.id);p=passes().find(x=>x.id===sel)||p}
      bachiRun(p);const t=p.time,sh=t&&window.timeRead&&window.sheetRender?timeRead.sheet(editedNotes(p),p.ped||[],t):null,h=p.harmony,f=p.figures;
      const sum=[t&&window.timeRead?"<b>Time:</b> "+esc(timeRead.text(t)):"",h&&h.chords&&h.chords.length?"<b>Lead sheet:</b> "+esc(h.lead)+(h.prog?"<br><b>Progression:</b> "+esc(h.prog):""):"",
        f&&(f.R.length||f.L.length)?"<b>Patterns of play:</b> "+(f.figs?esc(f.figs.length+" figure"+(f.figs.length>1?"s":"")+" (below the sheet)"):["R","L"].map(k=>f[k].length?(k==="R"?"RH ":"LH ")+esc(f[k].map(x=>x.name||x.cell.chrom).join(" → ")):"").filter(Boolean).join(" · ")):""].filter(Boolean).join("<br>");
      a.innerHTML=head+`<div class="anSum">${sum||"Nothing read yet."}</div>`+(sh?`<div class="anWrap">${figList(p)}<div class="anSheet"><svg></svg></div></div>`:`<p class="fpNone">The sheet needs a few beats of steady playing to be drawn.</p>`)+
        `<div class="anSel"></div><div class="anInfo">Tap a box under the sheet for everything the app read there.</div>`+(f&&f.figs&&f.figs.length?`<h3 class="anFigH">Figures</h3>${figTree(f)}<div class="anFigs">${f.figs.map(x=>figCard(x,f)).join("")}</div>`:"")+`${piecesList(p)}<div class="anKey">Chords: blue = main chord, yellow = passing chord, green = movement within the chord. Orange (BACHI) = what a trained chord model reads, for comparing (trial). Purple = right-hand pattern, teal = left-hand pattern. A pattern box spans every note of it.</div>`+
        (h&&h.chords&&h.chords.length?`<details><summary>Every chord in a list</summary>${h.chords.map(c=>`<div style="margin:2px 0">${chordInfo(c)}</div>`).join("")}</details>`:"")+
        (f&&(f.R.length||f.L.length)?`<details><summary>Every pattern in a list</summary>${["R","L","B"].flatMap(k=>(f[k]||[]).map(x=>`<div style="margin:2px 0">${figInfo(k,x)}</div>`)).join("")}</details>`:"");
      wire(a);if(!sh)return;const svg=a.querySelector(".anSheet svg");sh.svg=svg;sh.view=a.querySelector(".anSheet");
      lastP=p;lastFigs=f;if(f&&f.figs)f.figs.forEach(x=>{const c=a.querySelector("#anFig"+x.id+" .anMini");if(c)try{mini(c,p,x)}catch(e){console.warn("figure notation",e);c.textContent=""}});
      const wireSheet=()=>{const info=lanes(sh,p,svg),box=a.querySelector(".anInfo");
        svg.querySelectorAll(".anBox").forEach(g=>g.onclick=()=>{svg.querySelectorAll(".anBox.on").forEach(x=>x.classList.remove("on"));g.classList.add("on");box.innerHTML=info[+g.dataset.k];
          const sp=info.spans[+g.dataset.k];if(sp)pickSel=sp.fig!=null?"f"+sp.fig:"t"+sp.a+":"+sp.b+":"+sp.label;hilite(a,p,sh,svg)});
        a.querySelectorAll(".anRow,.anChip").forEach(b=>b.onclick=()=>{pickSel=b.dataset.sel==="all"||b.dataset.sel===pickSel?null:b.dataset.sel;hilite(a,p,sh,svg)});
        hilite(a,p,sh,svg)};
      try{sheetRender(sh);if(pickP!==p.id){pickP=p.id;pickSel=null}wireSheet()}
      catch(e){console.warn("piece analysis",e);a.querySelector(".anSheet").textContent="The sheet couldn't be drawn.";return}
      wsTok++;if(p.s==="xml"&&!(editP===p.id&&edits.length))writtenSheet(p,sh,svg,wireSheet)}
    /* a Music library piece shows its written score (Carter, 2026-12-17: the same sheet music as Music practice), drawn by the
       same engine (OpenSheetMusicDisplay) on one long line, with the lanes lined up under it by measure and beat. The drawn
       sheet stays while it loads, when it can't load (offline), and while a chord swap or put figure is shown (the written
       score can't show those edits). Note heads get data-n (the key) and data-x (where the lanes put that time) for hilite. */
    let wsTok=0;
    const scoreOf=p=>{try{return typeof library!=="undefined"&&library.list().find(x=>"xml:"+x.id===p.id&&x.xml)||null}catch(e){return null}};
    async function writtenSheet(p,sh,svg,done){const tok=wsTok;
      if(typeof loadOSMD!=="function"||typeof sheetX!=="function"||typeof library==="undefined")return;
      try{await library.ready()}catch(e){}const lib=scoreOf(p);if(!lib||tok!==wsTok)return;
      try{await loadOSMD()}catch(e){return}if(tok!==wsTok||!svg.isConnected)return;
      const holder=document.createElement("div");holder.style.cssText="position:absolute;left:-99999px;top:0;width:2000px";document.body.appendChild(holder);
      try{const osmd=new window.opensheetmusicdisplay.OpenSheetMusicDisplay(holder,{autoResize:false,backend:"svg",drawTitle:false,drawSubtitle:false,drawComposer:false,drawLyricist:false,drawCredits:false,drawPartNames:false,drawingParameters:"compacttight",renderSingleHorizontalStaffline:true});
        await osmd.load(lib.xml);if(tok!==wsTok||!svg.isConnected){holder.remove();return}
        osmd.zoom=1;osmd.render();
        const score=parseScore(lib.xml),view={osmd,score,holder},u=10*osmd.zoom,bars=buildTimeline(score,{repeats:false}).bars,q=60000/p.bpm,osvg=holder.querySelector("svg");
        if(!osvg||!bars.length)throw Error("no score drawn");
        /* times arrive in whole ms, so beat 1 of a bar can come out a hair early (7.99996) and land at the end of the bar before; snap to a 96th of a beat */
        const raw=at=>{at=Math.round(at*96)/96;let b=bars[0];for(const x of bars){if(x.at<=at+1e-6)b=x;else break}const x=sheetX(view,b.i,Math.min(at-b.at,b.written));return x==null?null:x*u};
        /* room on the left for the lane names */
        const off=Math.max(0,110-(raw(0)||0)),xAt=ms=>{const v=raw(ms/q);return v==null?0:v+off};
        const ML=osmd.GraphicSheet.MeasureList;
        ML.forEach((staves,m)=>{for(const gm of staves||[])if(gm)for(const se of gm.staffEntries||[]){if(!se.relInMeasureTimestamp)continue;const x=sheetX(view,m,se.relInMeasureTimestamp.RealValue*4);if(x==null)continue;
          for(const ve of se.graphicalVoiceEntries||[])for(const g of ve.notes||[]){const sn=g.sourceNote;if(!sn||(sn.isRest&&sn.isRest())||sn.halfTone==null)continue;
            const el=g.getSVGGElement&&g.getSVGGElement();if(!el)continue;const hs=el.querySelectorAll(".vf-notehead"),hd=hs.length>1&&g.vfnoteIndex!=null?hs[g.vfnoteIndex]:hs[0];
            const pa=hd&&(hd.querySelector("path")||hd);if(!pa)continue;pa.setAttribute("data-n",sn.halfTone+12);pa.setAttribute("data-x",(x*u+off).toFixed(1))}}});
        const st=(ML[0]||[]).filter(Boolean),yTop=st.length?st[0].PositionAndShape.AbsolutePosition.y*u:62,yBot=st.length?st[st.length-1].PositionAndShape.AbsolutePosition.y*u+4*u:198;
        const W=Math.ceil(parseFloat(osvg.getAttribute("width"))+off+10),H=Math.ceil(parseFloat(osvg.getAttribute("height")));
        svg.innerHTML="";osvg.setAttribute("x",off);osvg.setAttribute("y",0);osvg.classList.add("anOs");svg.appendChild(osvg);holder.remove();
        svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.setAttribute("width",W);svg.setAttribute("height",H);
        sh.at=xAt;sh.T=t=>t;sh.yTop=yTop-8;sh.yBot=yBot+8;sh.written=true;done()}
      catch(e){console.warn("written score",e);holder.remove()}}
    /* the figure list beside the sheet (Carter, 2026-12-16, from the nested figures mockup): two-hand figures with the one-hand
       figures inside them under each, then the rest; each place a figure was played is a chip named by its chord. Click a row,
       a chip, a chord box or a pattern box: the sheet keeps those notes in colour (right hand orange, left hand blue), fades
       the rest, and tints each place. It stays selected until something else is clicked (or the same thing again). */
    let pickSel=null,pickP=null;
    const figName=(x,f)=>x.hand==="B"&&x.parts&&x.parts.length?x.parts.map(q=>{const y=f.figs.find(z=>z.id===q.fig);return y&&window.figures&&figures.nameWords?figures.nameWords(y):q.label}).join(" + "):(window.figures&&figures.nameWords?figures.nameWords(x):x.form||"");
    /* each place the figure was played: its stretches cut into cycles */
    function placesOf(p,x){const f=p.figures,out=[];for(const s of(f&&f[x.hand]||[]).filter(s=>s.fig===x.id)){const n=Math.max(1,s.repeats||1),len=(s.to-s.from)/n;
        for(let k=0;k<n;k++)out.push({a:s.from+k*len,b:s.from+(k+1)*len})}return out}
    function chordAt(p,t){const c=(p.harmony&&p.harmony.chords||[]).find(c=>c.t<=t+40&&t+40<c.e);return c?(c.rn||c.name):"?"}
    /* chord figures (recognition order step 3, Carter 2026-12-18): everything one hand plays during one chord of Carter's rule */
    let cfCache={k:null,v:null};
    function cfOf(p){if(!window.chordFigures||!window.chordRule||!p.time)return null;const bk=window.bachi?bachiKey(p):null,b=p.bachi&&p.bachi.k===bk?p.bachi:null,k=p.id+":"+(b?bk:"t")+":"+p.notes.length+":"+(p.re||0);
      if(cfCache.k===k)return cfCache.v;let v=null;try{const r=chordRule.analyse(passNotes(p),p.time,b&&b.chords);v=chordFigures.analyse(passNotes(p),r.chords,{time:p.time,pieces:p.pieces});v.rule=r}catch(e){console.warn("chord figures",e)}
      cfCache={k,v};return v}
    /* line figures (Carter 2026-12-18): scale runs, melody lines, trills, tremolos, repeated notes, walking bass */
    let lfCache={k:null,v:null};
    function lfOf(p){if(!window.lineFigures||!p.pieces)return null;const C=cfOf(p),k=p.id+":"+p.notes.length+":"+(p.re||0)+":"+(C&&C.rule?C.rule.chords.length:0);if(lfCache.k===k)return lfCache.v;let v=null;
      try{const h=p.harmony,kp=h&&h.key!=null?(h.mode==="minor"?(h.key+3)%12:h.key):null;v=lineFigures.analyse(passNotes(p),{pieces:p.pieces,time:p.time,keyPc:kp,chords:C&&C.rule?C.rule.chords:[]})}catch(e){console.warn("line figures",e)}
      lfCache={k,v};return v}
    function lfList(p){const C=lfOf(p);if(!C||!C.groups.length)return"";const H={R:"right hand",L:"left hand"};
      const row=x=>`<button type="button" class="anRow" data-sel="L${x.id}"><span class="anRk anR${x.hand}">${esc(lineFigures.KINDS[x.kind])} · ${H[x.hand]}</span><b>${esc(x.label)}</b><span class="anRm">Line figure ${x.id+1} · played ${x.places.length}× · steps ${esc(x.steps.map(v=>(v>0?"+":"")+v).join(" "))}</span></button>`+
        `<div class="anChips" style="margin-left:8px">${x.places.length>1?"Each time: ":"Over: "}${x.places.slice(0,24).map((q,k)=>`<button type="button" class="anChip" data-sel="l${x.id}:${k}" title="Time ${k+1}${q.chords.length?", over "+esc(q.chords.join(" → ")):""}">${esc(q.chords.join("→")||"·")}</button>`).join("")}</div>`;
      const g=[...C.groups].sort((a,b)=>(a.hand>b.hand?1:a.hand<b.hand?-1:0)||b.places.length-a.places.length||a.places[0].a-b.places[0].a);
      return`<h3 style="margin-top:12px">Lines</h3><p class="anHint">Playing shaped by its own line, not the chord: scale runs, melody lines, trills, tremolos, repeated notes and walking bass, cut at their own edges (they can cross chord changes). The same steps in the scale and the same rhythm, starting anywhere, is the same line figure.</p>${g.map(row).join("")}`}
    function cfList(p){const C=cfOf(p);if(!C||!C.groups.length)return"";const H={R:"right hand",L:"left hand"};
      const row=x=>`<button type="button" class="anRow" data-sel="P${x.id}"><span class="anRk anR${x.hand}">Chord figure · ${H[x.hand]}</span><b>${esc(x.label)}</b><span class="anRm">Chord figure ${x.id+1} · played ${x.places.length}×${x.oneShape?" · any rhythm":""}</span></button>`+
        `<div class="anChips" style="margin-left:8px">${x.places.length>1?"Each time: ":"Over: "}${x.places.slice(0,24).map((q,k)=>`<button type="button" class="anChip" data-sel="p${x.id}:${k}" title="Time ${k+1}, over ${esc(q.chord)}">${esc(q.chord)}</button>`).join("")}</div>`;
      const g=[...C.groups].sort((a,b)=>(a.hand>b.hand?1:a.hand<b.hand?-1:0)||b.places.length-a.places.length||a.places[0].a-b.places[0].a);
      return`<h3 style="margin-top:12px">Per chord</h3><p class="anHint">Everything one hand plays while one chord lasts (your rule's chords), even if it's played only once. The same shape and rhythm over another chord is the same chord figure.</p>${g.map(row).join("")}`}
    function figList(p){const f=p.figures;if(!f||!f.figs||!f.figs.length)return frameList(p)||cfList(p)||lfList(p)?`<div class="anList"><h3>Figures found here</h3><p class="anHint">Click one to see its notes on the sheet.</p><button type="button" class="anRow" data-sel="all"><span class="anRk">Whole piece</span><b>Show every note</b></button>${cfList(p)}${lfList(p)}${frameList(p)}</div>`:"";
      const inB=new Set(f.figs.filter(x=>x.hand==="B").flatMap(x=>(x.parts||[]).map(q=>q.fig)));
      const kind={B:"Two-hand figure",R:"Right-hand figure",L:"Left-hand figure"};
      const row=(x,d)=>{const pl=placesOf(p,x);return`<button type="button" class="anRow" data-sel="f${x.id}" style="margin-left:${d*16}px;width:calc(100% - ${d*16}px)"><span class="anRk anR${x.hand}">${kind[x.hand]||"Figure"}</span><b>${esc(figName(x,f))}</b><span class="anRm">Figure ${x.id+1} · played ${x.repeats}×${x.known?" · known: "+esc(x.known.name):""}</span></button>`+
        (pl.length>1&&pl.length<=24?`<div class="anChips" style="margin-left:${d*16+8}px">Each time: ${pl.map((q,k)=>`<button type="button" class="anChip" data-sel="i${x.id}:${k}" title="Time ${k+1}, over ${esc(chordAt(p,q.a))}">${esc(chordAt(p,q.a))}</button>`).join("")}</div>`:"")};
      let o=`<button type="button" class="anRow" data-sel="all"><span class="anRk">Whole piece</span><b>Show every note</b></button>`;
      for(const x of f.figs.filter(x=>x.hand==="B")){o+=row(x,0);for(const q of x.parts||[]){const y=f.figs.find(z=>z.id===q.fig);if(y)o+=row(y,1)}}
      for(const x of f.figs.filter(x=>x.hand!=="B"&&!inB.has(x.id)))o+=row(x,0);
      return`<div class="anList"><h3>Figures found here</h3><p class="anHint">Click one to see its notes on the sheet. It stays selected until you click something else.</p>${o}${cfList(p)}${lfList(p)}${frameList(p)}</div>`}
    /* frames (figures as slots, 2026-12-18): repeating orders of pieces, grouped in families, loose frames with the tight
       ones inside them; a chip for each time round, named by its chord */
    const frOf=(p,id)=>p.frames&&p.frames.list?p.frames.list.find(x=>x.id===id):null;
    function frameList(p){const F=p.frames&&p.frames.list;if(!F||!F.length||!window.frameFind)return"";frReset(p);const H={R:"right hand",L:"left hand"};
      const row=(x,d)=>`<button type="button" class="anRow" data-sel="F${x.id}" style="margin-left:${d*16}px;width:calc(100% - ${d*16}px)"><span class="anRk anR${x.hand}">Frame · ${H[x.hand]}</span><b>${esc(x.name)}</b><span class="anRm">Frame ${x.id+1} · ×${x.cycles.length}${frEd[x.id]?" · <i>edited</i>":""}</span></button>`+
        (x.cycles.length<=24?`<div class="anChips" style="margin-left:${d*16+8}px">Each time: ${x.cycles.map((c,k)=>{const l=(c.chords||[]).join(" ")||c.chord||"?";return`<button type="button" class="anChip" data-sel="c${x.id}:${k}" title="Time ${k+1} (bar ${c.bar+1}), over ${esc(l)}">${esc(l)}</button>`}).join("")}</div>`:"");
      const o=F.map(x=>row(x,0)).join("");
      return`<h3 style="margin-top:12px">Frames</h3><p class="anHint">A frame is a whole figure that repeats (one or more bars). Each beat is a slot; what you played there is its part, and any part can be swapped in. Click one to see and change its slots.</p>${o}`}
    /* the notes and places a selection covers */
    function selOf(p,id){const f=p.figures;if(!id)return null;let m;
      if((m=/^f(\d+)$/.exec(id))||(m=/^i(\d+):(\d+)$/.exec(id))){const x=f&&f.figs.find(z=>z.id===+m[1]);if(!x)return null;let pl=placesOf(p,x);if(m[2]!=null)pl=pl.slice(+m[2],+m[2]+1);
        return{hand:x.hand,places:pl,what:(m[2]!=null?"time "+(+m[2]+1)+" of ":"")+"Figure "+(x.id+1)+" · "+figName(x,f)}}
      if((m=/^P(\d+)$/.exec(id))||(m=/^p(\d+):(\d+)$/.exec(id))){const C=cfOf(p),x=C&&C.groups.find(g=>g.id===+m[1]);if(!x)return null;let pl=x.places.map(q=>({a:q.a,b:q.b}));if(m[2]!=null)pl=pl.slice(+m[2],+m[2]+1);
        return{hand:x.hand,places:pl,what:(m[2]!=null?"time "+(+m[2]+1)+" of ":"")+"Chord figure "+(x.id+1)+" · "+x.label}}
      if((m=/^L(\d+)$/.exec(id))||(m=/^l(\d+):(\d+)$/.exec(id))){const C=lfOf(p),x=C&&C.groups.find(g=>g.id===+m[1]);if(!x)return null;let pl=x.places.map(q=>({a:q.a,b:q.b}));if(m[2]!=null)pl=pl.slice(+m[2],+m[2]+1);
        return{hand:x.hand,places:pl,what:(m[2]!=null?"time "+(+m[2]+1)+" of ":"")+"Line figure "+(x.id+1)+" · "+x.label}}
      if((m=/^F(\d+)$/.exec(id))||(m=/^c(\d+):(\d+)$/.exec(id))){const x=frOf(p,+m[1]);if(!x)return null;let pl=x.cycles.map(c=>({a:c.a,b:c.b}));if(m[2]!=null)pl=pl.slice(+m[2],+m[2]+1);
        return{hand:x.hand,places:pl,frame:x,k:m[2]!=null?+m[2]:0,what:(m[2]!=null?"time "+(+m[2]+1)+" of ":"")+"Frame "+(x.id+1)+" · "+x.name}}
      if((m=/^t([\d.]+):([\d.]+):(.*)$/.exec(id)))return{hand:"B",places:[{a:+m[1],b:+m[2]}],what:m[3]};return null}
    function hilite(a,p,sh,svg){a.querySelectorAll(".anRow,.anChip").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.sel===pickSel||(!pickSel&&b.dataset.sel==="all"))));
      svg.querySelectorAll(".anHi").forEach(e=>e.remove());svg.querySelectorAll(".anIn").forEach(e=>{e.classList.remove("anIn");e.style.stroke=e.style.fill=""});
      const s=selOf(p,pickSel);svg.classList.toggle("anDim",!!s);const lab=a.querySelector(".anSel");
      if(lab){const ed=editP===p.id&&edits.length?`<div class="anEdits">Changed on this page only: ${edits.filter(e=>!e.quiet).map(e=>esc(e.was)+" → "+esc(e.to.name)).join(", ")} <button type="button" class="anUndo">Undo all</button></div>`:"";
        lab.innerHTML=(s?`<span>Showing: ${esc(s.what)}</span> ${(typeof pianoSound!=="undefined")?`<button type="button" class="anListen">▶ Listen</button>`:""}`:"")+frameCard(p,s)+editBar(p,s)+putBar(p,s)+ed;
        wireFrame(lab,p,s);
        const L=lab.querySelector(".anListen");if(L)L.onclick=()=>listen(p,s);const U=lab.querySelector(".anUndo");if(U)U.onclick=()=>{edits=[];frEd={};render()};
        lab.querySelectorAll(".anSw").forEach(b=>b.onclick=()=>{const q=s.places[0],c=chordObjAt(p,q.a),from=chordOf(c&&c.name),to=swapChoices(p)[+b.dataset.i];if(!from)return;
          if(editP!==p.id){editP=p.id;edits=[]}edits=edits.filter(e=>e.put||Math.abs(e.a-q.a)>=40);if(!(to.r===from.r&&to.q===from.q))edits.push({a:q.a,b:q.b,from,to,was:c.name});render()});
        lab.querySelectorAll(".anPH").forEach(b=>b.onclick=()=>{putHand=b.dataset.h;lab.querySelectorAll(".anPH").forEach(y=>y.setAttribute("aria-pressed",String(y===b)))});
        const PQ=lab.querySelector(".anPQ"),PS=lab.querySelector(".anPS");
        if(PQ)PQ.oninput=()=>{const w=PQ.value.trim().toLowerCase();PS.querySelectorAll("option").forEach(o=>{if(o.value)o.hidden=!!w&&!(o.textContent+" "+o.parentNode.label).toLowerCase().includes(w)});PS.querySelectorAll("optgroup").forEach(g=>g.hidden=![...g.children].some(o=>!o.hidden))};
        if(PS)PS.onchange=()=>{if(!PS.value)return;const q=s.places[0],r=placeNotes(p,PS.value,q,putHand);if(!r)return;if(editP!==p.id){editP=p.id;edits=[]}
          const lab2=PS.options[PS.selectedIndex].textContent;edits=edits.filter(e=>!(e.put&&Math.abs(e.a-q.a)<40&&e.put.hands.some(h=>r.hands.includes(h))));
          edits.push({a:q.a,b:q.b,put:r,was:(r.hands.length>1?"both hands":r.hands[0]==="L"?"left hand":"right hand")+" at "+chordAt(p,q.a),to:{name:lab2}});render()}}
      if(!s)return;
      const ns=editedNotes(p).filter(n=>(s.hand==="B"||(n.left?"L":"R")===s.hand)&&s.places.some(q=>n.t>=q.a-30&&n.t<q.b-30));
      const heads=[...svg.querySelectorAll("ellipse[data-n],[data-x][data-n]")].map(e=>({e,x:+(e.getAttribute("cx")??e.dataset.x),n:+e.dataset.n}));
      for(const n of ns){const x=sh.at(sh.T(n.t));let best=null;for(const h of heads)if(h.n===n.midi&&Math.abs(h.x-x)<=18&&(!best||Math.abs(h.x-x)<Math.abs(best.x-x)))best=h;
        if(best){const c=n.left?"#4f7ee0":"#d0662a";best.e.classList.add("anIn");best.e.style.stroke=c;if(best.e.getAttribute("fill")!=="#fff")best.e.style.fill=c}}
      let o="";for(const q of s.places){const x1=sh.at(sh.T(q.a))-10,x2=sh.at(sh.T(q.b))-12;o+=`<rect x="${x1}" y="${sh.yTop??62}" width="${Math.max(8,x2-x1)}" height="${(sh.yBot??198)-(sh.yTop??62)}" rx="4" fill="#7393ff" fill-opacity=".13" stroke="#7393ff" stroke-opacity=".6"/>`}
      const g=document.createElementNS("http://www.w3.org/2000/svg","g");g.setAttribute("class","anHi");g.innerHTML=o;svg.insertBefore(g,svg.firstChild)}
    /* chord swap (Carter, 2026-12-16, from the mockup): pick one place (a chip or a chord box), then a new chord. This edits a
       copy of the piece on this page only (nothing saved; the reading under the sheet stays what you played). Each note keeps
       its job in the chord (root, 3rd, 5th, 7th) and moves to the nearest key that does that job in the new chord, so the
       hand doesn't jump; notes outside the chord move with the root. ▶ Listen plays what is selected, edits included. */
    let edits=[],editP=null;
    const NM={C:0,D:2,E:4,F:5,G:7,A:9,B:11},FLAT=["C","D♭","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
    function chordOf(name){const m=/^([A-G])([#b♯♭]?)(.*)$/.exec(name||"");if(!m)return null;const r=(NM[m[1]]+({"#":1,"♯":1,"b":-1,"♭":-1}[m[2]]||0)+12)%12,x=m[3].split("/")[0];
      const dim=/^(°|dim|m7♭5|ø)/.test(x),min=dim||/^m(?!aj)/.test(x),aug=/^(\+|aug)/.test(x);return{r,q:dim?"d":min?"m":aug?"a":"M"}}
    const TONES={M:[0,4,7],m:[0,3,7],d:[0,3,6],a:[0,4,8]};
    function swapChoices(p){const h=p.harmony||{},k=h.key==null?0:h.key,minor=h.mode==="minor";
      const L=minor?[[0,"m","i"],[2,"d","ii°"],[3,"M","III"],[5,"m","iv"],[7,"m","v"],[8,"M","VI"],[10,"M","VII"],[7,"M","V"],[5,"M","IV"],[0,"M","I"]]
        :[[0,"M","I"],[2,"m","ii"],[4,"m","iii"],[5,"M","IV"],[7,"M","V"],[9,"m","vi"],[11,"d","vii°"],[5,"m","iv"],[8,"M","♭VI"],[10,"M","♭VII"]];
      return L.map(([d,q,rn])=>({r:(k+d)%12,q,rn,name:FLAT[(k+d)%12]+(q==="m"?"m":q==="d"?"°":"")}))}
    /* one note from the old chord to the new one */
    function moveNote(m,from,to){const d=((m-from.r)%12+12)%12,T0=TONES[from.q]||TONES.M,T1=TONES[to.q]||TONES.M;let j=T0.indexOf(d);
      if(j<0&&(d===3||d===4))j=1;if(j<0&&d>=6&&d<=8)j=2;
      const want=j>=0?(to.r+T1[j])%12:((m+(((to.r-from.r)%12+18)%12-6))%12+12)%12;
      let best=null;for(let o=-6;o<=6;o++)if(((m+o)%12+12)%12===want&&(best===null||Math.abs(o)<Math.abs(best-m)))best=m+o;return best}
    function editedNotes(p){let ns=passNotes(p);if(editP!==p.id||!edits.length)return ns;
      for(const e of edits.filter(e=>e.put)){const inP=n=>n.t>=e.a-30&&n.t<e.b-30;ns=ns.filter(n=>!(inP(n)&&e.put.hands.includes(n.left?"L":"R"))).concat(e.put.ns)}ns.sort((x,y)=>x.t-y.t);
      return ns.map(n=>{const e=edits.find(e=>!e.put&&n.t>=e.a-30&&n.t<e.b-30);return e?{...n,midi:moveNote(n.midi,e.from,e.to)}:n})}
    /* the frame card (part 2–4): each slot with what filled it and how often, the rhythm slot, the chords under it; then
       pickers to change a slot's piece or its settings, the rhythm, or the key, for every time round. Like the chord swap,
       this edits a copy on this page only: the sheet and ▶ Listen show it, nothing is saved. A swapped chord at one time
       (pick a chip, then a chord) still works on top, each note moving to the nearest key with the same job. */
    let frEd={},frEdP=null;const frReset=p=>{if(frEdP!==p.id){frEd={};frEdP=p.id}};
    function frameCard(p,s){if(!s||!s.frame||!window.frameFind)return"";frReset(p);const x=s.frame,E=frEd[x.id]||{},FF=frameFind,k0=s.k||0;
      const sel=(cls,q,k,opts,cur)=>`<select class="${cls}" data-q="${q}" data-k="${k||""}">${opts.map(o=>o.g?`<optgroup label="${esc(o.g)}">${o.xs.map(y=>`<option value="${esc(y[0])}"${String(y[0])===String(cur)?" selected":""}>${esc(y[1])}</option>`).join("")}</optgroup>`:`<option value="${esc(o[0])}"${String(o[0])===String(cur)?" selected":""}>${esc(o[1])}</option>`).join("")}</select>`;
      /* every part played anywhere in this frame can go into any slot */
      const seen=[],had=new Set();x.cycles.forEach((c,k)=>c.slots.forEach((sl,q)=>{if(!sl.ps.length||had.has(sl.label))return;had.add(sl.label);seen.push(["s:"+k+":"+q,sl.label+" (time "+(k+1)+", "+FF.slotWord(x,q)+")"])}));
      const pk=FF.KINDS.filter(K=>K!=="played"&&K!=="none").map(K=>["p:"+K,FF.KW[K]]);
      const rows=x.slots.map((sl,q)=>{if(sl.fill.every(f=>f.label==="rest"||f.label==="held over")&&!(E.slots&&E.slots[q])&&!(E.rhy&&E.rhy[q]))return"";const e=E.slots&&E.slots[q];
        const cur=!e?"played":e.kind==="none"?"none":e.swap?"s:"+e.swap.k+":"+e.swap.q:"p:"+e.kind,o=e&&e.kind&&FF.OPTS[e.kind];
        return`<tr><td style="white-space:nowrap;color:#9ab">${esc(FF.slotWord(x,q))}</td><td>${sl.fill.map(f=>esc(f.label)+" <b>×"+f.n+"</b>").join("<br>")}</td><td>${sel("anFK",q,"",[["played","as played"],{g:"Parts played in this frame",xs:seen},{g:"Write a new part over the chord",xs:pk},["none","rest (empty)"]],cur)}${o?Object.keys(o).map(K=>` <label>${esc(FF.OPTW[K]||K)} ${sel("anFO",q,K,o[K].map(v=>[v,FF.optWord(K,v)]),e.set[K])}</label>`).join(""):""} <label>rhythm ${sel("anFRb",q,"",[["played","as played"],...Object.entries(FF.BEAT_RHY).map(([k,v])=>[k,v.w])],(E.rhy&&E.rhy[q])||"played")}</label></td></tr>`}).join("");
      const keys=[];for(let d=-6;d<=6;d++)keys.push([d,d?(d>0?"+":"−")+Math.abs(d)+" semitone"+(Math.abs(d)>1?"s":""):"as played"]);
      return`<div class="anFrame" style="margin:8px 0;padding:8px;background:#1e222d;border-radius:8px"><div><b>Frame ${x.id+1}</b> · <b>${esc(x.name)}</b> · ${x.hand==="L"?"left hand":"right hand"} · played ×${x.cycles.length}</div>
        <div class="anFigC"><b>chords each time</b>: ${esc(x.prog)}</div><div class="anFrMini anMini"></div>
        <div style="margin:6px 0 2px"><b>Slots</b> (each beat; what was played there each time; pick a part to put there every time round, on this page only):</div>
        <table class="anFrT" style="border-collapse:collapse;font-size:13px;width:100%">${rows}</table>
        <div class="anFrSlot" style="margin-top:6px"><b>key:</b> ${sel("anFS",0,"",keys,E.shift||0)} <button type="button" class="anFReset">Back to as played</button></div></div>`}
    function frameEnv(p,x){const h=p.harmony||{},k=h.key,sc=h.scale||(k!=null?(h.mode==="minor"?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(d=>(k+d)%12):null);
      return{pieces:(p.pieces&&p.pieces[x.hand]||[]).slice().sort((a,b)=>a.t-b.t),notes:passNotes(p),time:p.time,scale:sc,chords:h.chords||[]}}
    function applyFrame(p,x){if(editP!==p.id){editP=p.id;edits=[]}edits=edits.filter(e=>e.fe!==x.id);const E=frEd[x.id];if(!E)return;const env=frameEnv(p,x),FF=frameFind;
      const words=[...(E.rhy||[]).map((r,q)=>r?FF.slotWord(x,q)+" in "+FF.BEAT_RHY[r].w:null).filter(Boolean),...(E.slots||[]).map((e,q)=>e?FF.slotWord(x,q)+" → "+(e.kind==="none"?"rest":e.swap?x.cycles[e.swap.k].slots[e.swap.q].label:FF.KW[e.kind]+(e.set?" ("+Object.entries(e.set).map(([k,v])=>FF.optWord(k,v)).join(", ")+")":"")):null).filter(Boolean),E.shift?"key "+(E.shift>0?"+":"−")+Math.abs(E.shift):null].filter(Boolean).join("; ");
      x.cycles.forEach((c,k)=>{let r=null;try{r=FF.buildBars(x,k,E,env)}catch(e){console.warn("frame build",e)}if(r)edits.push({a:c.a,b:r.b,put:{hands:[x.hand],ns:r.ns},fe:x.id,quiet:k>0,was:"Frame "+(x.id+1),to:{name:words||"as played"}})})}
    function wireFrame(lab,p,s){if(!s||!s.frame)return;const x=s.frame,box=lab.querySelector(".anFrame");if(!box)return;
      const st=()=>frEd[x.id]||(frEd[x.id]={slots:x.slots.map(()=>null),rhy:x.slots.map(()=>null),shift:0});
      const done=()=>{const E=frEd[x.id];if(E&&!E.slots.some(Boolean)&&!E.rhy.some(Boolean)&&!E.shift)delete frEd[x.id];applyFrame(p,x);render()};
      box.querySelectorAll(".anFRb").forEach(m=>m.onchange=()=>{st().rhy[+m.dataset.q]=m.value==="played"?null:m.value;done()});
      box.querySelectorAll(".anFK").forEach(m=>m.onchange=()=>{const E=st(),q=+m.dataset.q,v=m.value,env=frameEnv(p,x);
        if(v==="played")E.slots[q]=null;else if(v==="none")E.slots[q]={kind:"none"};
        else if(v[0]==="s"){const[,k,qq]=v.split(":");E.slots[q]={swap:{k:+k,q:+qq}}}
        else{const K=v.slice(2),src=env.pieces[(x.cycles[s.k||0].slots[q].ps||[])[0]];E.slots[q]={kind:K,set:frameFind.OPTS[K]?frameFind.defaults(K,src):null}}done()});
      box.querySelectorAll(".anFO").forEach(m=>m.onchange=()=>{const E=st(),q=+m.dataset.q,e=E.slots[q];if(!e||!e.set)return;const o=frameFind.OPTS[e.kind][m.dataset.k];e.set[m.dataset.k]=o.find(v=>String(v)===m.value);done()});
      const S=box.querySelector(".anFS");if(S)S.onchange=()=>{st().shift=+S.value;done()};
      const Z=box.querySelector(".anFReset");if(Z)Z.onclick=()=>{delete frEd[x.id];done()};
      /* one time round on a small staff, edits included, each bar's beats as brackets for the slots that hold something */
      const c=x.cycles[s.k||0],mc=box.querySelector(".anFrMini");
      try{mini(mc,p,{hand:x.hand,cyc:{from:c.a,to:c.b},parts:[]},null,editedNotes(p))}catch(e){console.warn("frame notation",e);mc.textContent=""}}
    function editBar(p,s){if(!s||s.places.length!==1)return"";const q=s.places[0],c=chordObjAt(p,q.a),from=c&&chordOf(c.name);if(!from)return"";
      const cur=(editP===p.id&&edits.find(e=>!e.put&&Math.abs(e.a-q.a)<40))||null;
      return`<div class="anEdit"><span>Swap the chord here (${esc(cur?cur.to.name:c.name)}):</span> ${swapChoices(p).map((o,i)=>`<button type="button" class="anSw" data-i="${i}" aria-pressed="${cur?cur.to.r===o.r&&cur.to.q===o.q:from.r===o.r&&from.q===o.q}">${esc(o.rn)} <small>${esc(o.name)}</small></button>`).join("")}</div>`}
    function chordObjAt(p,t){return(p.harmony&&p.harmony.chords||[]).find(c=>c.t<=t+40&&t+40<c.e)||null}
    let lisAc=null,lisSyn=null;
    function listen(p,s){if(!(typeof pianoSound!=="undefined"))return;const ns=editedNotes(p).filter(n=>(s.hand==="B"||(n.left?"L":"R")===s.hand)&&s.places.some(q=>n.t>=q.a-30&&n.t<q.b-30));if(!ns.length)return;
      try{if(!lisAc){lisAc=new(window.AudioContext||window.webkitAudioContext)();lisSyn=pianoSound.voice(lisAc)}lisAc.resume();const t0=ns[0].t,now=lisAc.currentTime+.05;
        for(const n of ns)lisSyn.on(n.midi,now+(n.t-t0)/1000,Math.max(.12,(n.dur||300)/1000),Math.min(100,n.v||64))}catch(e){console.warn("listen",e)}}
    /* put a figure at one place (Carter, 2026-12-16: "a way to select any figure and move it around the staff"): pick a hand
       and a figure (one from this piece, or any Known figure); it replaces that hand's notes there, written over the chord
       of that place (each note keeps its chord job, nearest key) at the hand's register. A figure from this piece keeps its
       own rhythm (stretched to the place); a Known figure's notes are spread evenly over the place. "Rest" empties it.
       Like the chord swap, this edits a copy on this page only. */
    let putHand="R";
    function libItems(p){const f=p.figures,out=[];
      for(const x of(f&&f.figs||[]))out.push({k:"f"+x.id,g:"In this piece",label:"Figure "+(x.id+1)+" · "+figName(x,f)+(x.hand==="B"?" (both hands)":"")});
      const PL=window.patternLib;if(PL&&PL.NOTES)PL.NOTES.forEach((n,i)=>/\b(I|ii) (IV|V|ii|vi)\b/.test((n.path||[]).join(" "))||out.push({k:"k"+i,g:n.mine?"Your known figures":"Known figures · "+((n.path||[])[0]||"other"),label:(n.path||[]).slice(1).join(" › ")||n.code}));
      out.push({k:"rest",g:"Other",label:"Rest (empty this hand here)"});return out}
    function placeNotes(p,k,q0,hand){const C0={r:0,q:"M"},c=chordObjAt(p,q0.a),to=chordOf(c&&c.name)||C0;
      /* start on the first key played at that place (a place's edge is worked out from the figure's length, so it can sit a
         few ms off the beat; the sheet writes notes on the grid) */
      const first=passNotes(p).filter(n=>n.t>=q0.a-30&&n.t<q0.b-30),q={a:first.length?Math.min(...first.map(n=>n.t)):q0.a,b:q0.b},len=q.b-q.a;
      const own=passNotes(p).filter(n=>(n.left?"L":"R")===hand&&n.t>=q.a-30&&n.t<q.b-30),lowNow=own.length?Math.min(...own.map(n=>n.midi)):hand==="L"?43:60;
      const fit=(ns,lo)=>{if(!ns.length)return ns;const m=Math.min(...ns.map(n=>n.midi));let s=Math.round((lo-m)/12)*12;return ns.map(n=>({...n,midi:n.midi+s}))};
      if(k==="rest")return{hands:[hand],ns:[]};
      if(k[0]==="f"){const f=p.figures,x=f&&f.figs.find(z=>z.id===+k.slice(1));if(!x)return null;const pl=placesOf(p,x)[0]||{a:x.cyc.from,b:x.cyc.to},cl=pl.b-pl.a,fc=chordOf((chordObjAt(p,pl.a)||{}).name)||C0;
        const hs=x.hand==="B"?["R","L"]:[hand],src=passNotes(p).filter(n=>(x.hand==="B"||(n.left?"L":"R")===x.hand)&&n.t>=pl.a-30&&n.t<pl.b-30);
        const moved=src.map(n=>({...n,t:q.a+(n.t-pl.a)*len/cl,dur:Math.max(60,(n.dur||200)*len/cl),midi:moveNote(n.midi,fc,to),left:x.hand==="B"?n.left:hand==="L"?1:0}));
        return{hands:hs,ns:x.hand==="B"?moved:fit(moved,lowNow)}}
      const PL=window.patternLib,it=PL&&PL.NOTES[+k.slice(1)];if(!it)return null;let G;try{G=PL.midisOf(it.code,60,0,!!it.exact)}catch(e){return null}
      const dt=len/G.length,ns=[];G.forEach((g,i)=>g.forEach(m=>ns.push({t:q.a+i*dt,midi:moveNote(m,C0,to),dur:Math.max(60,dt-20),v:64,left:hand==="L"?1:0})));
      return{hands:[hand],ns:fit(ns,lowNow)}}
    function putBar(p,s){if(!s||s.places.length!==1)return"";const groups={};for(const it of libItems(p))(groups[it.g]=groups[it.g]||[]).push(it);
      return`<div class="anEdit anPut"><span>Put a figure here:</span> <button type="button" class="anPH" data-h="R" aria-pressed="${putHand==="R"}">Right hand</button><button type="button" class="anPH" data-h="L" aria-pressed="${putHand==="L"}">Left hand</button>
        <input type="text" class="anPQ" placeholder="Search figures (e.g. Alberti)" style="width:190px"> <select class="anPS"><option value="">Choose a figure…</option>${Object.entries(groups).map(([g,xs])=>`<optgroup label="${esc(g)}">${xs.map(x=>`<option value="${x.k}">${esc(x.label)}</option>`).join("")}</optgroup>`).join("")}</select></div>`}
    /* the pieces each hand was cut into (figures as slots, part 1): a list to check the cuts against the sheet */
    function piecesList(p){const k=p&&p.pieces;if(!k||!window.pieces||!(k.R.length||k.L.length))return"";
      const row=x=>`<tr><td>${esc(pieces.where(x.pos,p.time))}</td><td>${esc(x.chord||"")}</td><td><b>${esc(x.words)}</b></td><td>${esc(pieces.rhythmWords(x.rhythm))}</td></tr>`;
      const hand=(h,name)=>k[h].length?`<h4 style="margin:8px 0 2px">${name} (${k[h].length})</h4><table class="anPcs" style="border-collapse:collapse;font-size:13px"><tr style="color:#999"><td>bar.beat</td><td>chord</td><td>piece</td><td>rhythm</td></tr>${k[h].map(row).join("")}</table>`:"";
      return`<details class="anPieces" open><summary><b>Pieces</b> (each hand cut into the small figures the app knows)</summary>${hand("R","Right hand")}${hand("L","Left hand")}</details>`}
    /* the figure tree (Carter, 2026-12-09): chord progression › chords › chord type › voicing › delivery › rhythm, scale runs,
       lines; or delivery first. A figure over several chords shows under its progression and under each chord. */
    let treeView="chord",lastP=null,lastFigs=null;
    /* BACHI runs once per piece (and again when its beat reading changes); the model loads the first time (about 26 MB) */
    const bachiBusy={},bachiErr={},bachiDone={};
    function bachiKey(p){const t=p.time||{};return(window.bachi?bachi.V:0)+":"+(t.sig||t.meter||"")+":"+(t.bpm||"")+":"+(t.beats?t.beats.length:0)+":"+p.notes.length}
    function bachiNote(){if(bachiErr.msg)return"couldn't run: "+bachiErr.msg;return window.bachi&&bachi.state==="ready"?"reading the chords…":"loading the chord model (about 21 MB download the first time; a few seconds to start)…"}
    function bachiRun(p){if(!window.bachi||!p.time||bachiBusy[p.id]||bachiErr.msg)return;const k=bachiKey(p);if(p.bachi&&p.bachi.k===k||bachiDone[p.id]===k)return;bachiBusy[p.id]=1;bachiDone[p.id]=k;
      bachi.analyse(passNotes(p),p.time).then(r=>{const q=passes().find(x=>x.id===p.id);if(q){q.bachi={k,v:r.v,ms:r.ms,chords:r.chords.map(c=>({t:c.t,e:c.e,name:c.name,words:c.words,rootPc:c.rootPc,bassPc:c.bassPc,quality:c.quality}))};savePass(q)}},
        e=>{bachiErr.msg=String(e&&e.message||e).slice(0,120);console.info("BACHI chord model not available:",String(e&&e.message||e))}).finally(()=>{delete bachiBusy[p.id];if(sel===p.id)render()})}
    function figTree(f){if(!window.figures||!figures.tree||!f.figs.some(x=>x.over||x.chordsUnder))return"";const root=figures.tree(f.figs,treeView);
      const leaf=ids=>ids.map(i=>`<a href="#anFig${i}" style="color:#8ab">Figure ${i+1}</a>`).join(", ");
      const node=(n,d)=>`<details class="anTreeN"${d<2?" open":""} style="margin-left:${d?14:0}px"><summary>${esc(n.name)} <span style="color:#888">(${n.n})</span>${n.figs.length?" · "+leaf(n.figs):""}</summary>${n.kids.map(k=>node(k,d+1)).join("")}</details>`;
      return`<div class="anTree" style="margin:6px 0 12px;font-size:14px;line-height:1.5"><div style="margin-bottom:4px">Sort by: <button class="anTreeV" data-v="chord" aria-pressed="${treeView==="chord"}">Chord › voicing › delivery › rhythm</button> <button class="anTreeV" data-v="delivery" aria-pressed="${treeView==="delivery"}">Delivery first</button></div>${root.kids.map(k=>node(k,0)).join("")}</div>`}
    /* a figure's card: one cycle written out (with its rhythm), ×N, its layers, parts and the figures it shares layers with */
    function figCard(x,f){const links=(f.links||[]).filter(l=>l.a===x.id||l.b===x.id).map(l=>{const o=l.a===x.id?l.b:l.a;return`<a href="#anFig${o}" style="color:#8ab">Figure ${o+1}</a> (same ${esc(l.shared.map(k=>({prog:"progression",len:"chord length",voicing:"voicing",form:"form",rhythm:"rhythm"})[k]||k).join(", "))})`});
      return`<div class="anFig" id="anFig${x.id}"><div class="anFigT"><b>Figure ${x.id+1}</b> · <b>${esc(window.figures&&figures.nameWords?figures.nameWords(x):"")}</b> <span style="color:#889;font-size:.85em">${esc(x.family||(window.figures&&figures.familyOf?figures.familyOf(x).label:x.form||""))}</span> · ${x.hand==="R"?"right hand":x.hand==="L"?"left hand":"both hands"} · <b>×${x.repeats}</b>${x.known?` · known figure: <i>${esc(x.known.name)}</i>`:""}${x.odd&&x.odd.length?` · <span style="color:#ff8a8a">${x.odd.length} odd note${x.odd.length>1?"s":""} (?)</span>`:""}</div>
        <div class="anMini"></div>${(()=>{const f0=swapOf(x);if(!f0)return"";const W={"1":"root","3":"3rd","5":"5th","7":"7th"},n=/7th|9th/.test((x.over[0].type||""))?4:3;
          return`<div class="anFigC anSwap" data-fig="${x.id}">Swap the arpeggio to start on the: ${ORDER.slice(0,n).map(d=>`<button type="button" data-to="${d}" aria-pressed="${d===f0}">${W[d]}${d===f0?" (as played)":""}</button>`).join(" ")}</div>`})()}<div class="anFigL">${esc(window.figures?figures.layerText(x.layers||{}):"")}</div>${x.rhythms&&x.rhythms.length?`<div class="anFigC"><b>rhythms</b> (same chord, any rhythm): ${x.rhythms.map(r=>esc(r.words||r.r)+" <b>×"+r.n+"</b>").join(" · ")}</div>`:""}${(()=>{const v=window.figures&&figures.versionsOf?figures.versionsOf(x):[];return v.length?`<div class="anFigC">version${v.length>1?"s":""}: ${v.map(q=>esc(q.label)+" <b>×"+q.n+"</b>").join(" · ")}</div>`:""})()}${x.tex&&window.texture?`<div class="anFigC">texture: <b>${esc(texture.label(x.tex.whole))}</b> = ${esc(texture.words(x.tex.whole))}${x.tex[x.hand]?" · this hand: "+esc(texture.label(x.tex[x.hand])):""}</div>`:""}<div class="anFigC">cell ${esc(x.cell.chrom)}${x.cell.slots?" · chord slots "+esc(x.cell.slots):""} · rhythm ${esc(x.cell.rhythm)} · found by ${esc((x.read||"").split("|").map(k=>window.figures&&(figures.P_NAME[k]||figures.R_NAME[k])||k).join(" + "))}${x.chance&&x.chance.p!=null?" · chance p = "+(x.chance.p<.001?"<0.001":x.chance.p.toFixed(3)):x.known?" · known, no chance test":""}</div>
        ${x.parts&&x.parts.length?`<div class="anFigC">parts: ${x.parts.map(q=>esc(q.label)).join(", ")}</div>`:""}${links.length?`<div class="anFigC">linked: ${links.join(", ")}</div>`:""}</div>`}
    /* one cycle on a small staff: the hand's notes in the cycle, written from the start of its bar; parts as brackets */
    /* the cycle's arpeggio moved to start on another chord tone (Carter, 2026-12-09: swap a 2nd-inversion arpeggio for a 1st):
       the bass stays, every note keeps its time and length, the notes above the bass take the chord tones in order from the
       chosen one, just above the bass, going the way the arpeggio went. from = the chord tone it starts on now ("5"), to = wanted */
    const DEGN={root:"1","3rd":"3","5th":"5","7th":"7"},ORDER=["1","3","5","7"];
    function swapOf(x){const o=x.over&&x.over[0];const m=o&&/in the bass, arpeggio from the (root|3rd|5th|7th)/.exec(o.vo||"");return m?DEGN[m[1]]:null}
    function revoice(ns,from,to){const G=[];for(const n of[...ns].sort((a,b)=>a.t-b.t)){const g=G[G.length-1];if(g&&n.t-g.t<=60)g.ns.push(n);else G.push({t:n.t,ns:[n]})}
      const lo=Math.min(...ns.map(n=>n.midi)),bass=G.find(g=>g.ns.some(n=>n.midi===lo)),up=G.filter(g=>g!==bass);if(up.length<2||up.some(g=>g.ns.length>1))return null;
      const rising=up[1].ns[0].midi>up[0].ns[0].midi,asc=[...up].map(g=>g.ns[0].midi).sort((a,b)=>a-b);
      /* the chord tones above the bass in chord order, starting from the one the arpeggio starts on now */
      const pcs=[...new Set(asc.map(m=>m%12))],degs=ORDER.slice(0,pcs.length),k0=degs.indexOf(from);if(k0<0)return null;
      const degOfPc={};pcs.forEach((pc,i)=>degOfPc[pc]=degs[(k0+i)%degs.length]);const pcOf=d=>+Object.keys(degOfPc).find(pc=>degOfPc[pc]===d);
      const k1=degs.indexOf(to);if(k1<0||isNaN(pcOf(to)))return null;const top=Math.max(...bass.ns.map(n=>n.midi));
      let m=top+1;while(m%12!==pcOf(to))m++;const notes=[m];for(let i=1;i<asc.length;i++){let q=notes[i-1]+1;const want=pcOf(degs[(k1+i)%degs.length]);while(q%12!==want)q++;notes.push(q)}
      const seq=rising?notes:notes.reverse();const out=bass.ns.map(n=>({...n}));up.forEach((g,i)=>out.push({...g.ns[0],midi:seq[i]}));return out.sort((a,b)=>a.t-b.t)}
    function mini(el,p,x,swapTo,all){const a=p.time;if(!a||!a.beats||!window.timeRead||!window.sheetRender)return;let ns=(all||passNotes(p)).filter(n=>(x.hand==="B"||(n.left?"L":"R")===x.hand)&&n.t>=x.cyc.from-30&&n.t<x.cyc.to-30);if(!ns.length)return;
      if(swapTo){const r=revoice(ns,swapOf(x),swapTo);if(r)ns=r}
      const B=a.beats;let k=0;while(k+1<B.length&&B[k+1]<=x.cyc.from+30)k++;const m=a.meter||4,k0=Math.max(0,k-(((k-(a.pickup||0))%m)+m)%m);
      const a2={...a,beats:B.slice(k0),pickup:0},sh=timeRead.sheet(ns.map(n=>({...n,dur:Math.min(n.dur||0,x.cyc.to-n.t)})),[],a2);if(!sh)return;
      el.innerHTML="<svg></svg>";sh.svg=el.querySelector("svg");sh.view=el;sheetRender(sh);
      const vb=sh.svg.getAttribute("viewBox").split(" ").map(Number);let o="";
      for(const q of x.parts||[]){const x1=sh.at(sh.T(q.from)),x2=sh.at(sh.T(q.to)),yy=vb[1]+14;o+=`<path d="M${x1} ${yy+8} V${yy} H${x2} V${yy+8}" fill="none" stroke="#7c3aed" stroke-width="2"/><text x="${(x1+x2)/2}" y="${yy-3}" font-size="12" text-anchor="middle" fill="#7c3aed">${esc(q.label)}</text>`}
      if(o){const g=document.createElementNS("http://www.w3.org/2000/svg","g");g.innerHTML=o;sh.svg.appendChild(g)}
      const W=+sh.svg.getAttribute("width");sh.svg.style.maxWidth="100%";if(W>700)sh.svg.setAttribute("width",700)}
    function wire(a){const c=a.querySelector(".anClose");if(c)c.onclick=close;
      a.querySelectorAll(".anSwap button").forEach(b=>b.onclick=()=>{const box=b.parentNode,id=+box.dataset.fig,f=lastFigs&&lastFigs.figs.find(y=>y.id===id),mc=a.querySelector("#anFig"+id+" .anMini");if(!f||!mc||!lastP)return;
        box.querySelectorAll("button").forEach(y=>y.setAttribute("aria-pressed",String(y===b)));try{mini(mc,lastP,f,b.dataset.to===swapOf(f)?null:b.dataset.to)}catch(e){console.warn("swap",e)}});a.querySelectorAll(".anTreeV").forEach(b=>b.onclick=()=>{treeView=b.dataset.v;render()});const s=a.querySelector(".anPick");if(s)s.onchange=()=>{sel=s.value;picked=s.selectedIndex>0;render()}}
    function onKey(e){if(e.key==="Escape")close()}
    function open(id){sel=id||null;picked=!!id;const a=el();a.hidden=false;document.body.style.overflow="hidden";addEventListener("keydown",onKey);render()}
    function close(){const a=el();a.hidden=true;document.body.style.overflow="";removeEventListener("keydown",onKey)}
    /* a new piece while the page is open: show it */
    function update(){const a=document.getElementById("fpAna");if(a&&!a.hidden&&!picked){sel=null;render()}}
    return{open,close,render,update,bachiBg:id=>{const q=passes().find(x=>x.id===id);if(q)bachiRun(q)},isOpen:()=>{const a=document.getElementById("fpAna");return!!a&&!a.hidden}}})();
  /* the readout lives in the Identification tab of the drawer on Home (Carter, 2026-12-07); older pages: under the chord name */
  function mount(){const names=document.getElementById("fpIdent")||document.getElementById("names");if(!names||document.getElementById("mxRead"))return;
    names.insertAdjacentHTML("beforeend",`<div id="mxRead" style="font-size:12px;color:#aaa;line-height:1.4;margin-top:4px"><label style="margin-right:8px"><input type="checkbox" id="mxAuto"${auto()?" checked":""}> Tempo from my playing</label><span class="t"></span><div class="p"></div><div class="c"></div><div class="v"></div><div class="l"></div><div class="f"></div><div class="h"></div><div class="fg"></div><div class="ps"><a href="#" class="psT" style="color:#8ab">↻ Re-read past playing</a><div class="psL" style="display:none"></div></div></div>`);
    const box=document.getElementById("mxRead");box.querySelector(".psT").onclick=e=>{e.preventDefault();const l=box.querySelector(".psL");l.style.display=l.style.display==="none"?"":"none";if(l.style.display==="")passList()};
    document.getElementById("mxAuto").onchange=e=>{try{localStorage.setItem(AUTO,e.target.checked?"1":"0")}catch(x){}live.on=[];live.bpm=null}}
  if(document.readyState==="loading")addEventListener("DOMContentLoaded",mount);else mount();
  /* past playing: the newest passages, each with a Re-read button; a re-read shows the passage in the readout above */
  function passList(){const l=document.querySelector("#mxRead .psL");if(!l)return;const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
    const all=passes().slice(-10).reverse();
    l.innerHTML=all.length?all.map(p=>`<div style="margin:2px 0">${new Date(p.d).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})} · ${p.notes.length} notes · <span class="pc">${esc(p.chords||"still playing")}</span>${p.time&&window.timeRead?'<br><small style="color:#999">'+esc(timeRead.text(p.time))+'</small>':''}${p.re?' <small>(re-read)</small>':''} <button data-ps="${p.id}" style="font-size:11px">↻ Re-read</button></div>`).join("")+`<button class="psAll" style="font-size:11px;margin-top:2px">↻ Re-read all ${passes().length}</button>`:"<i>Nothing kept yet. Play something in Free play; each stretch up to an 8 s break is kept.</i>";
    l.querySelectorAll("[data-ps]").forEach(b=>b.onclick=()=>{const r=reread(b.dataset.ps);if(r){last={...last,roles:r.roles,chords:r.chords,chord:r.chords[r.chords.length-1]||null,line:r.lines[r.lines.length-1]||null,form:r.form&&formText(r.form)?r.form:null,bpm:r.bpm,auto:false,time:r.time,harmony:r.harmony,figures:r.figures,ps:b.dataset.ps,done:true};show()}passList()});
    const a=l.querySelector(".psAll");if(a)a.onclick=()=>{rereadAll();passList()}}
  /* the matrix reading of a Carter created pattern, for its row on that page */
  function mineHTML(p){const r=mineRead(p);if(!r||(!r.chords.length&&!r.lines.length))return"";const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
    return"<br><small>Matrix: "+esc(r.chords.map(chordText).join(" → "))+(r.lines.length?(r.chords.length?"<br>":"")+esc(r.lines.map(lineText).join("; ")):"")+(r.links.length?" · "+r.links.length+" chord link"+(r.links.length>1?"s":""):"")+(formText(r.form)?"<br>Form: "+esc(formText(r.form)):"")+"</small>"}

  return{VERSION,detectBpm,tempo,units,rhythm,fit,read,hear,settle,end,release,pedal,holdPlays,reset:()=>{clearTimeout(endTimer);buf=[];passage=null;pedNow=0},passages:passes,scorePiece,scoreFigures,scoreScan,scoreFigs,reread,rereadAll,passNotes,take,minePattern,mineHTML,links,linksFor,corpusFor,scaleOf,roles,shape,SCALES,played:()=>load(PLAYED),chordText,chordName,voicingText,lineText,ROLE_NAMES,FIG_NAMES,handFigures,dynamics,articulation,figText,touchText,formText,FORM_NAMES,motifs,analysis};
})();
window.matrixTag=matrixTag;
