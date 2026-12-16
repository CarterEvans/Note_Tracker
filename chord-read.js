/* ---- Choosing and naming chords with points (Carter's spec "Free play: what gets measured and recorded", decided 2026-12-07/08) ----
   Runs once a piece is over (with hindsight), on every key press and release. The instant chord guess on Home is untouched.
     1. the playing is cut into slices: a new slice at every key press or release (keys within SETTINGS.sameTime ms are one moment)
     2. each slice lists every chord its notes could be (names from the tonal.js chord dictionary, tonal-chord.js), with the
        whole pass of a left-hand broken chord / arpeggio pooled in
     3. every possible chord in every slice is scored with POINTS, and the best path through the slices is picked; changing
        chord costs points, so the chord changes only when the new one earns more than the change costs
     4. each chosen chord keeps its points breakdown ("why")
   Then, per chord: name (lead-sheet symbol), every reading of the same notes, role label (I, ii, V, passing, tritone sub,
   borrowed, movement within a chord), chord code ("5: 0 4 7 10"), interval table + fingerprint, voicings on the chord-tone
   ladder (core + extras; the left hand on its own ladder) and how each voicing moves to the next. For the piece: the lead
   sheet (every chord as played) and the progression (main chords only, passing chords as colour), with repeated passages
   read the same way.
   Not here yet (still being worked out): phrases, sections and form; the "Still to codify" items in the spec. */
const chordRead=(()=>{
  /* every number is a starting value (values doc, "Planned: chord points"); tweak them here */
  const POINTS={
    inChord:2,          /* each sounding note that is in the chord */
    passNote:-1,        /* a note not in the chord, stepping in and out (passing or neighbour) */
    otherNote:-4,       /* a note not in the chord, jumped to, or held 1 beat or more */
    missing3:-4, missingRoot:-5, missing5:-1,
    bassRoot:4, bass35:1, bassOther:-2,
    pedalChanges:2,     /* a bass held under this many chord changes is a pedal: no bass points, chords named from the notes above */
    rootInKey:2,
    down5th:3, byStep:1,/* root moves down a 5th from the last chord / by step */
    knownProg:3,        /* completes a known progression (ii V I …) */
    resolves:3,         /* dim7 or augmented resolves the way its name says */
    change:-3, changeStrong:-1, /* changing chord (on a strong beat) */
    changeAgain:-5,     /* changing again within half a beat */
    passingMax:.5       /* a passing chord lasts this much of a measure or less */
  };
  const SETTINGS={sameTime:60,beam:40,cands:30,keyClose:.05,boundary:"tally"};
  /* chord boundaries by tally (Carter, 2026-12-08): at every key press, every chord the sounding notes could be is scored
     with POINTS; the highest is the chord. A note counts while its key or the sustain pedal holds it, fading as it rings out;
     the chord changes only when a new chord leads the current one by `margin` points and keeps that lead for `hold` beats.
     The bass is the lowest sounding note (no hand rule). Each note's points are weighted by its length in beats. */
  const TALLY={
    margin:3,           /* points a new chord must lead by to take over */
    hold:.5,            /* beats the lead must last */
    halfLife:1.5,       /* fade:"flat" only: seconds for a ringing note's weight to halve (the old single fade) */
    fade:"flat",        /* "key" = two-stage fade measured from the piano recordings (Carter, 2026-12-15; Mozart same-root 59.7% vs 60.3% flat, so OFF until Carter says); "flat" = halfLife for every key */
    firstDrop:.91,      /* key fade, stage 1: seconds for A0's weight to fall to half right after the press… */
    firstHalve:19,      /* …and that time halves every this many semitones higher (C4 0.23 s, C6 0.1 s, C8 0.04 s) */
    tail:1.3,           /* key fade, stage 2: after the first drop, weight halves every this many seconds, every key */
    freezeAtRelease:true, /* key fade: after release (no pedal) the note keeps the weight it had when let go, fading only by afterRelease */
    afterRelease:1,     /* beats a released note (no pedal) still counts, fading to nothing; 0 = gone at release */
    lenFull:1,          /* a note this many beats long or longer counts fully (its sounding length: key or pedal); shorter notes count in proportion */
    bassAfter:2,        /* beats a released low note can still be the bass (an Alberti bass note between its returns) */
    lenMin:.25,         /* …but never less than this */
    present:.15,         /* weight a note needs to count as sounding (for missing tones, the bass, the chord candidates) */
    floor:.05,          /* weights below this are dropped */
    fullTriad:-4,       /* a chord missing its root, 3rd or 5th when the sounding notes make another chord complete (Carter's full-triad guard) */
    skipRun:true,       /* inner notes of a scale run don't count toward chord points */
    extNeedsCore:true,  /* a 7th/6th/9th chord needs its root or 3rd sounding, not only remembered */
    skipPassing:false,  /* stepping-in-and-out notes shorter than a beat don't count either */
    passWeight:1,       /* OFF (1) for now: at .5 or .25 it did not change the Mozart score (tools/score-mozart.js, 61% same root). Mozart study (2026-12-09): a note stepping in and out, off the strong beat, under half a beat, or a leap-in step-out
                           note under a beat (appoggiatura shape), is a non-chord note only about half the time: it counts this much (1 = full) */
    extraColour:0,      /* A: each note outside the chord beyond the first costs this (Mozart rules, 2026-12-09; 0 = off) */
    freshVote:0,        /* B: a chord tone struck in the last half beat gets this extra, per note (0 = off) */
    tritone:0,          /* C: a dominant 7th or diminished chord holding a sounding tritone gets this (0 = off) */
    forgetAt:3,         /* D: this many notes struck together make earlier released notes stop counting (was 3; 2 = sooner) */
    reach:16,           /* semitones one hand can span: a lowest note further than this below the top note is a separate bass (slash name) */
    /* chord namer fixes (Carter "go for it", 2026-12-09); each can be switched off */
    bassStrike:true,    /* 1: a low note (below bassMax) struck on a pitch outside the chord, lowest of all sounding, starts a new chord at once (unless a chord held above keeps the old one) */
    bassRootBonus:3,    /* 1: …and among the chords holding that low note, one with it as its root gets these extra points (F struck under C-chord notes still in mind = F, not Csus4) */
    bassMax:60,         /* 2: notes from this key up (60 = middle C) can't be a slash bass on their own, unless played by the left hand or in a left-hand broken chord */
    bassHold:0,         /* 2: beats after its release that the last low note below bassMax stays the bass over higher notes (OFF: at 4 a bass let go under a held chord kept the slash, Cmaj7/D) */
    newPcs:2,           /* 3: a change needs this many new pitch names (not in the old chord) struck within a beat, or a new bass; one new note is colour (0 = off) */
    chordStrike:true,   /* 4: 3+ different keys struck together, not all in the current chord, switch to the chord they make at once (no margin or hold) */
    trill:true,         /* 5: a trill (two keys 1-2 semitones apart, alternating): only the main key (longer total time) counts */
    trillSwitches:4,    /* 5: …switching back and forth at least this many times (4 = 5 notes) */
    trillGap:.5,        /* 5: …each key under this many beats after the last */
    keyChordCap:2,      /* 6: seconds: a chord counts toward the key by its length, up to this (one long last chord doesn't decide the key) */
    keyHome:.5,         /* 6: extra (× its length) when the first or last chord is the key's home chord */
    keyMargin:.15,      /* 6: another key must fit the chords this much better (share of the time, 0-1) to replace the key read from the notes */
    keyFromChords:true  /* 6: the key is read again from the chords found (and the low notes), then the chords are read again in that key */
  };
  let PCN=["C","D♭","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];const FLAT=PCN,SHARP=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"],ASC=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
  const MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10];
  const pretty=s=>String(s).replace(/([A-G])b/g,"$1♭").replace(/#/g,"♯").replace(/b(\d)/g,"♭$1").replace(/dim7/,"°7").replace(/dim$/,"°");
  const noteName=m=>PCN[m%12]+(Math.floor(m/12)-1);
  /* ---------------- the chord dictionary ---------------- */
  const SYMS=["","m","dim","aug","sus4","sus2","7","maj7","m7","m7b5","dim7","6","m6","add9","madd9","7sus4","mMaj7","maj9","9","m9"];
  const IV={"1P":0,"2M":2,"3m":3,"3M":4,"4P":5,"5d":6,"5P":7,"5A":8,"6M":9,"7d":9,"7m":10,"7M":11,"9M":14};
  const FALLBACK={"":["1P","3M","5P"],m:["1P","3m","5P"],dim:["1P","3m","5d"],aug:["1P","3M","5A"],sus4:["1P","4P","5P"],sus2:["1P","2M","5P"],"7":["1P","3M","5P","7m"],maj7:["1P","3M","5P","7M"],m7:["1P","3m","5P","7m"],m7b5:["1P","3m","5d","7m"],dim7:["1P","3m","5d","7d"],"6":["1P","3M","5P","6M"],m6:["1P","3m","5P","6M"],add9:["1P","3M","5P","9M"],madd9:["1P","3m","5P","9M"],"7sus4":["1P","4P","5P","7m"],mMaj7:["1P","3m","5P","7M"],maj9:["1P","3M","5P","7M","9M"],"9":["1P","3M","5P","7m","9M"],m9:["1P","3m","5P","7m","9M"]};
  const TC=()=>window.TonalChord||null;
  /* each type: its tones (semitones above the root, a 9th as 14) and each tone's job: root, third (the 3rd, or the sus tone),
     fifth (a plain 5th, may be left out) or need (anything else: the 7th, 6th, 9th, an altered 5th — must be played) */
  const TYPES=SYMS.map(sym=>{const c=TC()&&TC().get("C"+sym),ivs=(c&&!c.empty?c.intervals:FALLBACK[sym]);
    const tones=ivs.map(i=>({iv:IV[i],job:i==="1P"?"root":/^3|^4P|^2M/.test(i)?"third":i==="5P"?"fifth":"need",deg:i==="9M"?"9":i[0]}));
    return{sym,tones,minor:/^m(?!aj)|dim/.test(sym)}});
  const tonesOf=(root,ty)=>ty.tones.map(t=>(root+t.iv)%12);
  const symOf=(root,ty)=>PCN[root]+pretty(ty.sym);
  /* ---------------- helpers ---------------- */
  const IVN=["P1","m2","M2","m3","M3","P4","TT","P5","m6","M6","m7","M7","P8","m9","M9","m10","M10","P11","A11","P12","m13","M13","m14","M14","P15"];
  const ivName=s=>s<IVN.length?IVN[s]:IVN[s%12||12]+"+"+Math.floor((s-(s%12||12))/12)+"oct";
  const ic=s=>{const x=((s%12)+12)%12;return Math.min(x,12-x)};
  const DEG={0:"1",1:"♭2",2:"2",3:"♭3",4:"3",5:"4",6:"♯4",7:"5",8:"♭6",9:"6",10:"♭7",11:"7"};
  const RNU=["I","II","III","IV","V","VI","VII"],RNF={0:"I",1:"♭II",2:"II",3:"♭III",4:"III",5:"IV",6:"♯IV",7:"V",8:"♭VI",9:"VI",10:"♭VII",11:"VII"};
  const RSUF={"":"",m:"",dim:"°",aug:"+",sus4:"sus4",sus2:"sus2","7":"7",maj7:"maj7",m7:"7",m7b5:"ø7",dim7:"°7","6":"6",m6:"6",add9:"add9",madd9:"add9","7sus4":"7sus4",mMaj7:"(maj7)",maj9:"maj9","9":"9",m9:"9"};
  const roman=(root,ty,key)=>{const r=((root-key)%12+12)%12,b=RNF[r];return(ty.minor?b.toLowerCase():b)+RSUF[ty.sym]};
  const KNOWN_SET=new Set(),KNOWN=[[2,7,0],[5,7,0],[9,2,7],[9,5,7],[0,5,7],[4,9,2],[0,9,5],[2,7,9]];   /* ii V I, IV V I, vi ii V, vi IV V, I IV V, iii vi ii, I vi IV, ii V vi */
  for(const[a,b,c]of KNOWN)KNOWN_SET.add(a*144+b*12+c);
  /* ---------------- 1. slices ---------------- */
  function prep(input,beatAt){/* the input's own ped flag (sustain pedal down at the press) is kept as sus: here ped means a held bass pedal tone, marked later */
    const notes=input.filter(n=>n&&n.midi!=null).map((n,i)=>({...n,i,sus:!!n.ped,ped:false})).sort((a,b)=>a.t-b.t||a.midi-b.midi);
    /* a key never let go: until the next press in that hand, or a beat */
    for(const n of notes){if(n.dur==null){const nx=notes.find(o=>o.left===n.left&&o.t>n.t+SETTINGS.sameTime);n.dur=nx?nx.t-n.t:beatAt(n.t)}n.end=n.t+Math.max(1,n.dur)}
    /* groups of keys struck together in each hand */
    if(window.rolled)rolled.mark(notes);/* a rolled chord (roll.js) is one group too */
    const groups={0:[],1:[]};for(const n of notes){const g=groups[n.left?1:0],x=g[g.length-1];if(x&&(n.t-x.t<=SETTINGS.sameTime*3&&n.t-x.last<=SETTINGS.sameTime||window.rolled&&rolled.same(x,n))){x.ns.push(n);x.last=n.t}else g.push({t:n.t,last:n.t,ns:[n]})}
    for(const h of[0,1])groups[h].forEach((g,k)=>g.ns.forEach(n=>{n.g=g;n.gi=k}));
    /* a note outside the chord: stepping in and out (1-2 semitones from the notes before and after in its hand) or not */
    for(const h of[0,1]){const G=groups[h];G.forEach((g,k)=>{for(const n of g.ns){const near=x=>x?Math.min(...x.ns.map(o=>Math.abs(o.midi-n.midi))):null;const a=near(G[k-1]),b=near(G[k+1]),st=d=>d!=null&&d>=1&&d<=2;
      /* the first or last note of a hand's line is judged on its one side */
      n.step=(a!=null||b!=null)&&(a==null||st(a))&&(b==null||st(b));n.long=n.dur>=beatAt(n.t)*.95;n.appo=a!=null&&a>2&&st(b)&&n.dur<beatAt(n.t)}})}
    /* a scale run: 3+ single notes in a row in one hand, each a step (1-2 semitones) the same way, each under a beat;
       its inner notes (not the first or last) are left out of the chord tally (Carter, 2026-12-09) */
    for(const h of[0,1]){const G=groups[h];let k=0;while(k<G.length){let j=k,dir=0;
      while(j+1<G.length&&G[j].ns.length===1&&G[j+1].ns.length===1){const d=G[j+1].ns[0].midi-G[j].ns[0].midi,sg=Math.sign(d);
        if(Math.abs(d)<1||Math.abs(d)>2||(dir&&sg!==dir)||G[j].ns[0].dur>=beatAt(G[j].ns[0].t)*.95)break;dir=sg;j++}
      if(j-k>=2)for(let q=k+1;q<j;q++)G[q].ns[0].run=true;k=Math.max(j,k+1)}}
    /* a trill: two keys 1-2 semitones apart, alternating (trillSwitches times, trillGap beats apart) (other keys may sound between), each under a beat
       apart; the key with the shorter total time is the ornament and is left out like a run's inner notes (fix 5) */
    if(TALLY.trill)for(const h of[0,1]){const H=notes.filter(n=>(n.left?1:0)===h),ms=[...new Set(H.map(n=>n.midi))];
      for(const a of ms)for(const b of ms){if(b-a<1||b-a>2)continue;const seq=H.filter(n=>n.midi===a||n.midi===b);let k=0;
        while(k<seq.length){let j=k,sw=0;while(j+1<seq.length&&seq[j+1].t-seq[j].t<beatAt(seq[j].t)*TALLY.trillGap){if(seq[j+1].midi!==seq[j].midi)sw++;j++}
          if(sw>=TALLY.trillSwitches){const run=seq.slice(k,j+1),tot=m=>run.filter(n=>n.midi===m).reduce((x,n)=>x+n.dur,0),ta=tot(a),tb=tot(b),aux=Math.abs(ta-tb)<=.1*Math.max(ta,tb)?(run[0].midi===a?b:a):ta>tb?b:a;/* about even: the key it starts on is the main one */for(const n of run)if(n.midi===aux&&n.dur<beatAt(n.t))n.trill=true}
          k=j+1}}}
    /* a left-hand broken chord or arpeggio: 3+ single notes in a row, each a leap (a 3rd up to an octave); one pass = one
       direction. Every note of a pass sounds for the whole pass, and the pass's lowest note is its bass */
    const passes=[];{const S=groups[1].filter(g=>g.ns.length===1);let run=[];
      /* a figure that repeats its shape (Alberti C G E G, B G D G…: the order of its notes from low to high) is pooled one
         shape at a time; otherwise one pass = one direction */
      const shape=ch=>{const m=ch.map(g=>g.ns[0].midi),u=[...new Set(m)].sort((x,y)=>x-y);return m.map(x=>u.indexOf(x)).join(",")};
      const periodic=()=>{for(let p=3;p<=8;p++){if(run.length<p*2)break;const ch=[];for(let i=0;i+p<=run.length;i+=p)ch.push(run.slice(i,i+p));const s0=shape(ch[0]);if(new Set(ch[0].map(g=>g.ns[0].midi%12)).size<3)continue;
          if(ch.filter(c=>shape(c)===s0).length>=ch.length*.75){for(let i=0;i<run.length;i+=p){const c=run.slice(i,i+p);if(c.length>=2)passes.push(c)}return true}}return false};
      const flush=()=>{if(run.length>=3&&!periodic()){let cur=[run[0]],dir=0;for(let k=1;k<run.length;k++){const d=Math.sign(run[k].ns[0].midi-run[k-1].ns[0].midi);if(dir&&d!==dir){if(cur.length>=2)passes.push(cur);cur=[run[k-1]]}dir=d;cur.push(run[k])}if(cur.length>=2)passes.push(cur)}run=[]};
      for(let k=0;k<S.length;k++){const p=run[run.length-1];if(p){const d=Math.abs(S[k].ns[0].midi-p.ns[0].midi);if(!(d>=3&&d<=12&&S[k].t-p.t<beatAt(p.t)*4)){flush()}}run.push(S[k])}flush()}
    for(const ps of passes){const ns=ps.map(g=>g.ns[0]),a=ns[0].t,b=Math.max(...ns.map(n=>n.end)),lo=Math.min(...ns.map(n=>n.midi));for(const n of ns){n.pool={a,b,lo,ns}}}
    return{notes,groups,passes}}
  /* a moment = presses/releases chained less than sameTime apart (a rolled chord over 50 ms is still one moment), up to 3× sameTime */
  function slicesOf(notes){let ts=[];for(const n of notes){ts.push(n.t,n.end)}ts.sort((a,b)=>a-b);const B=[],E=[];
    for(const t of ts){const k=B.length-1;if(k>=0&&t-E[k]<=SETTINGS.sameTime&&t-B[k]<=SETTINGS.sameTime*3)E[k]=t;else{B.push(t);E.push(t)}}
    const out=[];for(let k=0;k+1<B.length;k++){const a=B[k],b=B[k+1],at=Math.max(a+SETTINGS.sameTime,E[k]+1);
      const ns=notes.filter(n=>n.pool?(n.pool.a<=at&&n.pool.b>at):(n.t<=at&&n.end>at));out.push({t:a,e:b,ns})}
    return out}
  /* ---------------- 2./3. scoring ---------------- */
  function local(sl,root,ty,ctx,parts){const tones=tonesOf(root,ty),ns=sl.ns.filter(n=>!n.ped),pcs=new Set(ns.map(n=>n.midi%12));let s=0;const add=(k,v)=>{if(!v)return;s+=v;if(parts)parts[k]=(parts[k]||0)+v};
    const lowN=ns.length?ns.reduce((a,n)=>n.midi<a.midi?n:a):null,lhBassN=!sl.pedal&&lowN&&lowN.left?lowN:null;
    for(const n of ns){if(tones.includes(n.midi%12))add("notes in the chord",POINTS.inChord);else if(n===lhBassN)continue;/* a non-chord bass is scored once, by the bass rule */else add(n.step&&!n.long&&!n.pool?"passing notes":"notes outside the chord",n.step&&!n.long&&!n.pool?POINTS.passNote:POINTS.otherNote)}
    if(!ns.length)return 0;
    /* missing tones only count where two or more notes sound (a lone melody note doesn't undo the chord in force) */
    if(pcs.size>=2)ty.tones.forEach((t,k)=>{if(pcs.has(tones[k]))return;if(t.job==="root")add("missing root",POINTS.missingRoot);else if(t.job==="third")add("missing 3rd",POINTS.missing3);else if(t.job==="fifth")add("missing 5th",POINTS.missing5)});
    /* bass points only when the left hand plays the bass: with the left hand silent the lowest note is only the inversion */
    if(!sl.pedal&&ns.some(n=>n.left)){const bass=Math.min(...ns.map(n=>n.pool?n.pool.lo:n.midi))%12,k=tones.indexOf(bass);
      if(k>=0&&ty.tones[k].job==="root")add("bass is the root",POINTS.bassRoot);else if(k>=0&&(ty.tones[k].job==="third"||ty.tones[k].job==="fifth"))add("bass is the 3rd or 5th",POINTS.bass35);else add("bass is another note",POINTS.bassOther)}
    if(ctx.key!=null&&ctx.inKey.includes(((root-ctx.key)%12+12)%12))add("root in the key",POINTS.rootInKey);
    /* ties: the bass's own reading, then the key, then the simpler chord */
    const bassPc=ns.length?Math.min(...ns.map(n=>n.midi))%12:null;s+=(root===bassPc?.003:0)-ty.tones.length*.0001;
    return s}
  /* the chords a slice could be. The tone that makes a type what it is beyond the triad (7th, 6th, 9th, altered 5th) must be
     struck or held, not just passed through (a passing D over C E G doesn't make Cadd9). A 9th in the left-hand bass is a
     slash chord over a non-chord bass (Cmaj7/D), not the chord's 9th */
  function candidates(sl){const ns=sl.ns.filter(n=>!n.ped),pcs=new Set(ns.map(n=>n.midi%12)),firm=new Set(ns.filter(n=>!(n.step&&!n.long)||n.pool).map(n=>n.midi%12)),out=[];if(!pcs.size)return out;
    const lhBass=ns.some(n=>n.left)?Math.min(...ns.map(n=>n.pool?n.pool.lo:n.midi))%12:null;
    for(let root=0;root<12;root++)TYPES.forEach((ty,ti)=>{const tones=tonesOf(root,ty);if(!ty.tones.every((t,k)=>t.job!=="need"||firm.has(tones[k])))return;
      if(lhBass!=null&&ty.tones.some((t,k)=>t.deg==="9"&&tones[k]===lhBass))return;
      const hit=tones.filter(p=>pcs.has(p)).length;if(hit>=2||(pcs.size===1&&hit===1&&pcs.has(root)&&ty.tones.length===3))out.push(root*100+ti)});
    return out}
  const KC=new Map(),keyOf=k=>{let x=KC.get(k);if(!x){x={root:Math.floor(k/100),ty:TYPES[k%100]};KC.set(k,x)}return x};
  function trans(from,prevKey,to,sl,ctx,runStart,parts){let s=0;const add=parts?(k,v)=>{if(!v)return;s+=v;parts[k]=(parts[k]||0)+v}:(k,v)=>{s+=v};
    const a=keyOf(from),b=keyOf(to),d=((b.root-a.root)%12+12)%12;
    if(sl.strong===undefined){sl.strong=ctx.strong(sl.t);sl.half=ctx.beatAt(sl.t)/2}
    add("changing chord",sl.strong?POINTS.changeStrong:POINTS.change);
    if(sl.t-runStart<sl.half)add("changing again within half a beat",POINTS.changeAgain);
    if(d===5)add("root down a 5th",POINTS.down5th);else if([1,2,10,11].includes(d))add("root moves by step",POINTS.byStep);
    if(a.ty.sym==="dim7"&&d===1||a.ty.sym==="aug"&&d===5)add("resolves as its name says",POINTS.resolves);
    if(prevKey!=null&&ctx.key!=null){const r=k=>((keyOf(k).root-ctx.key)%12+12)%12,code=r(prevKey)*144+r(from)*12+r(to);if(KNOWN_SET.has(code))add("completes a known progression",POINTS.knownProg)}
    return s}
  /* the best path: states are (chord, the chord before it), so "completes ii V I" can be scored; a beam keeps it quick */
  function path(S,ctx){let beam=[];const hist=[];
    S.forEach((sl,i)=>{const lone=new Set(sl.ns.filter(n=>!n.ped).map(n=>n.midi%12)).size<2,cs=new Set(lone&&beam.length?[]:candidates(sl));
      /* a chord stays in force over single notes (a melody after its keys are let go); a newly struck chord must fit it */
      const struck=sl.ns.some(n=>!n.ped&&n.t>=sl.t-SETTINGS.sameTime&&new Set(n.g.ns.filter(o=>!o.ped).map(o=>o.midi%12)).size>=2);
      for(const st of beam)if(!struck||cs.has(st.k))cs.add(st.k);
      if(struck&&beam.length&&!cs.size)for(const st of beam)cs.add(st.k);
      if(!cs.size&&!beam.length){hist.push([]);return}
      /* a lone note under a chord in force (a melody after the chord's keys are let go) doesn't change it */
      const loc=new Map();for(const k of cs){const{root,ty}=keyOf(k);loc.set(k,lone&&beam.length?0:local(sl,root,ty,ctx))}
      /* only the best few new chords are followed (plus every chord already on a path) */
      if(loc.size>SETTINGS.cands){const keep=new Set(beam.map(st=>st.k));[...loc.entries()].sort((a,b)=>b[1]-a[1]).slice(0,SETTINGS.cands).forEach(([k])=>keep.add(k));for(const k of[...cs])if(!keep.has(k))cs.delete(k)}
      const next=new Map(),put=(k,p,sc,b,run)=>{const id=k*2048+(p==null?2047:p),o=next.get(id);if(!o)next.set(id,{k,p,s:sc,b,run});else if(sc>o.s){o.s=sc;o.b=b;o.run=run}};
      const ks=[...cs],ls=ks.map(k=>loc.get(k));
      if(!beam.length)ks.forEach((k,j)=>put(k,null,ls[j],null,sl.t));
      else for(const st of beam)for(let j=0;j<ks.length;j++){const k=ks[j];if(k===st.k)put(k,st.p,st.s+ls[j],st,st.run);else put(k,st.k,st.s+ls[j]+trans(st.k,st.p,k,sl,ctx,st.run),st,sl.t)}
      beam=[...next.values()].sort((x,y)=>y.s-x.s).slice(0,SETTINGS.beam);hist.push(beam)});
    let best=null;for(let i=hist.length-1;i>=0&&!best;i--)if(hist[i].length)best=hist[i][0];
    const out=new Array(S.length).fill(null);let st=best,i=hist.findIndex(h=>h.includes(best));
    while(st&&i>=0){out[i]=st;st=st.b;i--}
    return out}
  /* ---------------- 3b. chord boundaries by tally ---------------- */
  /* how much a note still rings dt ms after its press (1 = just struck) */
  function fadeOf(n,dt){const s=Math.max(0,dt)/1000;if(TALLY.fade!=="key")return Math.pow(.5,s/TALLY.halfLife);
    const f=TALLY.firstDrop*Math.pow(.5,(n.midi-21)/TALLY.firstHalve);return s<=f?Math.pow(.5,s/f):.5*Math.pow(.5,(s-f)/TALLY.tail)}
  function fadeLook(){return 1000*(TALLY.fade==="key"?TALLY.firstDrop+TALLY.tail*Math.log2(.5/TALLY.floor):TALLY.halfLife*Math.log2(1/TALLY.floor))}
  function tallyAt(notes,t,ctx){const out=[];out.bass=[];const look=fadeLook()+ctx.beatAt(t)*TALLY.afterRelease;
    for(const n of notes){if(n.t>t)break;if(n.ped||n.t<t-look-60000&&n.ringTo<t)continue;if(n.run&&TALLY.skipRun||n.trill||TALLY.skipPassing&&n.step&&!n.long&&!n.pool)continue;const beat=ctx.beatAt(n.t);let w;
      /* after release the memory runs from the next key press (a rest keeps the chord in mind) */
      /* a chord (3+ keys struck together) is forgotten once another chord is struck; single notes and pairs stay in mind */
      if(t>=n.ringTo&&n.nextBig!=null&&n.nextBig<=t)continue;
      {const fd=fadeOf(n,t-n.t);if(t-n.ringTo<TALLY.bassAfter*beat&&fd>=TALLY.floor)out.bass.push({n,p:fd*Math.min(1,Math.max(TALLY.lenMin,(n.ringTo-n.t)/beat/TALLY.lenFull))})}
      if(t<n.ringTo)w=1;else{const mem=TALLY.afterRelease*beat,from=Math.max(n.ringTo,n.nextPress??Infinity);if(mem<=0||t>=from+mem)continue;w=t<=from?1:1-(t-from)/mem}
      /* key fade: a released, damped note stops ringing, so its fade stops at the release and the memory rule above takes over */
      w*=fadeOf(n,(TALLY.fade==="key"&&TALLY.freezeAtRelease&&t>n.ringTo?n.ringTo:t)-n.t);
      if(TALLY.passWeight!==1&&(n.step&&n.dur<beat/2&&!(ctx.strong&&ctx.strong(n.t))||n.appo))w*=TALLY.passWeight;
      /* w = how much it is still sounding (decides missing tones, the bass, the candidates); p = w × its length, for its points */
      if(w>=TALLY.floor)out.push({n,w,mem:t>=n.ringTo,p:w*Math.min(1,Math.max(TALLY.lenMin,(n.ringTo-n.t)/beat/TALLY.lenFull))})}
    /* the last low note struck (fix 2): it stays the bass for bassHold beats after release, over higher notes */
    if(TALLY.bassMax&&TALLY.bassHold){let lo=null;for(const n of notes){if(n.t>t)break;if(!n.ped&&n.midi<TALLY.bassMax&&!n.trill)lo=n}
      if(lo&&t-lo.ringTo<TALLY.bassHold*ctx.beatAt(lo.t))out.low={n:lo,p:Math.min(1,Math.max(TALLY.lenMin,(lo.ringTo-lo.t)/ctx.beatAt(lo.t)/TALLY.lenFull))}}
    return out}
  const TRIADS=[[0,4,7],[0,3,7],[0,3,6],[0,4,8]],fullTriad=here=>{for(let r=0;r<12;r++)if(here[r])for(const T of TRIADS)if(T.every(d=>here[(r+d)%12]))return true;return false};
  function tallyScore(k,items,ctx,parts){const{root,ty}=keyOf(k),tones=tonesOf(root,ty);let s=0;const add=(name,v)=>{if(!v)return;s+=v;if(parts)parts[name]=(parts[name]||0)+v};
    const pw=new Array(12).fill(0);for(const{n,w}of items)pw[n.midi%12]+=w;
    /* a 7th/6th/9th chord needs its root or 3rd actually sounding, not only remembered, when its 7th/6th/9th is what's sounding (else C + the next bar's B D = Cmaj9) */
    if(TALLY.extNeedsCore&&ty.tones.some(tt=>tt.job==="need")){const firm=new Set(items.filter(x=>!x.mem&&x.w>=TALLY.present).map(x=>x.n.midi%12));const ri=ty.tones.findIndex(tt=>tt.job==="root"),ti=ty.tones.findIndex(tt=>tt.job==="third");
      const extNow=ty.tones.some((tt,j)=>tt.job==="need"&&firm.has(tones[j]));if(extNow&&!(ri>=0&&firm.has(tones[ri]))&&!(ti>=0&&firm.has(tones[ti])))add("7th/9th chord with no root or 3rd sounding",-20)}
    /* a released note still in mind only helps the chords it belongs to: it never counts against one */
    const jobOf=pc=>{const j=tones.indexOf(pc);return j<0?null:ty.tones[j]},passShape=n=>n.step&&!n.long&&!n.pool;
    /* a note that only passes through (steps in and out, under a beat), or is only remembered from before, can't make a
       chord's sus tone, 7th, 6th or 9th: C D C over a C chord is not Csus2, nor is C G after a G chord's D (2026-12-09) */
    const weak=(n,mem)=>{if(!passShape(n)&&!mem)return false;const tt=jobOf(n.midi%12);return!!tt&&(tt.job==="need"||(tt.job==="third"&&tt.deg!=="3"))};
    for(const{n,p,mem}of items){if(tones.includes(n.midi%12)&&!weak(n,mem))add("notes in the chord",POINTS.inChord*p);else if(tones.includes(n.midi%12)){if(!mem)add("passing notes",POINTS.passNote*p)}else if(!mem)add(n.step&&!n.long&&!n.pool?"passing notes":"notes outside the chord",(n.step&&!n.long&&!n.pool?POINTS.passNote:POINTS.otherNote)*p)}
    const pf=new Array(12).fill(0);for(const{n,w,mem}of items)if(!weak(n,mem))pf[n.midi%12]+=w;const here=pw.map((x,pc)=>{const tt=jobOf(pc);return tt&&(tt.job==="need"||(tt.job==="third"&&tt.deg!=="3"))?pf[pc]>=TALLY.present:x>=TALLY.present});if(here.filter(Boolean).length>=2)ty.tones.forEach((tt,j)=>{if(here[tones[j]])return;if(tt.job==="root")add("missing root",POINTS.missingRoot);else if(tt.job==="third")add("missing 3rd",POINTS.missing3);else if(tt.job==="fifth")add("missing 5th",POINTS.missing5)});
    if(TALLY.extraColour){const out=new Set(items.filter(x=>!x.mem&&x.w>=TALLY.present&&!tones.includes(x.n.midi%12)&&!x.n.run).map(x=>x.n.midi%12));if(out.size>1)add("too many added notes",TALLY.extraColour*(out.size-1))}
    if(TALLY.freshVote&&ctx.now!=null){for(const{n,p,mem}of items)if(!mem&&tones.includes(n.midi%12)&&ctx.now-n.t<=ctx.beatAt(n.t)/2&&!(n.step&&!n.long&&!n.pool))add("new notes in the chord",TALLY.freshVote*p)}
    if(TALLY.tritone&&(ty.sym==="7"||ty.sym==="dim"||ty.sym==="dim7"||ty.sym==="m7b5")){const firmPc=new Set(items.filter(x=>!x.mem&&x.w>=TALLY.present).map(x=>x.n.midi%12));if(tones.some(a=>firmPc.has(a)&&firmPc.has((a+6)%12)&&tones.includes((a+6)%12)))add("tritone",TALLY.tritone)}
    if(here.filter(Boolean).length>=3&&ty.tones.some((tt,j)=>/root|third|fifth/.test(tt.job)&&!here[tones[j]])&&fullTriad(here))add("another chord is complete here",TALLY.fullTriad);
    /* the bass: the lowest sounding note (no hand rule) */
    /* (a released note still in mind can be the bass: C, rest, E+G keeps C under it) */
    /* (weighted like every note: by how much the bass still sounds and how long it is) */
    const firm=items.filter(x=>x.w>=TALLY.present);if(firm.length>=2){let lo=firm.concat(items.bass||[]).reduce((a,x)=>x.n.midi<a.n.midi?x:a);if(items.low&&lo.n.midi>=TALLY.bassMax&&!lo.n.left&&!lo.n.pool)lo=items.low;const b=lo.n.midi%12,j=tones.indexOf(b),bw=lo.p;
      if(j>=0&&ty.tones[j].job==="root")add("bass is the root",POINTS.bassRoot*bw);else if(j>=0&&(ty.tones[j].job==="third"||ty.tones[j].job==="fifth"))add("bass is the 3rd or 5th",POINTS.bass35*bw);else add("bass is another note",POINTS.bassOther*bw)}
    if(ctx.key!=null&&ctx.inKey.includes(((root-ctx.key)%12+12)%12))add("root in the key",POINTS.rootInKey);
    return s-ty.tones.length*.0001}
  /* the chords the tally could be: candidates() over the notes sounding firmly */
  /* released notes still in mind can fill a chord in, but can't be the tone that makes its type (7th, 6th, 9th…) */
  function tallyCands(items,cur){const use=items.filter(x=>x.w>=TALLY.present).map(x=>x.mem?{...x.n,step:true,long:false,pool:null}:x.n);const c=new Set(candidates({ns:use}));if(cur!=null)c.add(cur);return[...c]}
  function tallyPath(S,notes,ctx){const out=new Array(S.length).fill(null);let cur=null,prev=null,last=null,since=0;
    const pressAt=sl=>sl.ns.some(n=>!n.ped&&Math.abs(n.t-sl.t)<=SETTINGS.sameTime*3);
    /* only a new bass note under a chord still held: the chord stays, the bass makes it a slash chord (Cmaj7/D) */
    const bassUnder=(sl,t)=>{const nw=sl.ns.filter(n=>!n.ped&&Math.abs(n.t-sl.t)<=SETTINGS.sameTime*3),on=sl.ns.filter(n=>!n.ped&&n.t<sl.t-SETTINGS.sameTime*3&&n.end>t);
      return nw.length===1&&on.length>=3&&on.every(o=>o.midi>nw[0].midi)};
    const scoresAt=(t,ks)=>{const it=tallyAt(notes,t,ctx),m=new Map();ctx.now=t;for(const k of ks||tallyCands(it,cur))m.set(k,tallyScore(k,it,ctx));ctx.now=null;return m};
    S.forEach((sl,i)=>{if(pressAt(sl)){const t=sl.t+SETTINGS.sameTime*3,sc=scoresAt(t);let b=null,bs=-1e9;for(const[k,v]of sc)if(v>bs){bs=v;b=k}
        if(cur==null&&b!=null)cur=b;
        let force=false;const tonesK=k=>tonesOf(keyOf(k).root,keyOf(k).ty),coreK=k=>{const{root,ty}=keyOf(k);return tonesOf(root,ty).filter((p,j)=>ty.tones[j].job!=="need")};
        if(cur!=null){const curT=tonesK(cur),curC=coreK(cur),nw=sl.ns.filter(n=>!n.ped&&!n.trill&&Math.abs(n.t-sl.t)<=SETTINGS.sameTime*3);
          /* 1: a low note struck outside the chord, lowest of everything sounding, starts the chord it belongs to (the best one with it) */
          if(TALLY.bassStrike&&nw.length&&!bassUnder(sl,t)){const lo=nw.reduce((x,n)=>n.midi<x.midi?n:x);
            if(lo.midi<TALLY.bassMax&&!curT.includes(lo.midi%12)&&sl.ns.every(o=>o.midi>=lo.midi)){/* a broken-chord note already let go doesn't stay under a new bass (its pass only rings on in the tally) */let b2=null,s2=-1e9;const it2=tallyAt(notes,t,ctx).filter(x=>x.n.t>=sl.t-SETTINGS.sameTime*3);/* only the keys struck with it: what was held from the chord before doesn't pick the new one */it2.bass=[];it2.low=null;const few=new Set(it2.map(x=>x.n.midi%12)).size<3;/* a bass with one other key: only a plain major or minor chord (G + E is G, not G°7) */
            for(const k of new Set([...sc.keys(),...TYPES.map((_,ti)=>lo.midi%12*100+ti)])){if(few&&k%100>1)continue;const v=tallyScore(k,it2,ctx)-(k%100)*1e-6+(keyOf(k).root===lo.midi%12?TALLY.bassRootBonus:0);if(v>s2&&tonesK(k).includes(lo.midi%12)){s2=v;b2=k}}
              if(b2!=null&&b2!==cur){b=b2;bs=s2;force=true;for(const n of nw)if(n.midi%12===lo.midi%12&&n.midi<TALLY.bassMax)n.bassStart=true}}}
          /* 4: 3+ different keys struck together, not all in the chord, take over at once when the leading chord holds them all */
          if(!force&&TALLY.chordStrike&&b!=null&&b!==cur){const pcs=[...new Set(nw.map(n=>n.midi%12))];if(pcs.length>=3&&pcs.some(q=>!curC.includes(q))&&pcs.every(q=>tonesK(b).includes(q))&&bs>=sc.get(cur))force=true}}
        /* 3: one new pitch name is colour on the chord; a change needs newPcs new ones struck within a beat, or a new lowest note */
        const enough=()=>{if(!TALLY.newPcs||cur==null)return true;const curT=coreK(cur),bt=tonesK(b),beat=ctx.beatAt(sl.t),rec=notes.filter(n=>!n.ped&&!n.run&&!n.trill&&n.t<=t&&n.t>=sl.t-beat);
          if(new Set(rec.filter(n=>bt.includes(n.midi%12)&&!curT.includes(n.midi%12)).map(n=>n.midi%12)).size>=TALLY.newPcs)return true;
          const snd=sl.ns.filter(n=>!n.ped&&!n.trill);if(!snd.length)return false;const lo=snd.reduce((x,n)=>n.midi<x.midi?n:x);return rec.includes(lo)&&bt.includes(lo.midi%12)&&!curT.includes(lo.midi%12)};
        if(force){since=i;prev=cur;cur=b}
        else if(b!=null&&b!==cur&&bs-sc.get(cur)>=TALLY.margin&&!bassUnder(sl,t)&&enough()){
          /* the lead must last `hold` beats: checked at every press inside that time and at its end */
          const until=sl.t+ctx.beatAt(sl.t)*TALLY.hold,checks=S.filter((x,j)=>j>i&&x.t<until&&pressAt(x)).map(x=>x.t+SETTINGS.sameTime*3).concat([until]);
          if(checks.every(tc=>{const m=scoresAt(tc,[b,cur]);return m.get(b)-m.get(cur)>=TALLY.margin})){
            /* the boundary lands on the first note of the new chord: earlier presses whose new keys all belong to the new
               chord (and not all to the old one) move over to it */
            const core=k=>{const{root,ty}=keyOf(k);return tonesOf(root,ty).filter((p,j)=>/root|third|fifth/.test(ty.tones[j].job))},tb=tonesOf(keyOf(b).root,keyOf(b).ty),tc0=core(cur);let first=i;
            for(let j=i-1;j>=0&&j>=since&&out[j]&&out[j].k===cur;j--){const nw=S[j].ns.filter(n=>!n.ped&&Math.abs(n.t-S[j].t)<=SETTINGS.sameTime*3);
              if(!nw.length)continue;if(!nw.every(n=>tb.includes(n.midi%12))||nw.every(n=>tc0.includes(n.midi%12)))break;first=j}
            /* notes that fit both chords (or only pass through) don't decide: when the change would land off the beat, it moves
               back over such presses to the nearest strong beat (C G under a G chord, then E: C starts on beat 3, 2026-12-09) */
            if(!ctx.strong(S[first].t)){const tbAll=core(b);/* the new chord's root, 3rd and 5th only (F♯ B D under Bm doesn't move into Gmaj7) */for(let j=first-1;j>=0&&j>=since&&out[j]&&out[j].k===cur;j--){const nw=S[j].ns.filter(n=>!n.ped&&Math.abs(n.t-S[j].t)<=SETTINGS.sameTime*3&&!(n.step&&!n.long&&!n.pool)).flatMap(n=>n.pool?n.pool.ns:[n]);/* a broken chord's pass counts whole */
              if(nw.some(n=>!tbAll.includes(n.midi%12)))break;if(ctx.strong(S[j].t)){first=j;break}}}
            for(let q=first;q<i;q++)out[q]={k:b,p:cur,b:q?out[q-1]:null};if(first<i)last=out[i-1];since=first;
            if(first===i)since=i;prev=cur;cur=b}}}
      if(cur==null)return;const st={k:cur,p:prev,b:last};out[i]=st;last=st});
    return out}
  /* each chord's final name: the chord with the most points over its whole stretch (every press, weighted by time) */
  function tallyName(x,notes,ctx,before,after,after2,before2){const ts=[];for(let t=x.t+SETTINGS.sameTime*3;t<x.e;t+=ctx.beatAt(t)/4)ts.push(t);if(!ts.length)return x.k;
    /* notes only remembered from before the stretch belong to the chord before: not counted when naming this one */
    const q4=ctx.beatAt(x.t)/4,early=n=>n.t<x.t-SETTINGS.sameTime*3;
    /* (nor are keys struck before it and let go within a quarter beat of its start, even when a broken-chord pool rings them on) */
    const its=ts.map(t=>tallyAt(notes,t,ctx).filter(y=>!(early(y.n)&&(y.mem||y.n.t+y.n.dur<=x.t+q4)))),ks=new Set([x.k]);for(const it of its)for(const k of tallyCands(it,null))ks.add(k);
    /* a separate bass (the lowest note a 4th or more below the rest) decides first; context only counts without one
       (Carter, 2026-12-08: F A C D alone in ii V I = Dm7; with F in the bass below = F6) */
    const sep=its.some(it=>{const f=it.filter(y=>y.w>=TALLY.present).map(y=>y.n.midi).sort((a,b)=>a-b);return f.length>=2&&f[1]-f[0]>=5});
    let best=x.k,bs=-1e9;for(const k of ks){let s=0;its.forEach(it=>{s+=tallyScore(k,it,ctx)});s/=its.length;if(!sep){
      /* context, once per chord (Carter: key, then known theory with the chord before and after): root down a 5th into the
         next chord or from the last one */
      const r=keyOf(k).root;if(after!=null&&((r-keyOf(after).root)%12+12)%12===7)s+=POINTS.down5th;if(before!=null&&((keyOf(before).root-r)%12+12)%12===7)s+=POINTS.down5th;
      /* …and a known progression (ii V I…) it starts, sits in the middle of, or ends */
      if(ctx.key!=null){const q=y=>((keyOf(y).root-ctx.key)%12+12)%12,rk=((r-ctx.key)%12+12)%12,has=(a,b,c)=>KNOWN_SET.has(a*144+b*12+c);
        if((after!=null&&after2!=null&&has(rk,q(after),q(after2)))||(before!=null&&after!=null&&has(q(before),rk,q(after)))||(before2!=null&&before!=null&&has(q(before2),q(before),rk)))s+=POINTS.knownProg}}
      if(s>bs+1e-6){bs=s;best=k}}
    return best}
  /* ---------------- the whole piece ---------------- */
  /* input: [{t ms, midi, dur ms, v, left 1/0}], ped: [[ms, down 1/0]] (not used for harmony yet: read from the fingers),
     opt: {time: the time analysis (beats, meter, pickup), keyPc: tonic of the major key} */
  /* fix 6 (2026-12-09): read the chords, then the key again from those chords (each chord's notes and its bass, by how long it
     lasts) over all 24 keys; if that key differs, read the chords again in it */
  function analyse(input,ped,opt={}){const r=analyse1(input,ped,opt);if(!r||!TALLY.keyFromChords||opt.keyExact||r.chords.length<2)return r;
    /* each key scores the time its chords fit it (every chord tone in its scale; a minor key may raise its 7th), plus a bonus
       when the first or last chord is its home chord; the reading changes key only if another key fits clearly better */
    const fit=(tonic,mode)=>{const sc=new Set((mode==="minor"?[0,2,3,5,7,8,10,11]:MAJ).map(d=>(tonic+d)%12));let s=0,all=0;
      r.chords.forEach((c,i)=>{const ty=TYPES.find(t=>t.sym===c.type),d=Math.min(TALLY.keyChordCap,Math.max(.05,(c.e-c.t)/1000));if(!ty)return;all+=d;
        const ok=tonesOf(c.rootPc,ty).every(p=>sc.has(p))&&!(mode==="minor"&&tonesOf(c.rootPc,ty).includes((tonic+10)%12)&&tonesOf(c.rootPc,ty).includes((tonic+11)%12));if(ok)s+=d;
        if((i===0||i===r.chords.length-1)&&c.rootPc===tonic&&ty.minor===(mode==="minor"))s+=TALLY.keyHome*d});return all?s/all:0};
    const now=fit(r.key,r.mode);let best=null;for(let t=0;t<12;t++)for(const mode of["major","minor"]){const v=fit(t,mode);if(!best||v>best.v)best={tonic:t,mode,v}}
    if(!best||best.v<now+TALLY.keyMargin||(best.tonic===r.key&&best.mode===r.mode))return r;
    const r2=analyse1(input,ped,{...opt,keyExact:best});if(r2)r2.keyFrom="chords";return r2||r}
  function analyse1(input,ped,opt={}){
    if(!input||input.filter(n=>n&&n.midi!=null).length<2)return null;
    const tm=opt.time&&opt.time.beats&&opt.time.beats.length>=2?opt.time:null,P0=tm?null:60000/(opt.bpm||80);
    const beatIdx=t=>{const b=tm.beats;let lo=0,hi=b.length-1;if(t<=b[0])return 0;if(t>=b[hi])return hi;while(hi-lo>1){const m=(lo+hi)>>1;if(b[m]<=t)lo=m;else hi=m}return t-b[lo]<b[hi]-t?lo:hi};
    const beatAt=t=>{if(!tm)return P0;const b=tm.beats,k=Math.min(beatIdx(t),b.length-2);return b[k+1]-b[k]||500};
    const strong=t=>{if(!tm)return false;const k=beatIdx(t);if(Math.abs(tm.beats[k]-t)>beatAt(t)*.15)return false;const m=tm.meter||4,x=((k-(tm.pickup||0))%m+m)%m;return x===0||(m===4&&x===2)};
    const barAt=t=>beatAt(t)*(tm?(tm.sig==="6/8"?2:tm.meter||4):4);
    const{notes,groups}=prep(input,beatAt);
    /* the key: major or minor (Krumhansl-Kessler profiles over how long each pitch class sounds); with a key given
       (the key signature guess), only that major key and its relative minor are compared */
    const K=opt.keyExact?{tonic:opt.keyExact.tonic,mode:opt.keyExact.mode,close:false}:keyFind(notes,opt.keyPc);
    const ctx={key:K?K.tonic:null,mode:K?K.mode:"major",beatAt,strong,notes};
    ctx.scale=ctx.key!=null?scaleOf(notes,ctx.key,ctx.mode):null;ctx.inKey=ctx.mode==="minor"?[0,2,3,5,7,8,10,11]:MAJ;
    PCN=ctx.key==null?FLAT:(ctx.mode==="minor"?[4,11,6,1,8,3]:[7,2,9,4,11,6]).includes(ctx.key)?SHARP:FLAT;
    /* how long each note rings: to its release, or while the sustain pedal holds it */
    {const P=(ped||[]).slice().sort((a,b)=>a[0]-b[0]),upAfter=t=>{let down=false,k=0;for(;k<P.length&&P[k][0]<=t;k++)down=!!P[k][1];if(!down)return t;for(;k<P.length;k++)if(!P[k][1])return P[k][0];return t+4000};
      for(const n of notes)n.ringTo=upAfter(n.pool?Math.max(n.end,n.pool.b):n.end);
      {const big=[];let g=[];const flush=()=>{if(g.length>=TALLY.forgetAt)big.push(g[0].t);for(const n of g)n.strike=g.length;g=[]};for(const n of notes){if(g.length&&n.t-g[g.length-1].t>SETTINGS.sameTime)flush();g.push(n)}flush();
        for(const n of notes){if(n.strike<TALLY.forgetAt){n.nextBig=null;continue}const nb=big.find(t=>t>n.t+SETTINGS.sameTime*3);n.nextBig=nb??null}}
      const starts=notes.map(n=>n.t);for(const n of notes){let lo=0,hi=starts.length;while(lo<hi){const m=(lo+hi)>>1;if(starts[m]<=n.ringTo)lo=m+1;else hi=m}n.nextPress=lo<starts.length?starts[lo]:null}}
    const TL=SETTINGS.boundary==="tally";ctx.tally=TL;const choose=()=>TL?tallyPath(S,notes,ctx):path(S,ctx);
    let S=slicesOf(notes);
    /* a pedal: a bass (one note or several) held under 2 or more chord changes. Bass points off, chords named from the
       notes above. The changes are read from the notes above the held bass, then the held notes that saw 2 or more stay a pedal */
    const markPed=list=>{for(const n of notes)n.ped=list.includes(n);for(const sl of S)sl.pedal=sl.ns.some(n=>n.ped)};
    /* candidates: left-hand keys held 2 beats or more at the bottom; only changes to chords struck above them count (a
       melody over a held left-hand chord is not a pedal) */
    {const onsets=[...new Set(notes.map(n=>n.t))],held=notes.filter(n=>(TL?onsets.filter(t=>t>n.t+SETTINGS.sameTime*3&&t<n.end-SETTINGS.sameTime).length>=2:n.left)&&!n.pool&&n.dur>=beatAt(n.t)*2-SETTINGS.sameTime),cand=held.filter(n=>S.every(sl=>!sl.ns.includes(n)||sl.ns.every(o=>held.includes(o)||o.midi>=n.midi)));
      if(cand.length){markPed(cand);const P0=choose(),ch=[],struck=sl=>sl.ns.some(n=>!n.ped&&(n.pool||new Set(n.g.ns.filter(o=>!o.ped).map(o=>o.midi%12)).size>=2));
        for(let i=1;i<S.length;i++)if(P0[i]&&P0[i-1]&&P0[i].k!==P0[i-1].k&&struck(S[i]))ch.push(S[i].t);
        markPed(cand.filter(n=>ch.filter(t=>t>n.t+SETTINGS.sameTime&&t<n.end-SETTINGS.sameTime).length>=POINTS.pedalChanges))}}
    const P=choose();
    /* chords: runs of slices with the same chord (silences carry the chord on; trimmed to the last sounding note) */
    /* a left-hand bass outside the chord, held a beat or more, is its own slash chord (D under a held Cmaj7 = Cmaj7/D) */
    const slashOf=(sl,k)=>{const ns=sl.ns.filter(n=>!n.ped&&!n.pool);if(!ns.length)return"";const lo=ns.reduce((a,n)=>n.midi<a.midi?n:a);const{root,ty}=keyOf(k);return(TL||lo.left)&&lo.long&&!(TL&&TALLY.bassMax&&lo.midi>=TALLY.bassMax&&!lo.left)&&!tonesOf(root,ty).includes(lo.midi%12)?"/"+lo.midi%12:""};
    let spans=[];S.forEach((sl,i)=>{const st=P[i];if(!st)return;const x=spans[spans.length-1],sk=st.k+(sl.ns.length?slashOf(sl,st.k):x?x.slash:"");
      if(x&&x.sk===sk){x.sl.push(sl);x.e=sl.e}else spans.push({k:st.k,sk,slash:sk.slice(String(st.k).length),sl:[sl],t:sl.t,e:sl.e,enter:st.b&&st.b.k!==st.k?{from:st.b.k,prev:st.b.p}:null})});
    spans=spans.filter(x=>x.sl.some(sl=>sl.ns.some(n=>!n.ped)));
    if(TL){
      /* a stretch whose own keys all belong to the chord next to it is part of that chord (F then F+A: the F was F all along) */
      const own=x=>{const all=x.sl.flatMap(sl=>sl.ns).filter(n=>!n.ped&&n.t>=x.t-SETTINGS.sameTime&&n.t<x.e),firm=all.filter(n=>n.bassStart||TALLY.chordStrike&&n.g&&n.g.ns.length>=3||!(n.step&&!n.long&&!n.pool));/* notes that only pass through don't count, if any others do */return[...new Set((firm.length?firm:all).map(n=>n.midi%12))]},inside=(x,k)=>{const{root,ty}=keyOf(k),tn=tonesOf(root,ty).filter((p,j)=>/root|third|fifth/.test(ty.tones[j].job)),o=own(x);return o.length>0&&o.every(p=>tn.includes(p))};
      const sameSet=(x,y)=>{const A=keyOf(x),B=keyOf(y);if(A.root!==B.root)return false;const ta=tonesOf(A.root,A.ty),tb=tonesOf(B.root,B.ty);return ta.every(p=>tb.includes(p))||tb.every(p=>ta.includes(p))};
      /* (only the neighbour's root, 3rd and 5th count, so G B D doesn't vanish into a Cmaj9) */
      /* a stretch whose own keys only pass through (a turn, a run) has no chord of its own: it joins the chord before (2026-12-09) */
      const firmOwn=x=>x.sl.flatMap(sl=>sl.ns).some(n=>!n.ped&&n.t>=x.t-SETTINGS.sameTime&&n.t<x.e&&(n.bassStart||TALLY.chordStrike&&n.g&&n.g.ns.length>=3||!(n.step&&!n.long&&!n.pool)));
      const mergeAll=()=>{for(let i=0;i+1<spans.length;){const a=spans[i],b=spans[i+1];let into=null;if(a.slash===b.slash&&!firmOwn(b)&&firmOwn(a)&&own(b).length)into=a.k;else if(a.slash!==b.slash){i++;continue}else if(inside(a,b.k))into=b.k;else if(inside(b,a.k))into=a.k;else if(sameSet(a.k,b.k))into=b.k;
        if(into==null){i++;continue}a.sl=a.sl.concat(b.sl);a.e=b.e;a.k=into;a.sk=into+a.slash;spans.splice(i+1,1)}};
      const nameAll=()=>{spans.forEach((x,i)=>{x.ns=[...new Set(x.sl.flatMap(sl=>sl.ns))];if(x.slash)return;/* a slash chord keeps the chord above its bass */const g=j=>spans[j]?spans[j].k:null,k=tallyName(x,notes,ctx,g(i-1),g(i+1),g(i+2),g(i-2));if(k!==x.k){x.k=k;x.sk=k+x.slash}})};
      mergeAll();nameAll();mergeAll();nameAll()}
    for(const x of spans){const ns=[...new Set(x.sl.flatMap(sl=>sl.ns))];x.ns=ns;x.e=Math.min(x.e,Math.max(...ns.map(n=>n.pool?n.pool.b:n.end)))}
    /* repeated passages within the piece get the same reading (Lerdahl & Jackendoff's parallelism) */
    {const sig=x=>x?[...new Set(x.ns.filter(n=>!n.ped).map(n=>n.midi%12))].sort((a,b)=>a-b).join(",")+"/"+Math.min(...x.ns.map(n=>n.midi))%12:"-";const seen=new Map();
      /* matched on the chord with what comes before and after, else with what comes after, else with what comes before */
      spans.forEach((x,i)=>{const a=sig(spans[i-1]),o=sig(x),b=sig(spans[i+1]),keys=[a+"|"+o+"|"+b,"|"+o+"|"+b,a+"|"+o+"|"];const hit=keys.find(s=>seen.has(s));
        if(hit){const k=seen.get(hit);if(k!==x.k){x.k=k;x.repeat=true}}for(const s of keys)if(!seen.has(s))seen.set(s,x.k)})}
    /* dim7 and augmented chords are named by where they resolve; with nothing after, from the lowest note */
    spans.forEach((x,i)=>{const{root,ty}=keyOf(x.k);if(ty.sym!=="dim7"&&ty.sym!=="aug")return;const step=ty.sym==="dim7"?3:4,eq=[0,1,2,3].slice(0,12/step).map(j=>(root+j*step)%12),nx=spans[i+1];
      const want=nx?(ty.sym==="dim7"?(keyOf(nx.k).root+11)%12:(keyOf(nx.k).root+7)%12):null,lo=Math.min(...x.ns.filter(n=>!n.ped).map(n=>n.midi))%12;
      const r=want!=null&&eq.includes(want)?want:eq.includes(lo)?lo:root;x.k=r*100+(x.k%100)});
    /* a sus chord has the same notes as another sus (Csus4 = Fsus2): the reading that shares its root with the chord before
       or after wins (C → Csus4 → C is movement within C) */
    spans.forEach((x,i)=>{const{root,ty}=keyOf(x.k);if(!/^sus|7sus/.test(ty.sym))return;const nb=[spans[i-1],spans[i+1]].filter(Boolean).map(y=>keyOf(y.k).root);if(nb.includes(root))return;
      const tones=tonesOf(root,ty);for(const r of nb)TYPES.forEach((t,ti)=>{const tt=tonesOf(r,t);if(/sus/.test(t.sym)&&tt.length===tones.length&&tt.every(p=>tones.includes(p)))x.k=r*100+ti})});
    const chords=spans.map((x,i)=>describe(x,i,spans,ctx));
    /* roles: passing chords, movement within a chord, tritone subs, borrowed chords */
    chords.forEach((c,i)=>roleOf(c,i,chords,barAt,ctx.key,ctx.mode));
    /* the main progression from repeats: a chord between two main chords that follow each other directly elsewhere in the
       piece (A → B played 2 or more times) is colour on A → B */
    {const main=chords.filter(c=>c.kind==="main"),pairs=new Map();for(let i=1;i<main.length;i++){const p=main[i-1].roman+">"+main[i].roman;pairs.set(p,(pairs.get(p)||0)+1)}
      for(let i=1;i+1<main.length;i++){const a=main[i-1],x=main[i],b=main[i+1];if(a.roman===b.roman)continue;
        if((pairs.get(a.roman+">"+b.roman)||0)>=1&&(pairs.get(a.roman+">"+x.roman)||0)<2&&(pairs.get(x.roman+">"+b.roman)||0)<2&&(pairs.get(a.roman+">"+b.roman)||0)>=1&&repeatedPair(chords,a.roman,b.roman)>=2){x.kind="passing";x.role="passing (colour on "+a.roman+" → "+b.roman+", which repeats in this piece)";x.byRepeat=true}}}
    /* voicings move from one to the next, hand by hand, through the whole piece */
    for(const h of["R","L"]){let prev=null;for(const c of chords)for(const v of c.voicings[h]){if(prev)v.from=moveOf(prev,v);prev=v}}
    /* close call between the two keys: the final chord's root decides */
    if(K&&K.close&&chords.length){const last=chords[chords.length-1].rootPc,o=K.other;if(last===o.tonic&&last!==ctx.key){ctx.key=o.tonic;ctx.mode=o.mode;ctx.scale=scaleOf(notes,ctx.key,ctx.mode);
      chords.forEach(c=>{const ty=TYPES.find(t=>t.sym===c.type);c.roman=roman(c.rootPc,ty,ctx.key);if(c.kind==="main")c.role=c.roman;c.code=DEG[((c.rootPc-ctx.key)%12+12)%12]+c.code.slice(c.code.indexOf(":"))})}}
    const key=ctx.key;
    const lead=chords.map(c=>c.name).join(" – ");
    const prog=progression(chords);
    return{v:2,key,mode:ctx.mode,keyName:key!=null?PCN[key]+" "+ctx.mode:null,scale:ctx.scale,chords,leadSheet:lead,progression:prog,points:{...POINTS},tally:TL?{...TALLY}:null}}
  /* ---------------- the key ---------------- */
  const KK={major:[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],minor:[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]};
  const corr=(x,y)=>{const n=x.length,mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;let s=0,sx=0,sy=0;for(let i=0;i<n;i++){s+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2}return sx&&sy?s/Math.sqrt(sx*sy):0};
  const pcWeights=notes=>{const h=new Array(12).fill(0);for(const n of notes)h[n.midi%12]+=Math.min(Math.max(n.dur||0,100),2000);return h};
  function keyFind(notes,given){if(!notes.length)return given!=null?{tonic:given,mode:"major"}:null;const h=pcWeights(notes);
    const cands=given!=null?[{tonic:given,mode:"major"},{tonic:(given+9)%12,mode:"minor"}]:[...Array(12).keys()].flatMap(t=>[{tonic:t,mode:"major"},{tonic:t,mode:"minor"}]);
    for(const c of cands)c.r=corr(h,KK[c.mode].map((_,i)=>KK[c.mode][((i-c.tonic)%12+12)%12]));
    cands.sort((a,b)=>b.r-a.r);const best=cands[0],other=cands.find(c=>c!==best&&(c.tonic===(best.tonic+(best.mode==="major"?9:3))%12));
    return{tonic:best.tonic,mode:best.mode,r:best.r,other:other||cands[1],close:other?best.r-other.r<SETTINGS.keyClose:false}}
  /* the scale ladder from the piece itself: for each of the 7 degrees, the version the piece plays most (in A minor, G♯ if
     that is what is mostly played); the key's own note wins ties */
  function scaleOf(notes,tonic,mode){const h=pcWeights(notes),base=mode==="minor"?MIN:MAJ;
    return base.map(d=>{const vs=[d,d-1,d+1].filter((v,i)=>!i||(!base.includes(((v%12)+12)%12)&&v>=0&&v<12));let best=d;for(const v of vs)if(h[(tonic+v)%12]>h[(tonic+best)%12]*1.0001)best=v;return(tonic+best)%12})}
  const repeatedPair=(chords,a,b)=>{let n=0;const main=chords.filter(c=>c.kind==="main");for(let i=1;i<main.length;i++)if(main[i-1].roman===a&&main[i].roman===b)n++;
    /* also with one chord between (the repeat that has the extra chord) */
    for(let i=2;i<main.length;i++)if(main[i-2].roman===a&&main[i].roman===b)n++;return n};
  /* ---------------- 4. describing a chord ---------------- */
  function describe(x,i,spans,ctx){const{root,ty}=keyOf(x.k),tones=tonesOf(root,ty),key=ctx.key;
    /* the chord's own notes: struck inside it, or still held a quarter beat into it (a note ending as it starts, or one
       struck as it ends, belongs to the neighbour: no "add 9" from the last bar's G, 2026-12-09) */
    const q4=ctx.beatAt(x.t)/4,mine=n=>n.t<x.e-SETTINGS.sameTime&&(n.t>=x.t-SETTINGS.sameTime*3||Math.min(n.end,x.e)-x.t>=q4);
    const ns=x.ns.filter(n=>!n.ped&&(!ctx.tally||mine(n))),pedal=x.ns.filter(n=>n.ped),pcs=new Set(ns.map(n=>n.midi%12));
    /* points breakdown: every slice's points for this chord, plus what entering it cost or earned */
    const parts={};for(const sl of x.sl)local(sl,root,ty,ctx,parts);
    if(i>0&&x.enter){const prevSpan=spans[i-1];trans(prevSpan.k,x.enter.prev,x.k,x.sl[0],ctx,prevSpan.t,parts)}
    for(const k in parts)parts[k]=Math.round(parts[k]*10)/10;
    const missing=ty.tones.filter((t,k)=>!pcs.has(tones[k])).map(t=>t.job==="root"?"root":t.job==="third"?(t.deg==="3"?"3rd":t.deg==="4"?"4th":"2nd"):t.deg==="5"?"5th":t.deg+"th");
    /* notes outside the chord: struck or held ones are colour (added or altered tones), stepping ones are passing notes */
    const outside=ns.filter(n=>!tones.includes(n.midi%12)&&!(x.slash&&(ctx.tally||n.left)&&n.midi%12===+x.slash.slice(1))),colourPcs=[...new Set(outside.filter(n=>!(n.step&&!n.long)||n.pool).map(n=>n.midi%12))],passing=outside.filter(n=>n.step&&!n.long&&!n.pool).length;
    const COL={1:"♭9",2:"9",3:"♯9",5:"11",6:"♯11",8:"♭13",9:"6",10:"7",11:"maj7"},hasM3=tones.includes((root+4)%12);
    const colour=colourPcs.map(p=>{const s=((p-root)%12+12)%12,nm=s===3&&!hasM3?"♭3":COL[s]||DEG[s];return{note:PCN[p],tone:nm,altered:["♭9","♯9","♯11","♭13"].includes(nm)}});
    /* the bass: the lowest note at the chord's start (a broken chord's lowest note); a pedal, or the left hand's note, is a slash */
    const first=x.sl.find(sl=>sl.ns.some(n=>!n.ped))||x.sl[0],fn0=first.ns.filter(n=>!n.ped),fresh=fn0.filter(n=>!(n.pool&&n.pool.a<x.t-SETTINGS.sameTime*3&&n.end<=first.t)),fn=fresh.length?fresh:fn0;/* a broken chord from before, its keys already let go, doesn't give the new chord its bass */
    const lowOf=n=>n.pool&&n.pool.a>=x.t-SETTINGS.sameTime*3?n.pool.lo:n.midi;let bassM=Math.min(...fn.map(lowOf)),bassPc=bassM%12;
    /* fix 2: over notes from middle C up, the last low note struck (within bassHold beats of its release) is still the bass */
    const bassN=fn.find(n=>lowOf(n)===bassM),highBass=ctx.tally&&TALLY.bassMax&&bassM>=TALLY.bassMax&&!(bassN&&(bassN.left||bassN.pool));
    let lowMem=null;if(highBass&&TALLY.bassHold&&ctx.notes){for(const n of ctx.notes){if(n.t>x.t+SETTINGS.sameTime*3)break;if(!n.ped&&!n.trill&&n.midi<TALLY.bassMax)lowMem=n}
      if(lowMem&&x.t-lowMem.ringTo<TALLY.bassHold*ctx.beatAt(lowMem.t)){bassM=lowMem.midi;bassPc=bassM%12}else lowMem=null}
    /* a separate bass: the left hand's (with hands), or with no hand rule the lowest note a 4th or more below the rest, or notes wider than one hand can reach (two hands playing) */
    const sepBass=()=>{const ms=[...new Set(fn.flatMap(n=>[lowOf(n),n.midi]))].sort((a,b)=>a-b);return ms.length>=2&&ms[0]===bassM&&(ms[1]-ms[0]>=5||ms[ms.length-1]-ms[0]>TALLY.reach)};
    const lh=ns.some(n=>n.left),bassIsLH=ctx.tally?!!lowMem||sepBass()&&!highBass:fn.some(n=>n.left&&(n.pool?n.pool.lo:n.midi)===bassM);
    const inv=tones.indexOf(bassPc);
    let name=symOf(root,ty)+(missing.includes("5th")&&ty.tones.length>3?" (no 5th)":"")+(colour.filter(c=>!c.altered).length?"(add "+colour.filter(c=>!c.altered).map(c=>c.tone).join(", ")+")":"")+(colour.filter(c=>c.altered).length?"("+colour.filter(c=>c.altered).map(c=>c.tone).join(",")+")":"");
    const pedalPcs=[...new Set(pedal.map(n=>n.midi%12))];
    if(pedalPcs.length){const lo=Math.min(...pedal.map(n=>n.midi))%12;if(lo!==root)name+="/"+PCN[lo]}else if(bassIsLH&&bassPc!==root)name+="/"+PCN[bassPc];
    const invText=inv<0?(bassIsLH?"over a non-chord bass ("+PCN[bassPc]+")":"lowest note "+PCN[bassPc]+" (not in the chord)"):["root position","1st inversion","2nd inversion","3rd inversion","4th inversion"][inv];
    /* every reading of the same notes (dictionary), from the bass up */
    const played=[...new Set([...fn].sort((a,b)=>a.midi-b.midi).map(n=>n.midi%12).concat([...pcs]))];
    let readings=[];try{readings=TC()?TC().detect(played.map(p=>ASC[p])).map(pretty):[]}catch(e){}
    /* same notes, another root: shown as well only when the left hand's bass and the context disagree */
    /* the left hand's bass is another chord's root (C under C E B A: Am(add9)/C by points, Cmaj7(add 6) by the bass): the best
       reading on the bass is kept too, and both are shown, since the bass and the context disagree */
    let alt=null;if(bassIsLH&&bassPc!==root&&!pedalPcs.length&&!x.slash){const cand=candidates(first).filter(k=>Math.floor(k/100)===bassPc);let best=null,bs=-Infinity;
      for(const k of cand){const{ty:t}=keyOf(k);let sc=0;for(const sl of x.sl)sc+=local(sl,bassPc,t,ctx);if(sc>bs){bs=sc;best=t}}
      if(best){const tt=tonesOf(bassPc,best),add=[...new Set(fn.filter(n=>!tt.includes(n.midi%12)).map(n=>((n.midi-bassPc)%12+12)%12))].map(s=>COL[s]||DEG[s]);alt=symOf(bassPc,best)+(add.length?"(add "+add.join(", ")+")":"")}}
    const rn=key!=null?roman(root,ty,key):null;
    /* the chord code: degree of the root in the key + semitones above the root; fingerprint from the interval table */
    const rel=key!=null?((root-key)%12+12)%12:null,code=(rel!=null?DEG[rel]:PCN[root])+": "+ty.tones.map(t=>t.iv).sort((a,b)=>a-b).join(" ");
    const fpSet=[...new Set([...pcs].filter(p=>tones.includes(p)||colourPcs.includes(p)))],fp=[0,0,0,0,0,0];
    for(let a=0;a<fpSet.length;a++)for(let b=a+1;b<fpSet.length;b++){const c=ic(fpSet[a]-fpSet[b]);if(c)fp[c-1]++}
    /* voicings, hand by hand: keys struck together (a broken-chord pass counts as one); the left hand on its own ladder */
    const voicings={R:[],L:[]};
    for(const[h,left]of[["R",0],["L",1]]){const seen=new Set();
      for(const n of ns.filter(n=>(n.left?1:0)===left).sort((a,b)=>a.t-b.t)){const set=n.pool?n.pool.ns:n.g.ns.filter(o=>!o.ped);if(seen.has(set[0]))continue;set.forEach(o=>seen.add(o));
        if(set===n.pool?.ns||left||set.length>=2)voicings[h].push(voicingOf(set.map(o=>o.midi),root,ty,x.k,set[0].t,!!n.pool))}}
    /* tones only heard in the left-hand broken chord / arpeggio */
    const poolOnly=tones.filter(p=>ns.some(n=>n.pool&&n.midi%12===p)&&!ns.some(n=>!n.pool&&n.midi%12===p)).map(p=>{const k=tones.indexOf(p);return ty.tones[k].job==="root"?"root":ty.tones[k].deg==="9"?"9th":ty.tones[k].deg+(ty.tones[k].deg==="3"?"rd":"th")});
    const pedInfo=pedalPcs.length?{notes:pedalPcs.map(p=>PCN[p]),degrees:pedalPcs.map(p=>{const s=((p-root)%12+12)%12;return PCN[p]+" = "+({0:"root",1:"♭9th",2:"9th",3:"♭3rd",4:"3rd",5:"11th",6:"♯11th",7:"5th",8:"♭13th",9:"13th",10:"7th",11:"maj 7th"})[s]})}:null;
    const why=Object.entries(parts).filter(([,v])=>v).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
    const because=[pedInfo?"the "+pedInfo.notes.join(" and ")+" "+(pedInfo.notes.length>1?"are":"is")+" a held pedal":"",...why.filter(([,v])=>v>0).slice(0,2).map(([k,v])=>k+" +"+v)].filter(Boolean).join(", ");
    return{t:Math.round(x.t),e:Math.round(x.e),root:PCN[root],rootPc:root,bassPc,type:ty.sym,name,symbol:symOf(root,ty),roman:rn,readings,alt,inv:inv<0?null:inv,invText,bass:PCN[bassPc],lh,
      missing,colour,passingNotes:passing,code,fingerprint:fp,fpText:fp.map((n,k)=>n?(n>1?n+"×":"")+(k+1):"").filter(Boolean).join(" "),
      table:voicings.R.concat(voicings.L).length?tableOf((voicings.R[0]||voicings.L[0]).keys.map(k=>k.m).concat(voicings.R[0]&&voicings.L[0]?voicings.L[0].keys.map(k=>k.m):[])):[],
      voicings,pedal:pedInfo,poolOnly,points:parts,why:because,repeat:!!x.repeat,kind:"main",role:rn,_k:x.k,_dur:x.e-x.t,_first:fn.map(n=>n.midi),_last:x.sl.slice().reverse().find(sl=>sl.ns.some(n=>!n.ped)).ns.filter(n=>!n.ped).map(n=>n.midi)}}
  /* every pair of notes: interval class 1-6 and the exact interval as played */
  function tableOf(ms){const s=[...new Set(ms)].sort((a,b)=>a-b),out=[];for(let a=0;a<s.length;a++)for(let b=a+1;b<s.length;b++){const d=s[b]-s[a];out.push({lo:noteName(s[a]),hi:noteName(s[b]),ic:ic(d),semis:d,name:ivName(d)})}return out}
  /* the chord-tone ladder: every key (A0 = 21 … C8 = 108) that belongs to the chord, numbered from the bottom */
  function ladder(root,ty){const tones=tonesOf(root,ty),out=[];for(let m=21;m<=108;m++){const k=tones.indexOf(m%12);if(k>=0)out.push({m,deg:ty.tones[k].deg==="9"?"9":ty.tones[k].deg})}return out}
  function voicingOf(ms,root,ty,k,t,pass){const L=ladder(root,ty),slot=m=>L.findIndex(x=>x.m===m),srt=[...new Set(ms)].sort((a,b)=>a-b);
    const on=srt.filter(m=>slot(m)>=0).map(m=>({m,slot:slot(m),deg:L[slot(m)].deg})),off=srt.filter(m=>slot(m)<0);
    const keys=srt.map(m=>({m,n:noteName(m),slot:slot(m)>=0?slot(m):null,deg:slot(m)>=0?L[slot(m)].deg:DEG[((m-root)%12+12)%12]}));
    if(!on.length)return{t,k,pass,keys,code:"(no chord tones)",core:null,extras:[],colour:off.map(noteName),emphasis:null};
    /* core: the lowest note of each degree; its shape is the slot gaps (close 1 1, spread 2 2) */
    const core=[],seen=new Set();for(const x of on)if(!seen.has(x.deg)){seen.add(x.deg);core.push(x)}
    const gaps=core.slice(1).map((x,j)=>x.slot-core[j].slot),lo=core[0].slot,hi=core[core.length-1].slot;
    const extras=on.filter(x=>!core.includes(x)).map(x=>x.slot>hi?"+"+(x.slot-hi)+"("+x.deg+")":x.slot<lo?"−"+(lo-x.slot)+"("+x.deg+")":"~"+(x.slot-lo)+"("+x.deg+")");
    const code=lo+" · core"+(gaps.length&&gaps.some(g=>g!==1)?"("+gaps.join(" ")+")":"")+(extras.length?" "+extras.join(" "):"");
    const cnt={};on.forEach(x=>cnt[x.deg]=(cnt[x.deg]||0)+1);
    const emphasis={doubled:Object.keys(cnt).filter(d=>cnt[d]>1),top:keys[keys.length-1].deg,bottom:keys[0].deg,span:srt[srt.length-1]-srt[0]};
    return{t,k,pass,keys,code,core:{slot:lo,gaps},extras,colour:off.map(noteName),emphasis}}
  /* from one voicing to the next: notes that stay are paired first, then each other note goes to the nearest new note */
  function moveOf(a,b){const A=a.keys.map(k=>k.m),B=b.keys.map(k=>k.m),pairs=[],ra=[...A],rb=[...B];
    for(const m of A)if(rb.includes(m)){pairs.push([m,m]);ra.splice(ra.indexOf(m),1);rb.splice(rb.indexOf(m),1)}
    while(ra.length&&rb.length){let best=null;for(const x of ra)for(const y of rb){const d=Math.abs(x-y);if(!best||d<best[2])best=[x,y,d]}pairs.push([best[0],best[1]]);ra.splice(ra.indexOf(best[0]),1);rb.splice(rb.indexOf(best[1]),1)}
    const degA=m=>(a.keys.find(k=>k.m===m)||{}).deg,degB=m=>(b.keys.find(k=>k.m===m)||{}).deg,sameChord=a.k===b.k;
    const notes=pairs.sort((x,y)=>x[0]-y[0]).map(([x,y])=>({from:noteName(x),to:noteName(y),semis:y-x,slots:sameChord&&a.keys.find(k=>k.m===x).slot!=null&&b.keys.find(k=>k.m===y).slot!=null?b.keys.find(k=>k.m===y).slot-a.keys.find(k=>k.m===x).slot:null,
      deg:[degA(x),degB(y)],toNew:B.filter(m=>m!==y).map(m=>m-y),toOld:A.map(m=>m-y)}));
    const em=(p,q)=>p&&q?Object.keys(p).filter(f=>JSON.stringify(p[f])!==JSON.stringify(q[f])).map(f=>f+": "+JSON.stringify(p[f])+" → "+JSON.stringify(q[f])):[];
    return{notes,removed:ra.map(noteName),added:rb.map(noteName),core:sameChord&&a.core&&b.core?b.core.slot-a.core.slot:null,
      extras:{added:b.extras.filter(e=>!a.extras.includes(e)),removed:a.extras.filter(e=>!b.extras.includes(e))},top:Math.max(...B)-Math.max(...A),bottom:Math.min(...B)-Math.min(...A),emphasis:em(a.emphasis,b.emphasis)}}
  /* ---------------- roles ---------------- */
  /* a sus or altered triad of the next chord's root (Csus, C+, C°, and Cm before C) */
  const altOf=(c,n)=>c.rootPc===n.rootPc&&(["sus4","sus2","7sus4","aug","dim"].includes(c.type)||c.type==="m"&&["","7","maj7","6"].includes(n.type));
  function roleOf(c,i,cs,barAt,key,mode){const p=cs[i-1],n=cs[i+1],short=c._dur<=POINTS.passingMax*barAt(c.t)+SETTINGS.sameTime;
    const near=(xs,ys)=>xs.every(m=>ys.some(y=>y%12===m%12)||ys.some(y=>Math.abs(y-m)<=2));
    const steps=(!p||near(c._first,p._last))&&(!n||near(c._last,n._first));
    const sameRoot=(a,b)=>a&&b&&a.rootPc===b.rootPc;
    const tag=[];
    /* borrowed from the parallel minor */
    if(key!=null&&mode!=="minor"){const T=tonesOf(c.rootPc,TYPES.find(t=>t.sym===c.type)),rel=T.map(q=>((q-key)%12+12)%12);if(!rel.every(q=>MAJ.includes(q))&&rel.every(q=>MIN.includes(q)))tag.push("borrowed")}
    /* tritone sub: a dominant 7th a semitone above the chord it goes to takes the place of that chord's V */
    if(["7","9"].includes(c.type)&&n&&((c.rootPc-n.rootPc+12)%12)===1){c.kind="sub";c.subFor=key!=null?RNF[((n.rootPc+7-key)%12+12)%12]:"V";c.role=c.subFor+", played as a tritone sub";return}
    /* movement within a chord: C → Csus → C (any length); the same root changing its triad or adding a sus */
    if(p&&n&&p._k===n._k&&sameRoot(c,p)&&c._k!==p._k){c.kind="movement";c.within=p.symbol;c.role="movement to "+c.symbol+" within "+p.symbol;return}
    /* passing: half a measure or less, between two chords, its notes moving by step in and out */
    if(short&&p&&n&&p._k!==c._k&&n._k!==c._k&&steps){c.kind="passing";c.role="passing into "+n.symbol+(tag.length?" ("+tag.join(", ")+")":"");return}
    /* Csus → C with no C before it: a passing chord into C (short); also C+, C°, Cm into C */
    if(short&&n&&altOf(c,n)&&!sameRoot(c,p)&&c._k!==n._k){c.kind="passing";c.role="passing into "+n.symbol;return}
    c.role=[c.roman,...tag].filter(Boolean).join(", ")}
  /* main chords only: passing chords and movements are colour on the move they sit in; subs show what they replace */
  function progression(cs){const out=[];for(const c of cs){const last=out[out.length-1];
      if(c.kind==="passing"||c.kind==="movement"){if(last)(c.kind==="passing"?last.passing:last.moves).push(c.symbol);continue}
      const label=c.kind==="sub"?c.subFor+" ("+c.symbol+" tritone sub)":c.roman||c.symbol;
      if(last&&last.label===label&&!last.passing.length)continue;out.push({label,passing:[],moves:[]})}
    return out.map(x=>x.label+(x.moves.length?" (with "+x.moves.join(", ")+" movement)":"")+(x.passing.length?" with "+x.passing.join(", ")+" passing":"")).join(" → ")}
  /* ---------------- storage and words ---------------- */
  /* what is kept with the piece (mxPassages): compact, everything else can be worked out again from the kept notes */
  const store=h=>h?{v:h.v,key:h.key,mode:h.mode,scale:h.scale,lead:h.leadSheet,prog:h.progression,chords:h.chords.map(c=>({t:c.t,e:c.e,name:c.name,rn:c.roman,role:c.role,kind:c.kind,code:c.code,fp:c.fpText,
    v:{R:c.voicings.R.map(v=>v.code),L:c.voicings.L.map(v=>v.code)},ped:c.pedal?c.pedal.degrees:undefined,alt:c.alt||undefined}))}:null;
  const chordLine=c=>[c.name+(c.alt?" (or "+c.alt+")":""),c.role,c.invText,"code "+c.code,c.fpText?"fingerprint "+c.fpText:"",c.voicings.R.length?"RH "+c.voicings.R.map(v=>v.code).slice(0,4).join(", "):"",c.voicings.L.length?"LH "+c.voicings.L.map(v=>v.code).slice(0,4).join(", "):"",
    c.pedal?"over a "+c.pedal.notes.join("–")+" pedal ("+c.pedal.degrees.join(", ")+")":"",c.poolOnly.length?c.poolOnly.join(", ")+" only in the left-hand arpeggio":"",c.colour.length?"colour: "+c.colour.map(x=>x.note+" ("+x.tone+")").join(", "):"",c.passingNotes?c.passingNotes+" passing note"+(c.passingNotes>1?"s":""):"",c.why?"why: "+c.why:""].filter(Boolean).join(" · ");
  const text=h=>h&&h.chords.length?"Lead sheet: "+h.leadSheet+(h.progression?" · Progression: "+h.progression:""):"";
  return{analyse,keyFind,scaleOf,store,text,chordLine,POINTS,SETTINGS,TALLY,ladder,voicingOf,tableOf,TYPES};
})();
window.chordRead=chordRead;
