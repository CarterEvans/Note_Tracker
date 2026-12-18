/* Chords by Carter's rule (decided 2026-12-16, built 2026-12-17 "Rule + BACHI pop names").
   WHERE the chord changes: only where a chord-setting figure starts —
     a block chord (3+ different notes struck together, or 2 notes that aren't an octave),
     an arpeggio / broken chord (3+ single notes in a row, each a leap of 3+ semitones, all fitting one chord),
     a note held a whole bar, or a left-hand note held a beat or more.
   Scale runs, melody, fills and octave jumps never start a chord: the chord before carries on.
   WHAT the chord is: each stretch takes the chord BACHI's pop model (trained on POP909 only, MIT) gives for most of
   that stretch. Until the model has run (or if it can't), a simple template match names it instead, with the notes that
   set the chord counting 3× the others.
   Trial on 54 DCML Mozart movements (same root as the experts per 8th note): 62.9% (today's chord-read 60.4%);
   Minuet in G bars 1–8: G G C G Am G G G. Script: project files figures/chord-models/. */
(function(){
  const V=4;
  const O0={held:0.9,minPcs:3,dyad:true,lhHeld:1,arpMin:3,leap:3,wSet:3,wOther:1,miss:1,absent:0.4,sev:0.1};
  const TYPES=[["",[0,4,7]],["m",[0,3,7]],["°",[0,3,6]],["7",[0,4,7,10]],["maj7",[0,4,7,11]],["m7",[0,3,7,10]],["m7♭5",[0,3,6,10]],["°7",[0,3,6,9]]];
  const SHARP=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  /* chord tones of BACHI's qualities (null = can't tell, any bass is fine) */
  const QIV={"+":[0,4,8],"+7":[0,4,8,10],"/o7":[0,3,6,10],D7:[0,4,7,10],M:[0,4,7],M7:[0,4,7,11],m:[0,3,7],m7:[0,3,7,10],mM7:[0,3,7,11],o:[0,3,6],o7:[0,3,6,9],sus2:[0,2,7],sus4:[0,5,7]};
  const hasPc=(d,pc)=>{const iv=QIV[d.quality];return!iv||iv.some(x=>(d.rootPc+x)%12===pc)};
  const KIND={block:"block chord",arp:"arpeggio / broken chord",held:"held note"};
  const fits=set=>{const a=[...set];for(let r=0;r<12;r++)for(const[,iv]of TYPES){const s=new Set(iv.map(x=>(r+x)%12));if(a.every(p=>s.has(p)))return true}return false};
  /* ms ↔ beats from the time analysis (beats in ms); 500 "ms" a beat inside */
  function clock(time){const B=time&&time.beats&&time.beats.length>=2?time.beats:null,P=60000/((time&&time.bpm)||80);
    const toQ=t=>{if(!B)return t/P;if(t<=B[0])return(t-B[0])/(B[1]-B[0]);const n=B.length-1;if(t>=B[n])return n+(t-B[n])/(B[n]-B[n-1]);let lo=0,hi=n;while(hi-lo>1){const m=(lo+hi)>>1;if(B[m]<=t)lo=m;else hi=m}return lo+(t-B[lo])/(B[hi]-B[lo])};
    const toMs=q=>{if(!B)return q*P;const n=B.length-1,i=Math.max(0,Math.min(n-1,Math.floor(q)));return B[i]+(q-i)*(B[i+1]-B[i])};return{toQ,toMs}}
  /* the stretches: [{t,e (beat-ms), set:[notes that set it], kind}] */
  function stretches(ns,barQ,O){const Q=500,bar=barQ*Q,starts=[];
    for(const n of ns)if(n.dur>=O.held*bar||O.lhHeld!=null&&n.left===1&&n.dur>=O.lhHeld*Q)starts.push({t:n.t,ns:[n],k:"held"});
    for(const h of[0,1]){const hn=ns.filter(n=>(n.left===1?1:0)===h),ev=[];
      for(const n of hn){const e=ev[ev.length-1];if(e&&n.t-e.t<40)e.ns.push(n);else ev.push({t:n.t,ns:[n]})}
      for(const e0 of ev){const e={t:e0.t,ns:e0.ns.filter(n=>!n.pass)};if(!e.ns.length)continue;const pcs=new Set(e.ns.map(n=>n.midi%12)),span=Math.max(...e.ns.map(n=>n.midi))-Math.min(...e.ns.map(n=>n.midi));
        if(pcs.size>=O.minPcs||O.dyad&&pcs.size===2&&e.ns.length>=2&&span%12!==0)starts.push({t:e.t,ns:e.ns,k:"block"})}
      const single=ev.filter(e=>e.ns.length===1&&!e.ns[0].pass);let run=[];
      const flush=()=>{if(run.length>=O.arpMin){let seg=[run[0]],set=new Set([run[0].ns[0].midi%12]);const segs=[];
          for(const e of run.slice(1)){const p=e.ns[0].midi%12,s2=new Set(set).add(p);if(fits(s2)){seg.push(e);set=s2}else{segs.push(seg);seg=[e];set=new Set([p])}}segs.push(seg);
          for(const s of segs)if(s.length>=O.arpMin)starts.push({t:s[0].t,ns:s.map(e=>e.ns[0]),k:"arp"})}run=[]};
      for(const e of single){const pv=run[run.length-1];if(pv&&Math.abs(e.ns[0].midi-pv.ns[0].midi)>=O.leap&&e.t-pv.t<=2*Q&&ev.indexOf(e)===ev.indexOf(pv)+1)run.push(e);else{flush();run=[e]}}
      flush()}
    starts.sort((a,b)=>a.t-b.t);
    /* starts within an 8th join the one before only when struck together or when they're another kind of start (a held bass
       note just before an arpeggio); 16th-note stabs each start their own stretch (2026-12-18: the chord after a run of stabs
       used to start a 16th early) */
    const pts=[];for(const s of starts){const p=pts[pts.length-1];if(p&&(s.t-p.t<40||s.t-p.t<Q/2&&!p.kinds.has(s.k))){p.ns.push(...s.ns);p.kinds.add(s.k)}else pts.push({t:s.t,ns:[...s.ns],kinds:new Set([s.k])})}
    if(!ns.length)return[];if(!pts.length||pts[0].t>ns[0].t)pts.unshift({t:ns[0].t,ns:[],kinds:new Set()});
    const end=Math.max(...ns.map(n=>n.t+n.dur));
    /* passing bass steps (markPassing) sit in the event list so they still break an arpeggio, but never start or set a chord */
    /* 2026-12-18 (Carter, Bennie bar 4): notes either hand strikes with the chord-setting notes join them, and the lowest struck
       at the start is the bass (an arpeggio's later notes aren't; Bennie bar 11's left hand G E A used to give an E bass) */
    for(const p of pts)if(p.ns.length){const t0=Math.min(...p.ns.map(n=>n.t));for(const n of ns)if(!n.pass&&Math.abs(n.t-t0)<40&&!p.ns.includes(n))p.ns.push(n)}
    return pts.map((p,i)=>({t:p.t,e:i+1<pts.length?pts[i+1].t:end,set:p.ns,bass:p.ns.length?(t0=>p.ns.filter(n=>n.t-t0<40).reduce((m,n)=>n.midi<m.midi?n:m))(Math.min(...p.ns.map(n=>n.t))):null,kind:[...p.kinds].map(k=>KIND[k]).join(" + ")||"start"}))}
  /* template name for one stretch (used until BACHI has run) */
  function template(ns,s,O){const w=new Array(12).fill(0),set=new Set(s.set);
    for(const n of ns){const ov=Math.min(s.e,n.t+n.dur)-Math.max(s.t,n.t);if(ov>0)w[n.midi%12]+=ov*(set.has(n)?O.wSet:O.wOther)}
    const mx=Math.max(...w)||1,low=(s.set.length?s.set:ns.filter(n=>n.t<s.e&&n.t+n.dur>s.t)).reduce((m,n)=>!m||n.midi<m.midi?n:m,null);let best=null;
    const bpc=s.bass?s.bass.midi%12:null;
    for(let r=0;r<12;r++)TYPES.forEach(([nm,iv],ti)=>{const T=new Set(iv.map(x=>(r+x)%12));if(bpc!=null&&!T.has(bpc))return;let sc=0;for(let pc=0;pc<12;pc++)sc+=T.has(pc)?w[pc]:-O.miss*w[pc];
      for(const x of iv)if(!w[(r+x)%12])sc-=O.absent*mx;if(!w[r])sc-=mx;if(low&&low.midi%12===r)sc+=0.05*mx;if(ti>=3)sc-=O.sev*mx;if(!best||sc>best.sc)best={sc,r,nm}});
    return{rootPc:best.r,name:SHARP[best.r]+best.nm,src:"template",pcs:TYPES.find(x=>x[0]===best.nm)[1].map(x=>(best.r+x)%12)}}
  /* Leading bass line (Carter 2026-12-18, Bennie bar 4: F G → A): at the end of a chord the bass moves by steps
     (1-2 semitones, one direction, 2+ bass notes) and the next step lands on the next chord's bass → chord.lead */
  const NAME=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  function bassLine(ns,a,b){const L=ns.filter(n=>n.left===1),src=L.length?L:ns,on=[];
    for(const n of src){if(n.t<a-20||n.t>=b-20)continue;const o=on[on.length-1];if(o&&n.t-o.t<40){if(n.midi<o.midi)o.midi=n.midi}else on.push({t:n.t,midi:n.midi})}return on}
  function leads(ns,out){for(let i=0;i+1<out.length;i++){const c=out[i],nx=out[i+1],to=nx.bass!=null?nx.bass:(bassLine(ns,nx.qa,nx.qb)[0]||{}).midi;if(to==null)continue;
      const bl=bassLine(ns,c.qa,c.qb);if(bl.length<2)continue;const st=(x,y)=>{const d=y-x;return Math.abs(d)>=1&&Math.abs(d)<=2?Math.sign(d):0};
      const dir=st(bl[bl.length-1].midi,to);if(!dir)continue;let k=bl.length-1;while(k>0&&st(bl[k-1].midi,bl[k].midi)===dir)k--;
      const run=bl.slice(k);if(run.length<2)continue;
      c.lead={notes:run.map(x=>x.midi),to:nx.name,dir:dir>0?"up":"down"};c.leadWords="bass walks "+c.lead.dir+" "+run.map(x=>NAME[x.midi%12]).join(" ")+" → "+NAME[to%12]+" into "+nx.name}}
  /* Walking bass (Carter 2026-12-18, Bennie bar 12: A B → C under the same A C E stabs): inside a stepwise bass run
     (3+ bass notes, each 1-2 semitones on in one direction, each within a beat of the next), the notes between the first and
     the last are passing steps: they aren't the bass, don't name the chord and don't start one. Only short ones (under a
     beat), so a slow stepwise bass line of real chord changes still counts. */
  function markPassing(ns){const L=ns.filter(n=>n.left===1),src=L.length?L:ns,on=[];
    for(const n of src){const o=on[on.length-1];if(o&&n.t-o.t<40){if(n.midi<o.n.midi)o.n=n}else on.push({t:n.t,n})}
    const st=(x,y)=>{const d=y.n.midi-x.n.midi;return Math.abs(d)>=1&&Math.abs(d)<=2&&y.t-x.t<=500?Math.sign(d):0};
    for(let i=1;i+1<on.length;i++){const a=st(on[i-1],on[i]),b=st(on[i],on[i+1]);if(a&&a===b&&on[i].n.dur<500)on[i].n.pass=1}}
  /* notes: [{t,midi,dur,left}] in ms; time: the time analysis; bachiChords: BACHI's chords (ms) or null */
  function analyse(notes,time,bachiChords,opt){const O={...O0,...(opt||{})},c=clock(time),sig=(time&&time.sig)||"4/4",[nu,de]=sig.split("/").map(Number),barQ=nu*4/(de||4)||4;
    const ns0=(notes||[]).filter(n=>n&&n.midi!=null&&n.dur>0).map(n=>{const a=c.toQ(n.t)*500,b=c.toQ(n.t+n.dur)*500;return{t:a,dur:Math.max(1,b-a),midi:n.midi,left:n.left===1||n.left===true?1:0,src:n}}).sort((a,b)=>a.t-b.t||a.midi-b.midi);
    if(ns0.length<2)return{v:V,chords:[],named:"none"};
    markPassing(ns0);const all=ns0,ns=ns0.filter(n=>!n.pass);
    const bq=bachiChords&&bachiChords.length?bachiChords.map(x=>({...x,a:c.toQ(x.t)*500,b:c.toQ(x.e)*500})):null,out=[],raw=[];
    for(const s of stretches(all,barQ,O)){let nm=null;
      /* BACHI's chord covering most of the stretch; G and G/B count as one chord (the bigger part gives the name);
         a tie keeps the chord that was already sounding (the rule: the chord carries on) */
      if(bq){const ov={},prev=raw.length?raw[raw.length-1].nm:null,key=d=>d.rootPc;
        const bpc=s.bass?s.bass.midi%12:null;
        for(const d of bq){if(bpc!=null&&!hasPc(d,bpc))continue;const o=Math.min(s.e,d.b)-Math.max(s.t,d.a);if(o<=0)continue;const g=ov[key(d)]=ov[key(d)]||{o:0,by:{}};g.o+=o;(g.by[d.name]=g.by[d.name]||{o:0,d}).o+=o}
        const top=Object.values(ov).sort((x,y)=>y.o-x.o||(prev&&Object.keys(y.by).includes(prev.name))-(prev&&Object.keys(x.by).includes(prev.name)))[0];
        if(top){const d=(prev&&top.by[prev.name]||Object.values(top.by).sort((x,y)=>y.o-x.o)[0]).d;nm={rootPc:d.rootPc,name:d.name,words:d.words,src:"bachi",pcs:QIV[d.quality]?QIV[d.quality].map(x=>(d.rootPc+x)%12):null}}}
      if(!nm)nm=template(ns,s,O);
      /* what the chord-setting notes on their own sound like (for movement inside a chord) */
      const heard=s.set.length>=2?template(s.set,s,O):null;
      raw.push({s,nm,heard:heard&&heard.name})}
    /* Harmonic movement inside a chord (Carter 2026-12-18, Bennie bar 11: the right hand goes G → Em → G over a G-chord bass):
       a chord lasting a beat or less, with the same chord on both sides and its bass (if any) a note of that chord, doesn't
       change the chord; it is kept as movement on that chord. Same when the name already carries on but the struck notes
       on their own sound like another chord for a beat or less and then go back. */
    const okBass=(r,x)=>!r.s.bass||!x.pcs||x.pcs.includes(r.s.bass.midi%12);
    const base=n=>n.replace(/maj7|m7♭5|m7|°7|7/,"");
    const runs=key=>{const R=[];for(let i=0;i<raw.length;){let j=i;while(j+1<raw.length&&key(raw[j+1])===key(raw[i]))j++;R.push([i,j]);i=j+1}return R};
    /* a short run of stretches named Y between stretches named X → X, with movement Y */
    for(const[i,j]of runs(r=>r.nm.name)){if(i===0||j+1>=raw.length)continue;const a=raw[i-1],b=raw[j+1],Y=raw[i].nm.name;
      if(a.nm.name!==b.nm.name||raw[j].s.e-raw[i].s.t>500||!raw.slice(i,j+1).every(r=>okBass(r,a.nm)))continue;
      for(let k=i;k<=j;k++){raw[k].move=Y;raw[k].nm=a.nm}}
    /* the name carries on but the struck notes sound like another chord for a beat or less, then go back */
    for(const[i,j]of runs(r=>r.heard||"")){if(i===0||j+1>=raw.length)continue;const Y=raw[i].heard,a=raw[i-1],b=raw[j+1],X=raw[i].nm.name;
      if(!Y||raw[i].move||base(Y)===base(X)||raw[j].s.e-raw[i].s.t>500)continue;
      if(!raw.slice(i,j+1).every(r=>r.nm.name===X)||a.nm.name!==X||b.nm.name!==X)continue;
      for(let k=i;k<=j;k++)raw[k].move=Y}
    const where=q=>{const k=Math.floor(q/500+1e-6);return{bar:Math.floor(k/barQ)+1,beat:k%barQ+1}};
    for(const{s,nm,move}of raw){const last=out[out.length-1],t=Math.round(c.toMs(s.t/500)),e=Math.round(c.toMs(s.e/500));
      let x=last&&last.name===nm.name?last:null;
      if(x){x.e=e;x.qb=s.e}else{x={t,e,qa:s.t,qb:s.e,name:nm.name,rootPc:nm.rootPc,words:nm.words||"",src:nm.src,why:s.kind,setBy:s.set.map(n=>n.midi),bass:s.bass?s.bass.midi:null};out.push(x)}
      if(move){const w=where(s.t),pm=x.moves&&x.moves[x.moves.length-1];
        if(pm&&pm.chord===move&&pm.e===s.t)pm.e=s.e;else(x.moves=x.moves||[]).push({t,bar:w.bar,beat:w.beat,chord:move,e:s.e})}}
    for(const x of out)if(x.moves){for(const m of x.moves)delete m.e;x.moveWords=x.moves.map(m=>"bar "+m.bar+" beat "+m.beat+": "+x.name+" → "+m.chord+" → "+x.name).join("; ")}
    leads(all,out);for(const x of out){delete x.qa;delete x.qb}
    return{v:V,chords:out.filter(x=>x.e>x.t),named:bq?"bachi":"template"}}
  window.chordRule={V,analyse,stretches,O:O0,QIV}})();
