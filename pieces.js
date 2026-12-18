/* ---- Pieces: each hand's playing cut into the small figures the app knows, with their settings (Carter, 2026-12-09) ----
   Plan doc "Figures as slots: plan" (https://claude.ai/artifact/9cD4pbjb2yCxoADG9ubYCK), part 1 of 4. A big figure is a
   frame of slots; each slot holds one of these pieces. This part only cuts and names them, so Carter can check the cuts.
   Pieces: octave, block chord, bass note, single note, repeated note, arpeggio, scale run, Alberti, rocking, trill,
   broken chord (within BROKEN_SPAN semitones), line (melody). Each piece keeps its settings (which chord tones, from which tone, which way, how many)
   and its rhythm on its own (the rhythm is its own slot).
   WHERE A PIECE ENDS (Claude's draft, open in the plan): a block of keys struck together is its own piece; a run of
   single notes ends at a block or a gap of more than PIECE_GAP beats, and is cut at chord changes unless joining two
   parts makes one known shape; a run that is no one known shape is split where its direction turns.
   DEFAULTS PICKED 2026-12-18 (Carter: "build as is, I'll test"): a cut slid to a chord change lands on the beat when that
   reads just as well (BEAT_NUDGE); a fast rocking leap is a tremolo; up to LEAD_MAX short chromatic notes stepping into the
   next chord belong to the next chord's piece as its lead-in (Bennie's early F♯ G), not to the piece before.
   pieces.analyse(notes, {time, harmony, bpm, keyPc}) -> {v, hands:{R:[piece], L:[piece]}}; pieces.store() for keeping. */
const pieces=(()=>{
  const V=2,SET={PIECE_GAP:1.5,BASS_LEAP:10,STEP:2,MIN_RUN:3,SLIDE:2,BROKEN_SPAN:16,BEAT_NUDGE:true,LEAD_MAX:2,LEAD_LEN:1,TREMOLO_MIN:3};
  const DEGW={"1":"root","2":"2nd","3":"3rd","4":"4th","5":"5th","6":"6th","7":"7th","9":"9th","11":"11th","13":"13th"};
  const dw=d=>d==null?"non-chord note":DEGW[d]||String(d);
  const VALW={w:"whole",h:"half","h.":"dotted half",q:"quarter","q.":"dotted quarter",e:"8th","e.":"dotted 8th",s:"16th",e3:"triplet 8th",q3:"triplet quarter",fast:"fast","~":"free"};
  const degOf=(m,c)=>{if(!c||!c.tones)return null;const k=c.tones.indexOf(((m%12)+12)%12);return k<0?null:String(c.degs[k])};
  const sgn=x=>x>0?1:x<0?-1:0;

  /* the chord a piece is played over: of the chords under its notes and the one under the note before it, the one that
     holds the most of its notes as chord tones; a tie goes to the chord that started first (the chord reading often
     starts the next chord a note early, inside an arpeggio) */
  function chordOf(ev){const cs=[...new Set([ev[0].prevChord,...ev.map(e=>e.chord)].filter(Boolean))];if(!cs.length)return null;
    const fitN=c=>ev.reduce((a,e)=>a+e.ms.filter(m=>c.tones&&c.tones.includes(((m%12)+12)%12)).length,0);
    return cs.sort((a,b)=>fitN(b)-fitN(a)||(a.t??0)-(b.t??0))[0]}
  /* for pieces that aren't built from chord tones (scale runs, lines, trills): the chord under most of the notes */
  function chordUnder(ev){const n=new Map();for(const e of ev)if(e.chord)n.set(e.chord,(n.get(e.chord)||0)+1);let best=null,b=0;for(const[c,k]of n)if(k>b){b=k;best=c}return best}
  const MELODIC=["scale","line","trill","tremolo","repeated","note"];
  /* one piece from a run of events */
  function make(kind,ev,set,words){const c=MELODIC.includes(kind)?chordUnder(ev):chordOf(ev);return{kind,t:ev[0].t,to:ev[ev.length-1].t+Math.max(ev[ev.length-1].dur||0,1),
    hand:ev[0].hand,chord:c?c.name:null,notes:ev.map(e=>e.ms.length>1?e.ms:e.main),rhythm:ev.map(e=>e.val).join(" "),pos:ev[0].pos,set,words}}

  /* keys struck together */
  /* a rolled chord (roll.js) is one block too, its name says rolled and which way */
  function blockPiece(e){const c=chordOf([e]),ms=e.ms,ro=e.rolled?" (rolled "+(e.ns&&e.ns[0].roll?e.ns[0].roll.dir:"up")+")":"",p=blockPiece0(e,c,ms);if(ro){p.words+=ro;p.set.rolled=e.ns&&e.ns[0].roll?e.ns[0].roll.dir:"up"}return p}
  function blockPiece0(e,c,ms){
    if(ms.length===2&&ms[1]-ms[0]===12){const d=degOf(ms[0],c);return make("octave",[e],{deg:d},"Octave on the "+dw(d))}
    if(ms.every(m=>(m-ms[0])%12===0)){const d=degOf(ms[0],c);return make("octave",[e],{deg:d,octaves:ms.length},ms.length+" octaves on the "+dw(d))}
    const degs=ms.map(m=>degOf(m,c)),bot=degs[0],inv={"1":"root position","3":"1st inversion","5":"2nd inversion","7":"3rd inversion"}[bot];
    return make("block",[e],{degs,bottom:bot,size:ms.length},"Block chord ("+degs.map(d=>d==null?"x":d).join(" ")+")"+(inv?", "+inv:"")+", "+ms.length+" keys")}

  /* a run of single notes: one known shape, or null */
  function shapeOf(ev){const n=ev.length,m=ev.map(e=>e.main),d=m.slice(1).map((x,i)=>x-m[i]),c=chordOf(ev),degs=m.map(x=>degOf(x,c));
    const allTones=degs.every(x=>x!=null),up=d.every(x=>x>0),down=d.every(x=>x<0);
    if(n===1)return null;
    if(d.every(x=>x===0))return make("repeated",ev,{deg:degs[0],notes:n},"Repeated note ("+dw(degs[0])+") ×"+n);
    const vals=[...new Set(m)];
    if(n>=3&&vals.length===2&&d.every((x,i)=>!i||sgn(x)===-sgn(d[i-1]))){const gap=Math.abs(d[0]);
      if(gap>=SET.TREMOLO_MIN&&ev.slice(0,-1).every(e=>e.fast))return make("tremolo",ev,{degs:degs.slice(0,2),notes:n,size:gap},"Tremolo "+dw(degs[0])+"–"+dw(degs[1])+", "+n+" notes");
      return gap<=SET.STEP?make("trill",ev,{notes:n,step:gap},"Trill ("+gap+" semitone"+(gap>1?"s":"")+")"):make("rocking",ev,{degs:degs.slice(0,2),notes:n},"Rocking "+dw(degs[0])+"–"+dw(degs[1])+", "+n+" notes")}
    if(n>=SET.MIN_RUN&&(up||down)&&d.every(x=>Math.abs(x)<=SET.STEP))return make("scale",ev,{dir:up?"up":"down",notes:n,from:ev[0].deg},"Scale run "+(up?"up":"down")+" from degree "+ev[0].deg+", "+n+" notes");
    /* an arpeggio: one way, by leaps of a 3rd to a 6th (shape only, so a misread chord can't hide it; the chord only names the tones) */
    if(n>=SET.MIN_RUN&&(up||down)&&d.every(x=>Math.abs(x)>=3&&Math.abs(x)<=9)){const adds=[...new Set(degs.filter(x=>x!=null&&!["1","3","5"].includes(x)))],lo=up?0:n-1;
      const top=Math.max(...m),bottom=Math.min(...m),dbl=m.filter(x=>x!==bottom).some(x=>(x-bottom)%12===0);
      return make("arpeggio",ev,{from:degs[0],dir:up?"up":"down",notes:n,adds,doubled:dbl,span:top-bottom},
        "Arpeggio "+(up?"up":"down")+" from the "+dw(degs[0])+", "+n+" notes"+(adds.length?", adds the "+adds.map(dw).join(", "):"")+(dbl?", root-to-octave":""))}
    /* Alberti: low, high, middle, high (repeating) */
    if(n>=4){const rk=m.map(x=>[...vals].sort((a,b)=>a-b).indexOf(x));if(vals.length===3&&rk.every((r,i)=>r===[0,2,1,2][i%4]))
      return make("alberti",ev,{degs:[...vals].sort((a,b)=>a-b).map(x=>degOf(x,c)),notes:n},"Alberti ("+[...vals].sort((a,b)=>a-b).map(x=>dw(degOf(x,c))).join(", ")+"), "+n+" notes")}
    if(n>=SET.MIN_RUN&&n<=8&&Math.max(...m)-Math.min(...m)<=SET.BROKEN_SPAN&&(allTones||d.every(x=>Math.abs(x)>=3)))return make("broken",ev,{order:degs,notes:n},"Broken chord ("+degs.map(dw).join(", ")+")");
    return null}

  /* a run as known pieces: a bass note under a run of one shape, or one shape; null when it's neither */
  function fit(ev){if(!ev.length)return null;const m=ev.map(e=>e.main);
    if(ev.length>=3&&m[1]-m[0]>=SET.BASS_LEAP&&m.slice(1).every(x=>x-m[0]>=7)){const rest=ev.slice(1),s=rest.length===1?null:shapeOf(rest);
      if(s){const d=degOf(m[0],chordOf(rest));return[make("bass",[ev[0]],{deg:d},"Bass note on the "+dw(d)),s]}}
    const s=shapeOf(ev);return s?[s]:null}
  /* no known shape: split where the direction turns (each turn note stays with the run it ends); what's left is a line */
  function lines(ev,out){if(!ev.length)return;
    if(ev.length===1){const e=ev[0],d=degOf(e.main,e.chord);out.push(make("note",ev,{deg:d},"Single note ("+dw(d)+")"));return}
    const m=ev.map(e=>e.main),d=m.slice(1).map((x,i)=>sgn(x-m[i]));let a=0;const parts=[];
    for(let i=1;i<d.length;i++)if(d[i]&&d[i-1]&&d[i]!==d[i-1]){parts.push(ev.slice(a,i+1));a=i+1}
    parts.push(ev.slice(a));
    const line=p=>make("line",p,{contour:p.slice(1).map((e,i)=>e.main>p[i].main?"+":e.main<p[i].main?"−":"0").join(""),notes:p.length},"Line, "+p.length+" note"+(p.length>1?"s":""));
    if(parts.length===1){out.push(line(ev));return}
    for(const p of parts){const f=p.length>=SET.MIN_RUN?fit(p):null;if(f)out.push(...f);else if(p.length===1)lines(p,out);else if(p.length)out.push(line(p))}}
  /* how good a cut is: a clear shape (bass note, arpeggio, scale run, Alberti, rocking, trill, repeated note) beats a broken chord,
     which beats no shape; points = rank × notes covered */
  const RANK={bass:3,arpeggio:3,scale:3,alberti:3,rocking:3,trill:3,tremolo:3,repeated:3,broken:1,note:0};
  const score=ev=>{const f=ev.length?fit(ev):null;return f?f.reduce((a,p)=>a+(RANK[p.kind]??0)*p.notes.length,0):0};
  /* a run of single notes (between blocks and long gaps) is cut at chord changes. The chord reading's boundary can fall a
     note or two early or late, so each cut is slid up to SLIDE notes either way to where the two sides make the clearest
     shapes; a cut whose sides only make sense joined is dropped */
  function cutRun(ev,out){if(!ev.length)return;const cuts=[];ev.forEach((e,i)=>{if(i&&e.chordChange)cuts.push(i)});
    const B=[0,...cuts,ev.length];
    for(let k=1;k<B.length-1;k++){const lo=B[k-1],hi=B[k+1];let best=B[k],bs=-1;
      for(let c=Math.max(lo+1,B[k]-SET.SLIDE);c<=Math.min(hi-1,B[k]+SET.SLIDE);c++){const sc=score(ev.slice(lo,c))+score(ev.slice(c,hi));if(sc>bs+1e-9||Math.abs(sc-bs)<1e-9&&better(ev,c,best,B[k])){bs=sc;best=c}}
      const whole=score(ev.slice(lo,hi));if(whole>bs){B.splice(k,1);k--}else B[k]=best}
    leadIns(ev,B);
    for(let k=0;k<B.length-1;k++){const all=ev.slice(B[k],B[k+1]),ld=[];while(ld.length<all.length-1&&all[ld.length].lead)ld.push(all[ld.length]);const c=all.slice(ld.length),n0=out.length;
      const f=fit(c);if(f)out.push(...f);else lines(c,out);
      const p=out[n0];if(ld.length&&p){p.lead={notes:ld.map(e=>e.main),rhythm:ld.map(e=>e.val).join(" ")};p.t=ld[0].t;p.pos=ld[0].pos;p.words+=", with a lead-in ("+ld.length+" note"+(ld.length>1?"s":"")+")"}}}
  /* two equally good cuts: the one on the beat (nearest whole beat), else the chord reading's own */
  const offBeat=e=>e&&e.pos!=null?Math.abs(e.pos-Math.round(e.pos)):1;
  function better(ev,c,best,orig){if(!SET.BEAT_NUDGE)return c===orig;const a=offBeat(ev[c]),b=offBeat(ev[best]);return a<b-1e-6||Math.abs(a-b)<1e-6&&c===orig}
  /* lead-in notes: up to LEAD_MAX short notes at the end of one stretch, moving by half or whole steps (at least one half step)
     into the first note of the next chord's stretch; they join the next piece when the stretch before reads at least as well
     without them, or they are outside the key (Bennie's left hand: G G G, then F♯ G early into F) */
  function leadIns(ev,B){for(let k=1;k<B.length-1;k++){const c=B[k],lo=B[k-1];
    for(let L=Math.min(SET.LEAD_MAX,c-lo-1);L>=1;L--){const tail=ev.slice(c-L,c),chain=[...tail,ev[c]].map(e=>e.main),st=chain.slice(1).map((x,i)=>Math.abs(x-chain[i]));
      if(tail.some(e=>e.size>1||(e.ioi||0)>(e.beat||500)*SET.LEAD_LEN))continue;if(!st.every(x=>x>=1&&x<=2)||!st.includes(1))continue;
      const out=tail.some(e=>e.deg&&/[♭♯?]/.test(e.deg)),keep=score(ev.slice(lo,c-L))>=score(ev.slice(lo,c))&&score(ev.slice(lo,c-L))>0;
      if(out||keep){tail.forEach(e=>e.lead=true);B[k]=c-L;break}}}}

  function handPieces(E){const out=[];let run=[];
    const flush=()=>{cutRun(run,out);run=[]};
    E.forEach((e,i)=>{const pv=E[i-1];e.prevChord=pv?pv.chord:null;
      if(e.size>1){flush();out.push(blockPiece(e));return}
      if(run.length&&pv&&(e.t-pv.t)/(pv.beat||500)>SET.PIECE_GAP)flush();
      run.push(e)});
    flush();return out}

  function analyse(notes,opt={}){if(!window.figures||!figures.tokensOf)return null;const tk=figures.tokensOf(notes,opt);if(!tk)return null;
    const hands={};for(const h of["R","L"])hands[h]=handPieces(tk.events[h]||[]);return{v:V,hands}}
  const store=r=>r?{v:V,R:r.hands.R,L:r.hands.L}:null;
  /* where a piece sits: bar.beat, from the time analysis (pickup counted) */
  function where(pos,time){if(pos==null||!time)return"";const m=time.sig==="6/8"?6:time.meter||4,ph=time.pickup||0,p=pos+(ph?m-ph:0),k=Math.floor(p+1e-6);
    return(Math.floor(k/m)+(ph?0:1))+"."+(k%m+1)}
  const rhythmWords=r=>{const v=(r||"").split(" ").filter(Boolean).map(x=>VALW[x]||x),o=[];for(const x of v){const l=o[o.length-1];if(l&&l.x===x)l.n++;else o.push({x,n:1})}return o.map(q=>q.n>1?q.x+" ×"+q.n:q.x).join(", ")};
  return{V,SET,analyse,store,where,rhythmWords,degOf};
})();
window.pieces=pieces;
