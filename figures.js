/* ---- Figures: patterns of play, second build (Carter's "Build plan: first figures build", approved 2026-12-08) ----
   Spec: "How Conklin finds patterns (and how figures.js compares)", sections "Viewpoints for every note", "Viewpoint rules",
   "Finding figures vs relating figures" and "Build plan". Runs once a piece is over, after the chords (chord-read.js).
   FINDING (note by note, per hand). Keys one hand strikes within SAME ms (chained, at most SAME_SPAN; 50 ms, Carter 2026-12-08) are one event. Each event
   is read many ways; the search joins ONE pitch reading + ONE rhythm reading + how many notes are struck together:
     pitch:  semitones · scale steps (on the piece's own scale ladder; semitones when a note is outside it) · chord slot
             (single notes: steps on the chord-tone ladder of each note's OWN chord, so a figure carries across chord
             changes; notes struck together: which chord tones they are, "{1 3 5 7}") · scale degree · contour
     rhythm: note value · place in the beat · longer / shorter / same (±SAME_LEN)
   A figure is a run of events that repeats: at least MIN_NOTES notes per cycle, at least MIN_REPEATS cycles in the piece; the
   longest repeat sets how far it runs. One odd note inside does not break it (marked "?"). A new figure must pass the chance
   test: CHANCE_X times what chance predicts and p < CHANCE_P (chance from the piano background tables when loaded,
   figure-background.js, else from the piece's own symbol counts). Known figures skip the test.
   LABELLING: the figure covering more notes wins overlapping notes; for the same notes, the most specific reading, then
   more notes covered, then the one played most. A cycle starts on a chord change or a strong beat. Parts are only brackets inside a figure's cycle, and
   only when the part is a known figure or a whole figure elsewhere in the piece.
   RELATING: every figure gets layer codes (progression, chord length, voicing, form, rhythm, key, hand); figures sharing
   layers are linked (the shared layers are their parent figure).
   Not here yet (spec): misplay points, non-chord tone types, per-note roman numerals, markers, style guessing, MGDP. */
const figures=(()=>{
  /* starting values (values doc) */
  const SET={FAST:120,MIN_NOTES:3,MIN_REPEATS:2,MAX_LEN:32,SAME:60,SAME_SPAN:150,SAME_LEN:.2,CHANCE_X:3,CHANCE_P:.01,HABIT:3,CANDS:40,BOTH:1};
  /* BOTH (Carter, 2026-12-16): a second search over every note as one stream, hands ignored (keys struck together by either
     hand are one event), so figures that the hand split breaks up are still found. It runs beside the per-hand search, which
     is unchanged; only figures that use notes from both hands are kept ("B"); the one-hand figures inside them stay listed
     and become its parts. 0 = off. */
  const P_READ=["semi","step","slot","deg","contour"],R_READ=["dur","place","lss","any"];
  /* "any" (Carter, 2026-12-18): the same chord struck again and again in different rhythms is ONE figure; its rhythms are kept
     as a list under it. Only keys struck together take part (a single note is no symbol in this reading), so arpeggios, runs
     and melody still need their rhythm to match. */
  const SPEC={semi:5,step:4,slot:3,deg:2,contour:1,dur:3,place:2,lss:1,any:0};
  const P_NAME={semi:"semitones",step:"scale steps",slot:"chord slots",deg:"scale degrees",contour:"contour"},R_NAME={dur:"note values",place:"place in the beat",lss:"longer/shorter",any:"any rhythm (chords)"};
  const VALS=[[4,"w"],[3,"h."],[2,"h"],[1.5,"q."],[1,"q"],[.75,"e."],[2/3,"q3"],[.5,"e"],[1/3,"e3"],[.25,"s"]];
  const valOf=b=>{const[v,n]=VALS.reduce((a,x)=>Math.abs(x[0]-b)<Math.abs(a[0]-b)?x:a);return Math.abs(v-b)<=Math.max(.08,v*.2)?n:"~"};
  const SIX=[[0,"1"],[.25,"e"],[.5,"&"],[.75,"a"]],TRI=[[0,"1"],[1/3,"la"],[2/3,"li"]];
  const placeOf=f=>{const near=g=>g.reduce((a,x)=>Math.abs(x[0]-f)<Math.abs(a[0]-f)?x:a);const s=near(SIX),t=near(TRI);return Math.abs(t[0]-f)+.02<Math.abs(s[0]-f)?t[1]:Math.abs(s[0]-f)<=.1||f>.9?(f>.9?"1":s[1]):"~"};
  const sgn=x=>x>0?"+":x<0?"−":"0";
  const mod=(a,b)=>((a%b)+b)%b;
  /* ---------------- the chord-tone ladder ---------------- */
  /* the nearest chord-tone key of a key and how far off it is; the slot counts chord-tone keys from A0 */
  function slotOf(m,ch){if(!ch)return null;const tones=ch.tones;let best=null;for(let d=0;d<=6&&!best;d++)for(const s of[-1,1]){const k=m+d*s;if(tones.includes(mod(k,12))){best={k,off:m-k};break}}
    if(!best)return null;let slot=0;for(let x=21;x<best.k;x++)if(tones.includes(x%12))slot++;return{slot,off:best.off}}
  const slotTxt=(s,base)=>s?String(s.slot-base)+(s.off?(s.off>0?"+":"−")+Math.abs(s.off):""):"?";
  /* ---------------- 1. events and their readings ---------------- */
  function context(notes,opt){
    const tm=opt.time&&opt.time.beats&&opt.time.beats.length>=2?opt.time:null,P0=60000/(opt.bpm||(tm&&tm.bpm)||90),B=tm?tm.beats:null;
    const idx=t=>{let lo=0,hi=B.length-1;if(t<=B[0])return 0;if(t>=B[hi])return hi-1;while(hi-lo>1){const m=(lo+hi)>>1;if(B[m]<=t)lo=m;else hi=m}return lo};
    const beatAt=t=>B?Math.max(1,B[Math.min(idx(t)+1,B.length-1)]-B[idx(t)])||P0:P0;
    const t0=notes.length?notes[0].t:0,posAt=t=>{if(!B)return(t-t0)/P0;const k=idx(t);return k+(t-B[k])/beatAt(t)};
    const meter=tm?(tm.sig==="6/8"?6:tm.meter||4):4,pick=tm?tm.pickup||0:0;
    const bar=t=>{const p=posAt(t),k=Math.round(p);return Math.abs(p-k)<=.15&&mod(k-pick,meter)===0};
    const strong=t=>{const p=posAt(t),k=Math.round(p);if(Math.abs(p-k)>.15)return false;const x=mod(k-pick,meter);return x===0||(meter===4&&x===2)||(meter===6&&x===3)};
    const H=opt.harmony&&opt.harmony.chords||[],T=window.chordRead&&chordRead.TYPES||[];
    const chords=H.map((c,i)=>{const ty=T.find(y=>y.sym===c.type);return ty?{i,name:c.name,root:c.rootPc,tones:ty.tones.map(q=>(c.rootPc+q.iv)%12),degs:ty.tones.map(q=>q.deg),rn:c.roman,t:c.t,e:c.e,kind:c.kind,voicings:c.voicings,sym:c.type}:null});
    const chordAt=t=>{let c=null;for(let i=0;i<H.length;i++){if(H[i].t<=t+SET.SAME)c=chords[i];else break}return c};
    const h=opt.harmony||{},key=h.key??opt.keyPc??null,mode=h.mode||"major";
    const scale=h.scale||(key!=null?(mode==="minor"?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(d=>(key+d)%12):null);
    return{beatAt,posAt,strong,bar,chordAt,chords,key,mode,scale,keyName:h.keyName||null,meter}}
  /* keys one hand strikes together: within SAME ms of the last one, at most SAME_SPAN after the first */
  function eventsOf(notes,hand,ctx){if(window.rolled)rolled.mark(notes);const ns=notes.filter(n=>hand===2||(n.left?1:0)===hand).sort((a,b)=>a.t-b.t||a.midi-b.midi),G=[];
    /* a rolled chord (roll.js) is one event too */
    for(const n of ns){const g=G[G.length-1];if(g&&(n.t-g.last<=SET.SAME&&n.t-g.t<=SET.SAME_SPAN||window.rolled&&rolled.same(g,n))){g.ns.push(n);g.last=n.t}else G.push({t:n.t,last:n.t,ns:[n]})}
    const sc=ctx.scale,key=ctx.key,rel=sc?sc.map(p=>mod(p-key,12)):null;
    /* scale steps on the piece's own ladder (7 per octave), null when the key isn't in the scale */
    const dIdx=m=>{if(!rel)return null;const r=m-key,o=Math.floor(r/12),k=rel.indexOf(mod(r,12));return k<0?null:o*7+k};
    const degOf=m=>{if(!sc)return null;const pc=mod(m,12),k=sc.indexOf(pc);if(k>=0)return String(k+1);const up=sc.indexOf(mod(pc+1,12)),dn=sc.indexOf(mod(pc-1,12));return up>=0&&!(dn===3)?"♭"+(up+1):dn>=0?"♯"+(dn+1):"?"};
    const E=G.map(g=>{const ms=[...new Set(g.ns.map(n=>n.midi))].sort((a,b)=>a-b);return{t:Math.round(g.t),ms,main:hand?ms[0]:ms[ms.length-1],size:ms.length,dur:Math.round(Math.max(...g.ns.map(n=>n.dur||0))),v:Math.max(...g.ns.map(n=>n.v||0)),ns:g.ns,hand:hand===2?"B":hand?"L":"R",rolled:g.ns.length>1&&!!g.ns[0].roll&&g.ns.every(n=>n.roll===g.ns[0].roll)||undefined}});
    E.forEach((e,i)=>{const nx=E[i+1],pv=E[i-1];e.ioi=nx?nx.t-e.t:e.dur||ctx.beatAt(e.t);e.beat=ctx.beatAt(e.t);e.pos=ctx.posAt(e.t);e.strong=ctx.strong(e.t);e.bar=ctx.bar(e.t);e.chord=ctx.chordAt(e.t);
      e.fast=e.ioi<SET.FAST;e.val=e.fast?"fast":valOf(e.ioi/e.beat);e.place=e.fast?"fast":placeOf(mod(e.pos,1));e.rhy=e.fast?"fast":e.val+"@"+e.place;
      e.chordChange=!pv||(pv.chord&&pv.chord.i)!==(e.chord&&e.chord.i);
      e.deg=degOf(e.main);
      const R={dur:e.fast?"fast":e.val,place:e.place,lss:e.fast?"fast":!pv?"·":Math.abs(e.ioi/pv.ioi-1)<=SET.SAME_LEN?"=":e.ioi>pv.ioi?">":"<"};
      const d=pv?e.main-pv.main:null,da=pv?dIdx(pv.main):null,db=dIdx(e.main);
      let slot=null;if(e.size>1){slot=e.chord?"{"+[...new Set(e.ms.map(m=>{const k=e.chord.tones.indexOf(m%12);return k<0?"x":e.chord.degs[k]}))].sort().join(" ")+"}":null}
        else if(pv&&e.chord){const a=slotOf(pv.main,e.chord),b=slotOf(e.main,e.chord);slot=a&&b?(b.slot-a.slot)+(b.off?"o"+b.off:"")+(a.off?"f"+a.off:""):null}else if(!pv)slot="·";
      const P={semi:pv?String(d):"·",step:!pv?"·":sc?(da!=null&&db!=null?String(db-da):"s"+d):null,slot,deg:e.deg,contour:pv?sgn(d):"·"};
      e.read={P,R}});
    return E}
  /* the symbols the search runs on: one pitch reading + one rhythm reading + notes struck together */
  const combos=()=>P_READ.flatMap(p=>R_READ.map(r=>p+"|"+r));
  const tokens=(E,combo)=>{const[p,r]=combo.split("|");return E.map(e=>e.read.P[p]==null||r==="any"&&e.size<2?null:e.read.P[p]+"|"+(r==="any"?"*":e.read.R[r])+"|"+e.size)};
  /* every hand's symbols for every combo (also used offline to build the background tables) */
  function tokensOf(input,opt={}){const notes=(input||[]).filter(n=>n&&n.midi!=null);if(!notes.length)return null;const ctx=context(notes,opt),out={};
    const ev={};for(const h of[0,1]){const E=eventsOf(notes,h,ctx);ev[h?"L":"R"]=E;out[h?"L":"R"]=Object.fromEntries(combos().map(c=>[c,tokens(E,c)]))}
    /* opt.both: the both-hands stream too ("B", hands ignored), for the corpus tools */
    if(opt.both){const E=eventsOf(notes,2,ctx);ev.B=E;out.B=Object.fromEntries(combos().map(c=>[c,tokens(E,c)]))}
    /* the events themselves ride along, not enumerable (the background builder only walks the tokens) */
    Object.defineProperty(out,"events",{value:ev,enumerable:false});return out}
  /* ---------------- 2. finding repeats ---------------- */
  /* every run of tokens that turns up MIN_REPEATS+ times (overlaps allowed), only the maximal ones */
  function repeats(T,minT=1){const n=T.length,found=[];let groups=new Map();
    for(let i=0;i+minT<=n;i++){const s=T.slice(i,i+minT);if(s.includes(null))continue;const k=s.join("\u0001");if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)}
    let L=minT;while(groups.size&&L<=SET.MAX_LEN){const rep=[...groups].filter(([,s])=>s.length>=SET.MIN_REPEATS);if(!rep.length)break;
      for(const[k,s]of rep)found.push({L,starts:s,key:k});
      const next=new Map();for(const[,s]of rep)for(const i of s){if(i+L>=n||T[i+L]==null)continue;const k=T.slice(i,i+L+1).join("\u0001");if(!next.has(k))next.set(k,[]);next.get(k).push(i)}
      groups=next;L++}
    const byL=new Map();for(const p of found){if(!byL.has(p.L))byL.set(p.L,[]);byL.get(p.L).push(p)}
    return found.filter(p=>{const longer=byL.get(p.L+1)||[],ss=p.starts.join(",");
      return!longer.some(q=>q.starts.length===p.starts.length&&(q.starts.join(",")===ss||q.starts.map(x=>x+1).join(",")===ss))})}
  /* the smallest unit a token run repeats (its period) */
  const periodOf=T=>{for(let p=1;p<=T.length/2;p++){let ok=true;for(let i=p;i<T.length&&ok;i++)if(T[i]!==T[i-p])ok=false;if(ok)return p}return T.length};
  /* readings that measure a move from the note before: one wrong note changes two symbols */
  const MOVE={semi:1,step:1,contour:1,slot:1,deg:0};
  /* every place the cell runs: a run follows the cell around its cycle; one odd note (two symbols for a move reading) is let
     through when two whole cycles came before it and a whole cycle follows it. A run that isn't periodic (one cycle) must start at the cell's start */
  /* the first note of a hand has no move before it ("·"): it fits any move */
  const fit=(t,c)=>{if(t===c)return true;if(t==null||c==null||t.indexOf("·")<0)return false;const a=t.split("|"),b=c.split("|");return a.length===b.length&&a.every((x,i)=>x==="·"||x===b[i])};
  function runsOf(T,cell,moveRead){const p=cell.length,n=T.length,runs=[],gap=moveRead?2:1;let j=0;
    while(j<n){let r=-1;for(let q=0;q<p&&r<0;q++){let ok=true;for(let k=0;k<p&&ok;k++)if(!fit(T[j+k],cell[(q+k)%p]))ok=false;if(ok)r=q}
      if(r<0){j++;continue}
      let k=j+p,odd=[],lastOdd=-1e9;
      for(;;){if(k<n&&fit(T[k],cell[(r+k-j)%p])){k++;continue}
        /* an odd note: a short mismatch followed by a whole cycle back in step */
        let fixed=false;for(let g=1;g<=gap&&!fixed;g++){if(k+g+p>n||k-lastOdd<p+gap||k-j<2*p)break;let ok=true;for(let x=0;x<p&&ok;x++)if(!fit(T[k+g+x],cell[(r+k+g+x-j)%p]))ok=false;if(ok){odd.push(k);lastOdd=k;k=k+g+p;fixed=true}}
        if(!fixed)break}
      const len=k-j;if(len>=2*p||r===0)runs.push({s:j,e:k-1,phase:r,odd});j=k}
    return runs}
  /* ---------------- 3. chance ---------------- */
  const lgam=x=>{const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,.001208650973866179,-5395239384953e-18];let y=x,t=x+5.5;t-=(x+.5)*Math.log(t);let s=1.000000000190015;for(const k of c)s+=k/++y;return-t+Math.log(2.5066282746310005*s/x)};
  /* P(X >= k) for X ~ Binomial(N, q) */
  function tail(N,q,k){if(k<=0)return 1;if(q<=0)return 0;if(q>=1)return 1;let s=0;for(let i=k;i<=N;i++){const l=lgam(N+1)-lgam(i+1)-lgam(N-i+1)+i*Math.log(q)+(N-i)*Math.log(1-q);s+=Math.exp(l);if(i>k+50&&Math.exp(l)<1e-12)break}return Math.min(1,s)}
  /* the chance of a run of symbols: the background tables (first order, smoothed) when loaded, else the piece's own counts */
  function chanceOf(cell,T,bg){if(bg&&bg.n){const V=Math.max(50,bg.v||0),u=x=>((bg.uni[x]||0)+.5)/(bg.n+.5*V),b=(a,x)=>{const ca=bg.uni[a]||0;return((bg.bi[a+" "+x]||0)+.5*u(x)*V/10)/(ca+.5*V/10)};
      let p=u(cell[0]);for(let i=1;i<cell.length;i++)p*=b(cell[i-1],cell[i]);return p}
    const cnt=new Map();let n=0;for(const x of T)if(x!=null){cnt.set(x,(cnt.get(x)||0)+1);n++}let p=1;for(const x of cell)p*=(cnt.get(x)||0)/Math.max(1,n);return p}
  /* ---------------- 4. the whole piece ---------------- */
  /* notes [{t,midi,dur,v,left}], opt {time (time analysis), harmony (chordRead result), keyPc, bpm} */
  function analyse(input,opt={}){const notes=(input||[]).filter(n=>n&&n.midi!=null).map(n=>({...n}));if(notes.length<SET.MIN_NOTES)return null;
    const ctx=context(notes,opt),BG=opt.background!==undefined?opt.background:window.figureBackground||null,KF=window.knownFigures||null;
    const hands={},all={},figs=[];
    for(const hand of[0,1])all[hand?"L":"R"]=eventsOf(notes,hand,ctx);
    /* both hands as one stream (only when both hands play) */
    const HS=["R","L"];if(SET.BOTH&&all.R.length&&all.L.length){all.B=eventsOf(notes,2,ctx);HS.push("B")}
    for(const h of HS){const E=all[h],n=E.length,C=[];if(n<2){hands[h]={events:n,figures:[],stretches:[]};continue}
      /* candidate cells from every reading: the maximal repeats, cut down to their cycle (3+ notes) */
      for(const combo of combos()){const T=tokens(E,combo);if(T.every(x=>x==null))continue;const seen=new Map();
        for(const p of repeats(T)){const toks=p.key.split("\u0001");let per=periodOf(toks),cell=toks.slice(0,per);
          const notesIn=c=>c.reduce((s,x)=>s+(+x.split("|")[2]||1),0);while(notesIn(cell)<SET.MIN_NOTES&&cell.length<SET.MAX_LEN)cell=cell.concat(toks.slice(0,per));
          /* one key per cycle, whatever note it starts on */
          const k=cell.map((_,q)=>cell.slice(q).concat(cell.slice(0,q)).join("\u0001")).sort()[0];const o=seen.get(k);if(!o||p.L*p.starts.length>o.w)seen.set(k,{cell,w:p.L*p.starts.length})}
        const pick=[...seen.values()].sort((a,b)=>b.w-a.w).slice(0,SET.CANDS);
        for(const{cell}of pick){const[pr,rr]=combo.split("|"),runs=runsOf(T,cell,MOVE[pr]);
          const cycles=runs.reduce((s,r)=>s+Math.floor((r.e-r.s+1)/cell.length),0);if(cycles<SET.MIN_REPEATS)continue;
          const cover=runs.reduce((s,r)=>s+r.e-r.s+1,0);
          /* is it a known figure (the cell's notes, either the exact intervals or the chord slots around its cycle)? */
          const r0=runs[0],ev=E.slice(r0.s,r0.s+cell.length);const known=KF&&KF.matchCell?KF.matchCell(cellOf(ev),h):null;
          /* a chord struck again in any rhythm is plain repetition, not a chance pattern: no chance test */
          let chance=null;if(!known&&rr!=="any"){const N=Math.max(1,n-cell.length+1),q=chanceOf(cell,T,BG&&BG.t&&BG.t[h+":"+combo]),exp=N*q;
            chance={expected:Math.round(exp*1000)/1000,p:tail(N,q,cycles)};if(!(cycles>=SET.CHANCE_X*exp&&chance.p<SET.CHANCE_P))continue}
          C.push({h,combo,pr,rr,cell,runs,cycles,cover,known,chance,T})}}
      /* labelling: the figure covering more notes wins overlapping notes; then a known figure; then the most specific reading */
      /* ties (Carter 2026-12-08): figures that fit the SAME notes: the most specific reading, then the one covering more
         notes, then the one played most (a known figure you play often, else more cycles here). Different notes: the figure
         covering more notes wins the overlap */
      const spec=c=>SPEC[c.pr]*10+SPEC[c.rr],played=c=>(c.known&&KF&&KF.playCount?KF.playCount(c.known.id):0)*1000+c.cycles;
      for(const c of C)c.set=c.runs.map(r=>r.s+"-"+r.e).join(",");
      /* same notes: the shortest repeating cycle first (an exact 16-note repeat whose chord reading is 0 2 1 2 four times is
         that 4-note figure following the chords, which the progression layer records), then the most specific reading */
      const per=(a,b)=>a.cell.length!==b.cell.length&&(Math.max(a.cell.length,b.cell.length)%Math.min(a.cell.length,b.cell.length)===0)?a.cell.length-b.cell.length:0;
      C.sort((a,b)=>a.set===b.set?per(a,b)||spec(b)-spec(a)||b.cover-a.cover||played(b)-played(a):b.cover-a.cover||spec(b)-spec(a)||played(b)-played(a));
      const owner=new Array(n).fill(null),kept=[];
      /* the both-hands search keeps only figures that use both hands; one-hand repeats belong to the per-hand search */
      const twoHands=c=>{const s=new Set();for(const r of c.runs)for(let i=r.s;i<=r.e;i++)for(const x of E[i].ns)s.add(x.left?1:0);return s.size>1};
      for(const c of C){if(h==="B"&&!twoHands(c))continue;const p=c.cell.length,runs=[];
        for(const r of c.runs){let a=r.s;for(let i=r.s;i<=r.e+1;i++){if(i>r.e||owner[i]){if(i-a>=p)runs.push({s:a,e:i-1,phase:mod(r.phase+(a-r.s),p),odd:r.odd.filter(x=>x>=a&&x<i)});a=i+1}}}
        const cycles=runs.reduce((s,r)=>s+Math.floor((r.e-r.s+1)/p),0);if(cycles<SET.MIN_REPEATS)continue;
        const f={...c,runs,cycles,id:figs.length+kept.length};for(const r of runs)for(let i=r.s;i<=r.e;i++)owner[i]=f;kept.push(f)}
      kept.sort((a,b)=>a.runs[0].s-b.runs[0].s);
      for(const f of kept){describe(f,E,ctx);figs.push(f)}
      hands[h]={events:n,figures:kept};if(opt.debug)hands[h].cands=C.map(c=>[c.combo,c.cell.join(" "),c.cover,c.cycles,c.runs.map(r=>[r.s,r.e]),c.chance,c.known&&c.known.name])}
    /* parts: a known figure or another whole figure inside one cycle (brackets only) */
    for(const f of figs)f.parts=partsOf(f,figs,all[f.h],KF);
    /* a both-hands figure's parts: the one-hand figures whose whole cycle sits inside one of its cycles (they stay listed too) */
    for(const f of figs)if(f.h==="B"){const p=f.cell.length,cyc=new Set(all.B.slice(f.start,f.start+p).flatMap(e=>e.ns));
      for(const g of figs){if(g.h==="B")continue;const E=all[g.h],q=g.cell.length;
        for(const r of g.runs){let hit=null;for(let i=r.s;i+q-1<=r.e&&!hit;i++){const ev=E.slice(i,i+q);if(ev.every(e=>e.ns.every(x=>cyc.has(x))))hit=ev}
          if(hit){f.parts.push({from:hit[0].t,to:hit[q-1].t+Math.max(hit[q-1].dur,1),fig:g.id,hand:g.h,label:(g.h==="R"?"right hand":"left hand")+": figure "+(g.id+1)});break}}}
      f.parts.sort((x,y)=>x.from-y.from)}
    figs.forEach((f,i)=>f.id=i);
    /* relating: figures that share layers */
    const rotEq=(a,b)=>{if(a===b)return true;const A=a.split(" "),B=b.split(" ");if(A.length!==B.length)return false;for(let k=1;k<A.length;k++)if(A.slice(k).concat(A.slice(0,k)).join(" ")===b)return true;return false};
    const same=(k,x,y)=>x&&y&&(k==="prog"||k==="len"?rotEq(x,y):x===y);
    const links=[];for(let i=0;i<figs.length;i++)for(let j=i+1;j<figs.length;j++){const sh=LAYERS.filter(k=>k!=="key"&&k!=="hand"&&same(k,figs[i].layers[k],figs[j].layers[k]));if(sh.length>=2||sh.includes("prog")&&sh.length>=1&&figs[i].h!==figs[j].h)links.push({a:i,b:j,shared:sh})}
    for(const h of HS)if(hands[h].figures)hands[h].stretches=hands[h].figures.flatMap(f=>f.runs.map(r=>stretchOf(f,r,all[h])));
    const cells={};for(const h of HS)cells[h]=all[h].map(e=>({t:e.t,ms:e.ms,rhy:e.rhy,deg:e.deg,size:e.size,read:e.read.P}));
    return{v:2,hands,figures:figs.map(slimFig),links,cells,key:ctx.keyName,set:{...SET},background:BG?BG.name||"tables":"this piece"}}
  /* a cycle's notes in the figure code: semitones from its first note (keys together in brackets), its chord slots from the
     chord tone it starts on, its rhythm units */
  function cellOf(ev){const first=ev[0],ch=first.chord,base=slotOf(first.main,ch);
    const chrom=ev.map(e=>e.ms.length>1?"["+e.ms.map(m=>m-first.main).join(" ")+"]":String(e.main-first.main)).join(" ");
    const slots=base?ev.map(e=>slotTxt(slotOf(e.main,e.chord||ch),base.slot)).join(" "):null;
    const start=ch&&base?(base.off?"("+(base.off>0?"+":"−")+Math.abs(base.off)+") ":"")+ch.degs[ch.tones.indexOf(mod(first.main-base.off,12))]:null;
    return{chrom,start,slots,rhythm:ev.map(e=>e.rhy).join(" "),rootOff:ch?mod(first.main-ch.root,12):null,sizes:ev.map(e=>e.size)}}
  /* ---------------- 5. describing a figure ---------------- */
  const LAYERS=["prog","len","voicing","form","rhythm","key","hand"];
  function describe(f,E,ctx){const p=f.cell.length,r0=f.runs[0];
    /* a cycle starts on a chord change or a strong beat (the first such event in the first cycle) */
    let j=r0.s;const lim=Math.min(r0.s+p-1,r0.e),find=t=>{for(let i=r0.s;i<=lim;i++)if(t(E[i]))return i;return-1};
    for(const t of[e=>e.chordChange,e=>e.bar,e=>e.strong]){const i=find(t);if(i>=0){j=i;break}}
    if(j+p-1>r0.e)j=r0.s;const ev=E.slice(j,j+p);f.start=j;f.ev=ev;
    f.cellCode=cellOf(ev);f.from=E[f.runs[0].s].t;const lastR=f.runs[f.runs.length-1];f.to=E[lastR.e].t+Math.max(E[lastR.e].dur,1);
    f.cyc={from:ev[0].t,to:(E[j+p]||ev[ev.length-1]).t+(E[j+p]?0:Math.max(ev[ev.length-1].dur,1))};
    f.repeats=Math.round(f.runs.reduce((s,r)=>s+(r.e-r.s+1)/p,0)*10)/10;
    /* chords in any rhythm: each cycle's rhythm, counted */
    if(f.rr==="any"){const m=new Map();for(const r of f.runs)for(let i=r.s;i+p-1<=r.e;i+=p){const k=E.slice(i,i+p).map(e=>e.val).join(" ");m.set(k,(m.get(k)||0)+1)}
      f.rhythms=[...m].map(([r,n])=>({r,n,words:rhythmWords(r)})).sort((a,b)=>b.n-a.n)}
    const segE=f.runs.flatMap(r=>E.slice(r.s,r.e+1));f.odd=f.runs.flatMap(r=>r.odd.map(i=>E[i].t));
    f.span=Math.max(...segE.flatMap(e=>e.ms))-Math.min(...segE.flatMap(e=>e.ms));
    f.form=formOf(ev);f.name=nameOf(ev,segE);
    /* layers: what the figure plays over and how */
    const span=[f.from,f.to],chs=ctx.chords.filter(c=>c&&c.e>span[0]+SET.SAME&&c.t<span[1]-SET.SAME);
    const dedupe=a=>a.filter((x,i)=>!i||x!==a[i-1]);
    /* a chord lasts until the next chord starts (its keys may be let go sooner) */
    let lens=chs.map(c=>{const nx=ctx.chords[c.i+1],end=Math.min(nx?nx.t:c.e,span[1]),b=ctx.beatAt(c.t);return Math.round((end-Math.max(c.t,span[0]))/b*2)/2});
    const vo=dedupe(chs.flatMap(c=>(c.voicings&&c.voicings[f.h]||[]).map(v=>v.code)));
    /* the progression and chord lengths as one turn of what repeats (I IV V I played twice = "I IV V I") */
    const unit=a=>{const per=periodOf(a.map(String));return a.slice(0,per)};
    /* the last chord is cut off where the figure stops: left out of the lengths when shorter */
    if(lens.length>1&&lens[lens.length-1]<lens[lens.length-2])lens.pop();
    const prog=unit(dedupe(chs.map(c=>c.rn||c.name))),lu=unit(lens);
    /* the chords under it (Carter's figure tree, 2026-12-09): `over` = the chords one cycle plays over, in order (2+ = a
       figure over a progression); `chords` = every chord type + this hand's voicing it is played over, cycle by cycle, with counts */
    const TY=sym=>(window.chordRead&&chordRead.TYPES||[]).find(y=>y.sym===sym);
    /* the voicing is this figure's own notes over that chord, pooled (one cycle's notes inside the chord) */
    const vOf=(c,i0,i1)=>{const ms=E.slice(i0,i1+1).filter(e=>e.t>=c.t-SET.SAME&&e.t<c.e).flatMap(e=>e.ms),ty=TY(c.sym);if(!ms.length||!ty||!chordRead.voicingOf)return voicingWords(null);try{return voicingWords(chordRead.voicingOf(ms,c.root,ty,c.sym,c.t,false))}catch(e){return voicingWords(null)}};
    /* a broken figure over one chord (bass then arpeggio…) is named by its bass and the chord tone its arpeggio starts on
       (Carter, 2026-12-09: the same figure in another inversion is a version of it, not a new figure) */
    const block=/^block/.test(f.form||"");
    const vOf2=(c,i0,i1)=>{if(!block){const w=arpWords(E.slice(i0,i1+1).filter(e=>e.t>=c.t-SET.SAME&&e.t<c.e),c);if(w)return w}return vOf(c,i0,i1)};
    const ch1=(c,i0,i1)=>({rn:c.rn||c.name,type:typeWords(c.sym),vo:vOf2(c,i0,i1)}),under=(a,b)=>ctx.chords.filter(c=>c&&c.e>a+SET.SAME&&c.t<b-SET.SAME);
    {const o=[];for(const c of under(f.cyc.from,f.cyc.to)){const x=ch1(c,f.start,f.start+p-1),l=o[o.length-1];if(!l||l.rn!==x.rn)o.push(x)}f.over=o;
      /* a one-chord figure (Alberti…) whose cycle crosses a chord change is the figure moving from one chord into the next
         (Carter, 2026-12-09: Mozart starts the new chord's pattern on the shared note): filed as that change, e.g.
         "I → IV (C major → F major)", not as a voicing of either chord */
      const rootOf=c=>(String(c.name||"").match(/^[A-G][♯♭#b]?/)||[""])[0],nm=c=>(rootOf(c)+" "+typeWords(c.sym).replace(/ triad$/,"")).trim();
      const all=new Map(),chg=new Map();for(const r of f.runs)for(let i=r.s;i+p-1<=r.e;i+=p){const a=E[i].t,b=E[i+p-1].t+Math.max(E[i+p-1].dur,1),cs=under(a,b);
        /* (Carter: the cycle holds a condensed voicing of both chords) each note goes to every chord it belongs to, a shared
           note to both; each chord's voicing is read from its notes. Only one chord gets notes: not a real change, filed
           under that chord */
        if(cs.length>1&&o.length<=1){const cms=E.slice(i,i+p).flatMap(e=>e.ms),per=cs.map(c=>({c,ms:cms.filter(m=>c.tones&&c.tones.includes(m%12))}));
          const own=per.filter(q=>q.ms.some(m=>!per.some(z=>z!==q&&z.ms.includes(m))));
          if(own.length>=2){const vw=q=>{const ty=TY(q.c.sym);try{return voicingWords(ty&&chordRead.voicingOf?chordRead.voicingOf(q.ms,q.c.root,ty,q.c.sym,q.c.t,false):null)}catch(e){return voicingWords(null)}};
            const lab=own.map(q=>q.c.rn||q.c.name).join(" → ")+" ("+own.map(q=>nm(q.c)+", "+vw(q)).join(" → ")+")",y=chg.get(lab)||{label:lab,n:0};y.n++;chg.set(lab,y);continue}
          const one=own[0]||per.sort((a,b)=>b.ms.length-a.ms.length)[0];if(one&&one.ms.length){const ty=TY(one.c.sym);let vo=block?null:arpWords(E.slice(i,i+p).filter(e=>e.ms.some(m=>one.ms.includes(m))),one.c);if(!vo)try{vo=voicingWords(ty&&chordRead.voicingOf?chordRead.voicingOf(one.ms,one.c.root,ty,one.c.sym,one.c.t,false):null)}catch(e){vo=voicingWords(null)}
            const k=typeWords(one.c.sym)+"|"+vo,y=all.get(k)||{type:typeWords(one.c.sym),vo,n:0};y.n++;all.set(k,y)}continue}
        for(const c of cs){const x=ch1(c,i,i+p-1),k=x.type+"|"+x.vo,y=all.get(k)||{type:x.type,vo:x.vo,n:0};y.n++;all.set(k,y)}}
      /* a cycle missing a note over its chord (no spacing to name) joins the full version of the same position */
      for(const[k,y]of[...all]){if(/,/.test(y.vo)||/no chord|in the bass/.test(y.vo))continue;const full=[...all.values()].filter(z=>z!==y&&z.type===y.type&&z.vo.startsWith(y.vo+",")).sort((a,b)=>b.n-a.n)[0];if(full){full.n+=y.n;all.delete(k)}}
      f.chordsUnder=[...all.values()].sort((a,b)=>b.n-a.n);f.changesUnder=[...chg.values()].sort((a,b)=>b.n-a.n)}
    f.layers={prog:chs.length?prog.join(" "):null,len:lens.length?(lu.every(x=>x===lu[0])?lu[0]+" beats each":lu.join(" ")):null,
      voicing:vo.length?[...new Set(vo)].slice(0,4).join(", "):null,form:f.form,rhythm:f.cellCode.rhythm,key:ctx.keyName,hand:f.h};
    return f}
  /* ---- the figure tree (Carter, 2026-12-09): chord progression › chords › chord type › voicing › delivery › rhythm;
     scale runs › delivery › rhythm; lines › contour › rhythm. A figure over several chords is filed under its progression and
     again under each chord it plays over. A second view puts delivery first. ---- */
  const TYPEW={"":"major triad",m:"minor triad",dim:"diminished triad",aug:"augmented triad",sus4:"sus4",sus2:"sus2","7":"dom 7th",maj7:"major 7th",m7:"minor 7th",
    m7b5:"half-diminished 7th",dim7:"diminished 7th","6":"major 6th",m6:"minor 6th",add9:"major add9",madd9:"minor add9","7sus4":"dom 7th sus4",mMaj7:"minor-major 7th",maj9:"major 9th","9":"dom 9th",m9:"minor 9th"};
  function typeWords(sym){return sym==null?"chord":TYPEW[sym]||sym}
  function voicingWords(v){if(!v||!v.emphasis)return"no chord tones";const b=v.emphasis.bottom,inv={"1":"root position","3":"1st inversion","5":"2nd inversion","7":"3rd inversion"}[b]||b+" in the bass";
    const g=v.core&&v.core.gaps||[],sp=g.length&&g.every(x=>x===1)?"close":g.length?"open ("+g.join(" ")+")":"";const ex=(v.extras||[]).length;return[inv,sp,ex?"+"+ex+" extra":""].filter(Boolean).join(", ")}
  /* a bass + arpeggio version in words: "root in the bass, arpeggio from the 5th (2nd inversion)". ev = one cycle's events
     over chord c (each {ms}); null when there's no bass under at least two single notes */
  const DEGW={"1":"root","3":"3rd","5":"5th","7":"7th","9":"9th","2":"2nd","4":"4th","6":"6th","11":"11th","13":"13th"};
  const INV={"1":"root position","3":"1st inversion","5":"2nd inversion","7":"3rd inversion"};
  function arpWords(ev,c){if(!c||!c.tones||!ev||ev.length<3)return null;const dg=m=>{const k=c.tones.indexOf(mod(m,12));return k<0?null:String(c.degs[k])};
    const lo=Math.min(...ev.flatMap(e=>e.ms)),bass=ev.find(e=>e.ms.includes(lo)),up=ev.filter(e=>e!==bass);
    if(up.length<2||up.some(e=>e.size>1)||Math.min(...up.map(e=>e.ms[0]))<=Math.max(...bass.ms))return null;
    /* an arpeggio: the notes above the bass go one way (Alberti, rocking… go back and forth and keep the plain voicing) */
    const d=up.slice(1).map((e,i)=>Math.sign(e.ms[0]-up[i].ms[0]));if(!(d.every(x=>x>0)||d.every(x=>x<0)))return null;
    const b=dg(lo),st=dg(Math.min(...up.map(e=>e.ms[0])));if(b==null||st==null)return null;
    return(DEGW[b]||b)+" in the bass, arpeggio from the "+(DEGW[st]||st)+(INV[st]?" ("+INV[st]+")":"")}
  /* the versions of one figure, pooled over the chords it plays on: [{label:"root in the bass, arpeggio from the 5th (2nd inversion)", n}] */
  function versionsOf(x){const m=new Map();for(const c of x&&x.chordsUnder||[]){if(!/arpeggio from/.test(c.vo))continue;m.set(c.vo,(m.get(c.vo)||0)+c.n)}
    return[...m].map(([label,n])=>({label,n})).sort((a,b)=>b.n-a.n)}
  const RW={s:"16th",e:"8th",q:"quarter","q.":"dotted quarter",h:"half","h.":"dotted half",w:"whole",fast:"fast",t:"32nd"};
  function rhythmWords(r){const v=(r||"").split(" ").filter(Boolean).map(x=>{const b=x.split("@")[0];return RW[b]||b}),out=[];
    for(const x of v){const l=out[out.length-1];if(l&&l.x===x)l.n++;else out.push({x,n:1})}return out.map(o=>o.n>1?o.x+" ×"+o.n:o.x).join(", ")||"no rhythm"}
  /* ---- word names (Claude's first draft, 2026-12-09; Carter may rename: list in the "Figure names" doc) ----
     shape words come from the rank order of the cycle's notes (0 = lowest), the noun from the family, the rhythm from the cell */
  const NAMES={rising:"Rising",falling:"Falling",alberti:"Alberti",rocking:"Rocking",upBack:"Up and back",downBack:"Down and back",arch:"Arch",dip:"Dip",zigzag:"Zigzag",
    octaveBack:"Octave leap and back",bassChord:"Bass then chord",chordBass:"Chord then bass",block:"Block chord",blockRep:"Repeated block chord",phrase:"Repeated phrase",
    scaleUp:"Scale run up",scaleDown:"Scale run down",trill:"Trill",tremolo:"Tremolo",octaves:"Octaves",repeated:"Repeated note",
    nouns:{"Broken chord":"broken chord",Arpeggio:"arpeggio",Line:"melody line"},
    each:{s:"16ths",e:"8ths",q:"quarters",h:"halves",t:"32nds",fast:"fast notes"},PHRASE_MIN:10};
  function shapeWords(x){const fm=familyOf(x),f=(x.form||"").split(" "),toks=(x.form||"").replace(/^\S+\s*/,"").match(/\[[^\]]*\]|\S+/g)||[],n=toks.length,N=NAMES;
    if(n>=N.PHRASE_MIN)return N.phrase;
    if(fm.family==="Trill")return N.trill;if(fm.family==="Tremolo")return N.tremolo;if(fm.family==="Octaves")return N.octaves;if(fm.family==="Repeated note")return N.repeated;
    if(fm.family==="Scale run")return/down/.test(fm.specific||f[0])?N.scaleDown:N.scaleUp;
    if(fm.family==="Block chord"){const g=(x.cell&&x.cell.chrom||"").match(/\[[^\]]*\]/g)||[];return g.length>1&&new Set(g).size===1?N.blockRep:N.block}
    const ch=toks.map(t=>/\[/.test(t)),r=toks.map(t=>+t.replace(/[\[\]]/g,""));
    if(ch.every(Boolean))return new Set(toks).size===1?N.blockRep:N.block;
    if(n===2&&ch[0]!==ch[1]){const lo=ch[0]?r[1]<r[0]:r[0]<r[1];if(lo)return ch[0]?N.chordBass:N.bassChord}
    const noun=N.nouns[fm.family]||"figure",c=(x.cell&&x.cell.chrom||"").split(" ").map(Number);let w;
    if(n===3&&r[0]===r[2]&&Math.abs(c[1]-c[0])===12)w=N.octaveBack;
    else if(n===4&&r[0]===0&&r[1]===2&&r[2]===1&&r[3]===2)return N.alberti;
    else if(n>=4&&new Set(r).size===2&&r.every((v,i)=>i<2||v===r[i-2]))w=N.rocking;
    else if(r.every((v,i)=>!i||v>r[i-1]))w=N.rising;else if(r.every((v,i)=>!i||v<r[i-1]))w=N.falling;
    else{const d=r.slice(1).map((v,i)=>Math.sign(v-r[i])).filter(Boolean),turns=d.slice(1).filter((v,i)=>v!==d[i]).length;
      w=turns===1?(d[0]>0?(r[r.length-1]===r[0]||n===4?N.upBack:N.arch):(r[r.length-1]===r[0]||n===4?N.downBack:N.dip)):N.zigzag}
    return w+" "+noun}
  function rhythmShort(r){const v=(r||"").split(" ").filter(Boolean).map(x=>x.split("@")[0]);if(!v.length)return"";const u=[...new Set(v)];
    if(u.length===1&&NAMES.each[u[0]])return"in "+NAMES.each[u[0]];return v.length<=4?"("+rhythmWords(r)+")":", mixed rhythm"}
  /* the figure's name in words: shape + rhythm ("Alberti in 8ths", "Rising broken chord (half, quarter ×2)"); a known name wins */
  function nameWords(x){if(x.known&&x.known.name)return x.known.name;const sw=shapeWords(x);if(sw===NAMES.phrase){const b=(x.cell&&x.cell.rhythm||"").split(" ").filter(Boolean).length;return sw+" ("+b+" notes)"}const r=rhythmShort(x.cell&&x.cell.rhythm);return sw+(r?(r[0]===","?r:" "+r):"")}
  function deliveryOf(x){const fm=familyOf(x),c=x.cell||{};
    if(fm.family==="Scale run"){const ch=(c.chrom||"").split(" ").map(Number),st=ch.slice(1).map((v,i)=>Math.abs(v-ch[i]));return shapeWords(x)+(st.length?" · steps "+st.join(" "):"")}
    return shapeWords(x)+(c.slots?" · "+c.slots:"")}
  /* every place a figure sits in the tree: lists of [level names], leaf = the figure */
  function treePaths(x,view){const fm=familyOf(x),c=x.cell||{},rh=rhythmWords(c.rhythm),del=deliveryOf(x),ov=x.over||[],out=[];
    if(fm.family==="Scale run")out.push(view==="delivery"?["Scale runs",del,rh]:["Scale runs",del,rh]);
    else if(fm.family==="Line")out.push(["Lines",(x.form||"").split(" ")[0]||"line",rh]);
    else if(["Trill","Tremolo","Repeated note","Octaves"].includes(fm.family))out.push(["Other",fm.label,rh]);
    else if(view==="delivery"){const under=ov.length>1?"over "+ov.map(o=>o.rn).join(" → "):ov.length?ov[0].type+", "+ov[0].vo:"no chord read";out.push(["By delivery",del,rh,under])}
    else{const cu=x.chordsUnder&&x.chordsUnder.length?x.chordsUnder:ov;if(ov.length>1)out.push(["Chord progressions",ov.map(o=>o.rn).join(" → "),del,rh]);
      for(const c of x.changesUnder||[])out.push(["Chord progressions",c.label,del,rh]);
      for(const o of cu)out.push(["Chords",o.type,o.vo,del,rh]);if(!cu.length)out.push(["Chords","no chord read",del,rh])}
    return out}
  /* the tree: {name, n (figures under it), kids:[...], figs:[ids]} */
  function tree(figs,view){const root={name:"",kids:[],figs:[],n:0},get=(node,name)=>{let k=node.kids.find(y=>y.name===name);if(!k){k={name,kids:[],figs:[],n:0};node.kids.push(k)}return k};
    for(const x of figs)for(const p of treePaths(x,view)){let node=root;const seen=new Set([root]);root.n+=0;for(const name of p){node=get(node,name);if(!seen.has(node)){node.n++;seen.add(node)}}node.figs.push(x.id)}
    const sort=n=>{n.kids.sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));n.kids.forEach(sort)};sort(root);
    /* the top level in Carter's order: progressions, then chords, then scale runs, lines, the rest */
    const TOP=["Chord progressions","Chords","By delivery","Scale runs","Lines","Other"];root.kids.sort((a,b)=>TOP.indexOf(a.name)-TOP.indexOf(b.name));return root}
  /* how the notes are struck: block (all together), broken (the order of its notes from low to high), mixed */
  function formOf(ev){if(ev.every(e=>e.size>1))return"block "+[...new Set(ev.map(e=>e.size))].join("/");
    const ms=[...new Set(ev.map(e=>e.main))].sort((a,b)=>a-b),shape=ev.map(e=>(e.size>1?"[":"")+ms.indexOf(e.main)+(e.size>1?"]":"")).join(" ");
    const d=ev.slice(1).map((e,i)=>e.main-ev[i].main);
    if(ev.length>=3&&d.every(x=>x>0))return"up "+shape;if(ev.length>=3&&d.every(x=>x<0))return"down "+shape;return"broken "+shape}
  /* a word for the figure, kept for the lists (the page shows the notation instead) */
  function nameOf(ev,seg){const ints=seg.slice(1).map((e,i)=>e.main-seg[i].main),abs=ints.map(Math.abs),fast=seg.slice(0,-1).every(e=>e.fast);
    const alt=ints.every((d,i)=>!i||Math.sign(d)===-Math.sign(ints[i-1]));
    if(fast&&alt&&abs.every(d=>d>=1&&d<=2))return"trill";
    if(fast&&alt&&abs.every(d=>d>=3))return abs.every(d=>d===12)?"octave tremolo":"tremolo";
    if(seg.every(e=>e.size>=3))return abs.every(d=>d===0)?"repeated chord stabs":"block chords";
    if(seg.every(e=>e.size===2&&e.ms[1]-e.ms[0]===12))return"octaves";
    if(abs.every(d=>d===0))return seg[0].size===2?"repeated double notes":"repeated note";
    const sl=ev.map(e=>{const s=slotOf(e.main,e.chord||ev[0].chord);return s?s.slot:null});if(sl.every(x=>x!=null)){const b=Math.min(...sl),c=sl.map(x=>x-b).join(" ");if(c==="0 2 1 2"||c==="2 0 1 0"&&false)return"Alberti bass"}
    if(abs.every(d=>d>=1&&d<=2)&&(ints.every(d=>d>0)||ints.every(d=>d<0)))return"scale run "+(ints[0]>0?"up":"down");
    if(seg.every(e=>e.size===1)&&abs.every(d=>d>=3&&d<=12)){if(ints.every(d=>d>0))return"arpeggio up";if(ints.every(d=>d<0))return"arpeggio down";return"broken chord"}
    return null}
  /* the family umbrella (Carter, 2026-12-08): a general family matched by shape type, a specific figure by its exact
     slot order or a known figure's name, shown "Broken chord › Alberti (0 2 1 2)" (Conklin's general-to-specific ladder).
     Works on stored figures too (name, form, cell.slots, known). */
  /* chord slots with no note off the chord (no "+2", "−1"): only then is it a chord figure rather than a melodic line */
  const plain=sl=>!!sl&&!/[+−]/.test(sl);
  function familyOf(x){const n=x.name||"",f=x.form||"",sl=x.cell&&x.cell.slots;let fam,spec="";
    if(n==="trill")fam="Trill";
    else if(/tremolo/.test(n)){fam="Tremolo";if(/octave/.test(n))spec="octave"}
    else if(n==="repeated chord stabs"){fam="Block chord";spec="stabs"}
    else if(n==="block chords"||/^block/.test(f))fam="Block chord";
    else if(n==="octaves")fam="Octaves";
    else if(/^repeated/.test(n)){fam="Repeated note";if(/double/.test(n))spec="double notes"}
    else if(n==="Alberti bass"){fam="Broken chord";spec="Alberti (0 2 1 2)"}
    else if(/^scale run/.test(n)){fam="Scale run";spec=n.replace("scale run ","")}
    else if(/^arpeggio/.test(n)){fam="Arpeggio";spec=n.replace("arpeggio ","")}
    else if(n==="broken chord")fam="Broken chord";
    else if(/^(up|down)/.test(f)){const ch=(x.cell&&x.cell.chrom||"").split(" ").map(Number),st=ch.length>1&&!/\[/.test(x.cell.chrom)&&ch.slice(1).every((v,i)=>Math.abs(v-ch[i])>=1&&Math.abs(v-ch[i])<=2);
      fam=st?"Scale run":plain(sl)?"Arpeggio":"Line";spec=f.split(" ")[0]}
    else fam=plain(sl)?"Broken chord":"Line";
    const k=x.known&&x.known.name;if(k)spec=k;
    return{family:fam,specific:spec,label:fam+(spec?" › "+spec:"")}}
  /* parts inside one cycle: another figure of this piece (same hand, shorter) whose whole cell sits there, or a known figure */
  function partsOf(f,figs,E,KF){const out=[],p=f.cell.length,a=f.start;
    for(const g of figs){if(g===f||g.h!==f.h||g.cell.length>=p)continue;const q=g.cell.length,T=g.T;
      for(let i=a;i+q<=a+p;i++){let ok=true;for(let k=0;k<q&&ok;k++)if(T[i+k]!==g.cell[k])ok=false;if(ok){out.push({from:E[i].t,to:E[i+q-1].t+Math.max(E[i+q-1].dur,1),fig:g.id,label:"figure "+(g.id+1)});break}}}
    if(KF&&KF.matchCell&&p>=3)for(let L=p-1;L>=2;L--)for(let i=a;i+L<=a+p;i++){const ev=E.slice(i,i+L);if(ev.reduce((s,e)=>s+e.size,0)<SET.MIN_NOTES)continue;const k=KF.matchCell(cellOf(ev),f.h);
      if(k&&!out.some(o=>o.from<ev[ev.length-1].t&&ev[0].t<o.to))out.push({from:ev[0].t,to:ev[ev.length-1].t+Math.max(ev[ev.length-1].dur,1),known:k.id,label:k.name})}
    return out.sort((x,y)=>x.from-y.from)}
  /* one run of a figure, in the shape the older lists read (from, to, cell, repeats, view) */
  function stretchOf(f,r,E){return{from:E[r.s].t,to:E[r.e].t+Math.max(E[r.e].dur,1),fig:f.id,name:f.name||undefined,family:familyOf({name:f.name,form:f.form,cell:f.cellCode,known:f.known}).label,cell:{chrom:f.cellCode.chrom,start:f.cellCode.start,slots:f.cellCode.slots,rhythm:f.cellCode.rhythm,rootOff:f.cellCode.rootOff},
    repeats:Math.round((r.e-r.s+1)/f.cell.length*10)/10,span:f.span,view:f.pr,rhythmView:f.rr,form:f.form,odd:r.odd.map(i=>E[i].t),known:f.known?f.known.id:undefined,tex:{layer:"",motion:[]}}}
  const slimFig=f=>({rhythms:f.rhythms||undefined,id:f.id,hand:f.h,read:f.pr+"|"+f.rr,cell:f.cellCode,form:f.form,name:f.name||undefined,family:familyOf({name:f.name,form:f.form,cell:f.cellCode,known:f.known}).label,repeats:f.repeats,cycles:f.cycles,span:f.span,from:f.from,to:f.to,cyc:f.cyc,
    runs:f.runs.map(r=>[r.s,r.e]),odd:f.odd,parts:f.parts,layers:f.layers,over:f.over,chordsUnder:f.chordsUnder,changesUnder:f.changesUnder,known:f.known?{id:f.known.id,name:f.known.name}:null,chance:f.chance});
  /* ---------------- words ---------------- */
  const figText=x=>familyOf(x).label+" · "+x.form+" · "+(x.cell.rhythm||"").replace(/\/\d+/g,"")+" · ×"+x.repeats;
  const stretchText=x=>(x.name?x.name+": ":"")+(x.form?x.form+" · ":"")+"cell "+x.cell.chrom+(x.cell.slots?" (slots "+x.cell.slots+(x.cell.start?", from the "+x.cell.start:"")+")":"")+" · "+x.cell.rhythm.replace(/\/\d+/g,"")+" · ×"+x.repeats+(x.span!=null?" · span "+x.span+" st":"")+(x.view?" · by "+(P_NAME[x.view]||x.view)+(x.rhythmView?" + "+R_NAME[x.rhythmView]:""):"")+(x.odd&&x.odd.length?" · "+x.odd.length+" odd note"+(x.odd.length>1?"s":"")+" (?)":"");
  const layerText=l=>[l.prog?"over "+l.prog:"",l.len,l.voicing?"voicing "+l.voicing:"",l.form,l.rhythm?"rhythm "+l.rhythm:"",l.key,l.hand==="R"?"right hand":l.hand==="L"?"left hand":l.hand==="B"?"both hands":""].filter(Boolean).join(" · ");
  const text=f=>{if(!f)return"";const F=f.figures||[];return["R","L","B"].map(h=>{const s=F.filter(x=>x.hand===h);return s.length?(h==="R"?"RH":h==="L"?"LH":"Both hands")+": "+s.slice(0,3).map(x=>x.form+" ×"+x.repeats).join(" → ")+(s.length>3?" …":""):""}).filter(Boolean).join(" · ")};
  /* what is kept with the piece */
  /* FV: how figures are worded; a piece kept with older words is read again when opened (1 = inversion versions, 2 = rolled chords + chords under the sustain pedal, 2026-12-09) */
  const FV=5;/* 5: chords in any rhythm (2026-12-18) */ /* 3: new roll rule (2026-12-15); 4: both-hands search (2026-12-16) */
  const store=f=>f?{v:2,fv:FV,figs:f.figures,links:f.links,bg:f.background,R:(f.hands.R.stretches||[]),L:(f.hands.L.stretches||[]),B:(f.hands.B&&f.hands.B.stretches||[])}:null;
  return{FV,analyse,familyOf,nameWords,shapeWords,NAMES,tree,treePaths,deliveryOf,rhythmWords,voicingWords,arpWords,versionsOf,typeWords,tokensOf,text,figText,stretchText,layerText,store,SET,slotOf,repeats,periodOf,runsOf,tail,chanceOf,LAYERS,P_NAME,R_NAME};
})();
if(typeof window!=="undefined")window.figures=figures;
