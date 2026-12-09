/* ---- Texture labels (Couturier, Bigo & Levé 2022; Carter's "build it" 2026-12-09, doc "Couturier, Bigo & Levé: piano texture",
   section "Texture build plan") ----
   How the notes of a stretch are laid out: layers from highest to lowest, each with a role (M melody, H harmony = spells the chord,
   S static = a repeating figure, a repeated or held note/chord), how many voices it has and how they behave:
     h struck together · p parallel 3rds/6ths · o octaves · t held · r repeated · b back and forth · s scale runs
   Printed as Couturier's label ("M1/HS1" = a melody over an Alberti bass) and in plain words, but STORED AS FIELDS (Carter's pick):
     {layers:[{role,voices,beh:[],hand,sparse,sub}], total, change, halves?}
   Worked out per bar and per figure, for the whole texture (both hands) and for each hand (R, L). Layers are found by register:
   at each press, the keys one hand strikes together are one unit (that is where the app's simple hand split is used, Carter
   2026-12-09); a unit above everything else still sounding is the top layer, below everything the bottom layer, between = middle.
   A unit sounding alone joins the layer whose last notes were nearest. Layers that strike together and sit close are joined.
   Behaviour letters are an OPEN list (Carter 2026-12-09: many genres, all their textures counting): new letters can be added to
   BEH without breaking stored labels. Not here yet: sublayers (stride "HS3(S1/H3)"). Distance (2023): dLabel (12 marks), dNotes (vertical/horizontal features per bar, bars[].f). */
const texture=(()=>{
  /* starting values (tweakable values doc, "Texture labels") */
  const SET={SAME:60,SAME_SPAN:150,S_COVER:.75,S_MAX_CYCLE:8,PERIODIC:.6,H_TONES:.8,BEH:.8,HELD_BEATS:1.5,REPEAT:.5,SCALE:.6,SPARSE:.5,JOIN_GAP:5,JOIN_TOGETHER:.8,MIN_UNITS:2};
  const BEH="hpotrbs".split("");
  const W_ROLE={M:"melody",H:"chords",S:"repeated notes",HS:"repeating chord pattern",MS:"repeating riff",MH:"melody in chords",MHS:"repeating melody in chords"};
  const W_BEH={h:"struck together",p:"in parallel 3rds/6ths",o:"in octaves",t:"held",r:"repeated",b:"back and forth",s:"scale runs"};
  const mod=(a,b)=>((a%b)+b)%b;
  /* units: keys one hand strikes together (within SAME ms of the last, at most SAME_SPAN after the first) */
  function unitsOf(notes){if(window.rolled)rolled.mark(notes);const out=[];for(const hand of[0,1]){const ns=notes.filter(n=>(n.left?1:0)===hand).sort((a,b)=>a.t-b.t||a.midi-b.midi);let g=null;
      for(const n of ns){if(g&&(n.t-g.last<=SET.SAME&&n.t-g.t<=SET.SAME_SPAN||window.rolled&&rolled.same(g,n))){g.ns.push(n);g.last=n.t}else{g={t:n.t,last:n.t,ns:[n],hand:hand?"L":"R"};out.push(g)}}}
    for(const u of out){u.ms=[...new Set(u.ns.map(n=>n.midi))].sort((a,b)=>a-b);u.hi=u.ms[u.ms.length-1];u.lo=u.ms[0];u.mid=(u.hi+u.lo)/2;u.end=u.t+Math.max(1,...u.ns.map(n=>n.dur||0))}
    return out.sort((a,b)=>a.t-b.t||b.hi-a.hi)}
  /* ---- layers by register ---- */
  function layersOf(U){if(!U.length)return[];const S={top:[],middle:[],bottom:[]},last={};
    for(const u of U){const on=U.filter(v=>v!==u&&v.t<=u.t+SET.SAME&&v.end>u.t+SET.SAME&&!(v.t>u.t+SET.SAME));let k;
      if(on.length){const hiO=Math.max(...on.map(v=>v.hi)),loO=Math.min(...on.map(v=>v.lo));k=u.hi>hiO||(u.hi===hiO&&u.lo>loO)?"top":u.lo<loO||(u.lo===loO&&u.hi<hiO)?"bottom":"middle"}
      else{const c=["top","bottom"].filter(x=>last[x]!=null);k=c.length?c.sort((a,b)=>Math.abs(u.mid-last[a])-Math.abs(u.mid-last[b]))[0]:"top"}
      S[k].push(u);last[k]=u.mid}
    let L=["top","middle","bottom"].map(k=>({k,units:S[k]})).filter(l=>l.units.length);
    /* join layers that strike together and sit close (one chord split across the hands) */
    const together=(a,b)=>a.units.filter(u=>b.units.some(v=>Math.abs(v.t-u.t)<=SET.SAME)).length/a.units.length;
    const gap=(a,b)=>Math.min(...a.units.map(u=>u.lo))-Math.max(...b.units.map(u=>u.hi));
    for(let i=0;i+1<L.length;){const a=L[i],b=L[i+1];if(together(a,b)>=SET.JOIN_TOGETHER&&together(b,a)>=SET.JOIN_TOGETHER&&gap(a,b)<=SET.JOIN_GAP){a.units=a.units.concat(b.units).sort((x,y)=>x.t-y.t);L.splice(i+1,1)}else i++}
    /* a middle layer of a few stray units joins the layer it strikes with most */
    if(L.length===3&&L[1].units.length<SET.MIN_UNITS){const m=L[1],t=together(m,L[0])>=together(m,L[2])?L[0]:L[2];t.units=t.units.concat(m.units).sort((x,y)=>x.t-y.t);L.splice(1,1)}
    return L}
  /* ---- one layer: role, voices, behaviour ---- */
  function describeLayer(l,i,ctx,a,b){const U=l.units,ns=U.flatMap(u=>u.ns),beh=[];
    const chords=U.filter(u=>u.ms.length>1),share=(arr,f)=>arr.length?arr.filter(f).length/arr.length:0;
    const voices=Math.max(...U.map(u=>u.ms.length));
    const iv=u=>u.hi-u.lo,sixth=d=>[3,4,8,9].includes(mod(d,12))&&d>0;
    if(chords.length&&chords.every(u=>u.ms.length===2)&&share(chords,u=>sixth(iv(u)))>=SET.BEH)beh.push("p");
    if(chords.length&&share(chords,u=>iv(u)>0&&iv(u)%12===0)>=SET.BEH)beh.push("o");
    /* struck together (parallel and octave doubling already say so) */
    if(voices>1&&!beh.includes("p")&&!beh.includes("o")&&share(U,u=>u.ms.length>1)>=SET.BEH)beh.push("h");
    const beat=t=>ctx.beatAt(t),held=share(U,u=>u.end-u.t>=SET.HELD_BEATS*beat(u.t)-SET.SAME);if(held>=.5)beh.push("t");
    const key=u=>u.ms.join(","),pairs=U.slice(1).map((u,k)=>[U[k],u]);
    const rep=pairs.length?share(pairs,([x,y])=>key(x)===key(y)):0;if(U.length>=3&&rep>=SET.REPEAT)beh.push("r");
    const sets=new Set(U.map(key));if(U.length>=4&&sets.size===2&&share(U.slice(2),(u,k)=>key(u)===key(U[k]))>=SET.BEH&&rep<SET.REPEAT)beh.push("b");
    const mv=pairs.map(([x,y])=>y.hi-x.hi);let inRun=0;for(let k=0;k<mv.length;k++){const st=d=>Math.abs(d)>=1&&Math.abs(d)<=2;if(!st(mv[k]))continue;let s=k;while(s>0&&st(mv[s-1])&&Math.sign(mv[s-1])===Math.sign(mv[k]))s--;let e=k;while(e+1<mv.length&&st(mv[e+1])&&Math.sign(mv[e+1])===Math.sign(mv[k]))e++;if(e-s+1>=3)inRun++}
    if(mv.length>=3&&inRun/mv.length>=SET.SCALE)beh.push("s");
    /* role. S: a short repeating figure covers most of it, or it repeats / (below the top) holds; H: its notes spell the chord */
    /* a layer that repeats itself: the same keys come back every p presses (p up to S_MAX_CYCLE), or a known figure or a figure read by exact
       intervals or chord slots (3+ notes a cycle) covers it. Contour and rhythm repeats (and 2-note cycles) are too loose to call a layer static, and
       scale runs and trills are a melody's behaviour (Couturier's M1s, M1b) */
    const per=(()=>{let best=0;for(let q=1;q<=Math.min(SET.S_MAX_CYCLE,U.length-1);q++){const sh=share(U.slice(q),(u,k)=>key(u)===key(U[k]));if(U.length-q>=2)best=Math.max(best,sh)}return best})();
    const inFig=beh.includes("s")||beh.includes("b")?0:Math.max(per>=SET.PERIODIC?1:0,share(U,u=>(ctx.figs||[]).some(f=>f.h===u.hand&&f.cyc>=3&&f.cyc<=SET.S_MAX_CYCLE&&(f.known||/^(semi|slot)\|/.test(f.read||""))&&u.t>=f.from-SET.SAME&&u.t<=f.to)));
    const pcs=new Set(ns.map(n=>n.midi%12));
    const S=inFig>=SET.S_COVER||beh.includes("r")||(i>0&&beh.includes("t"))||pcs.size===1&&U.length>=2;
    const tones=share(ns,n=>{const c=ctx.chordAt(n.t);return c?c.tones.includes(n.midi%12):false});
    const top=i===0;let role;
    if(pcs.size===1)role=S?"S":"M";
    else if(top&&voices<=2&&!beh.includes("h")&&!(S&&tones>=SET.H_TONES))role=S?"MS":"M";
    else role=(tones>=SET.H_TONES||voices>=3?"H":"M")+(S?"S":"");
    if(role==="MS"&&tones>=SET.H_TONES)role="HS";
    /* sparse: sounds (to its next press, at most a beat on) in less than half the stretch */
    let sound=0;U.forEach((u,k)=>{const nx=U[k+1],e=Math.min(b,Math.max(u.end,Math.min(nx?nx.t:b,u.t+beat(u.t))));sound+=Math.max(0,e-Math.max(a,u.t))});
    const hands=[...new Set(U.map(u=>u.hand))].sort().reverse().join("");
    return{role,voices,beh:BEH.filter(x=>beh.includes(x)).concat(beh.filter(x=>!BEH.includes(x))),hand:hands==="RL"?"both":hands,sparse:sound<(b-a)*SET.SPARSE,sub:null}}
  /* the texture of the notes in [a, b) */
  function of(notes,a,b,ctx){const ns=notes.filter(n=>n.t>=a-SET.SAME/2&&n.t<b-SET.SAME/2);const U=unitsOf(ns);if(!U.length)return{layers:[],total:0,change:false};
    const L=layersOf(U).map((l,i)=>describeLayer(l,i,ctx,a,b));
    /* the most keys sounding at once (only kept apart when fewer than the layers' voices add up to) */
    let total=0;for(const u of U){const on=U.filter(v=>v.t<=u.t+SET.SAME&&v.end>u.t);total=Math.max(total,on.reduce((s,v)=>s+v.ms.length,0))}
    return{layers:L,total:Math.min(total,L.reduce((s,l)=>s+l.voices,0)),change:false}}
  /* ---- printing ---- */
  function label(x){if(!x)return"";if(x.halves)return x.halves.map(label).join(" , ");if(!x.layers||!x.layers.length)return"_";
    const s=x.layers.map(l=>l.role+l.voices+l.beh.join("")+(l.sub?"("+l.sub.map(z=>z.role+z.voices).join("/")+")":"")+(l.sparse?"_":"")).join("/"),sum=x.layers.reduce((q,l)=>q+l.voices,0);
    return x.total&&x.total<sum?x.total+"["+s+"]":s}
  function words(x){if(!x)return"";if(x.halves)return x.halves.map(words).join(", then ");if(!x.layers||!x.layers.length)return"silence";
    return x.layers.map(l=>{let w=(W_ROLE[l.role]||l.role)+(l.voices>1&&!l.beh.includes("o")?" ("+l.voices+" notes)":"");const b=l.beh.filter(k=>!(k==="r"&&/repeat/.test(w))).map(k=>W_BEH[k]||k);if(l.sparse)b.push("now and then");return w+(b.length?", "+b.join(", "):"")}).join(" over ")}
  /* ---- how different two textures are (Couturier, Bigo & Levé 2023) ----
     from the labels: 12 yes/no marks (has melody, harmony, static layer; struck together, parallel, octaves, held, repeated,
     scale runs, back and forth; sparse; changes mid-bar), distance = how many differ (0-12, all weighted the same) */
  const MARKS=["M","H","S","h","p","o","t","r","s","b","_",","];
  function marks(x){const L=x&&x.halves?x.halves.flatMap(h=>h.layers||[]):(x&&x.layers)||[],has=new Set();
    for(const l of L){for(const c of l.role)has.add(c);for(const b of l.beh)has.add(b);if(l.sparse)has.add("_")}if(x&&x.halves)has.add(",");if(!L.length)has.add("_");return MARKS.map(m=>has.has(m)?1:0)}
  const dLabel=(a,b)=>{const A=marks(a),B=marks(b);return A.reduce((s,v,i)=>s+(v!==B[i]?1:0),0)};
  /* from the notes, no labels needed: vertical = how many keys sound at once (average and spread, weighted by time);
     horizontal = presses per beat and how regular their spacing is (spread of the gaps / their average) */
  function features(notes,a,b,beat){const ns=notes.filter(n=>n.t>=a-SET.SAME/2&&n.t<b-SET.SAME/2);if(!ns.length)return{vAvg:0,vSd:0,ons:0,reg:0};
    const pts=[...new Set(ns.flatMap(n=>[n.t,Math.min(b,n.t+(n.dur||0))]).concat([a,b]).filter(t=>t>=a&&t<=b))].sort((x,y)=>x-y);let W=0,S=0,S2=0;
    for(let i=0;i+1<pts.length;i++){const m=(pts[i]+pts[i+1])/2,w=pts[i+1]-pts[i],k=ns.filter(n=>n.t<=m&&n.t+(n.dur||0)>m).length;W+=w;S+=k*w;S2+=k*k*w}
    const vAvg=W?S/W:0,vSd=W?Math.sqrt(Math.max(0,S2/W-vAvg*vAvg)):0;
    const on=[...new Set(ns.map(n=>Math.round(n.t/SET.SAME)))].map(x=>x*SET.SAME).sort((x,y)=>x-y),g=on.slice(1).map((t,i)=>t-on[i]);
    const gm=g.length?g.reduce((s,x)=>s+x,0)/g.length:0,gs=g.length?Math.sqrt(g.reduce((s,x)=>s+(x-gm)**2,0)/g.length):0;
    const r=v=>Math.round(v*100)/100;return{vAvg:r(vAvg),vSd:r(vSd),ons:r(on.length/Math.max(.25,(b-a)/beat)),reg:r(gm?gs/gm:0)}}
  /* note-feature distance (straight line); `use` picks the features: "v" vertical, "h" horizontal, "vh" both */
  const dNotes=(a,b,use="vh")=>{const k=(use.includes("v")?["vAvg","vSd"]:[]).concat(use.includes("h")?["ons","reg"]:[]);return Math.sqrt(k.reduce((s,x)=>s+((a[x]||0)-(b[x]||0))**2,0))};
  /* ---- the whole piece ---- */
  /* notes [{t,midi,dur,left}], opt {time, harmony (chordRead), fig (figures.analyse result, its figures get .tex)} */
  function analyse(input,opt={}){const notes=(input||[]).filter(n=>n&&n.midi!=null);if(!notes.length)return null;
    const tm=opt.time&&opt.time.beats&&opt.time.beats.length>=2?opt.time:null,B=tm?tm.beats:null,P0=60000/(opt.bpm||(tm&&tm.bpm)||90);
    const beatAt=t=>{if(!B)return P0;let k=0;while(k+2<B.length&&B[k+1]<=t)k++;return Math.max(1,B[k+1]-B[k])};
    const H=opt.harmony&&opt.harmony.chords||[],T=window.chordRead&&chordRead.TYPES||[];
    const CH=H.map(c=>{const ty=T.find(y=>y.sym===c.type);return ty?{t:c.t,e:c.e,tones:ty.tones.map(q=>(c.rootPc+q.iv)%12)}:null});
    const chordAt=t=>{let c=null;for(let i=0;i<H.length;i++){if(H[i].t<=t+SET.SAME)c=CH[i];else break}return c};
    const F=opt.fig&&opt.fig.figures||[];
    const figs=F.map(f=>({h:f.hand,from:f.from,to:f.to,cyc:f.cell&&f.cell.rhythm?f.cell.rhythm.split(" ").filter(Boolean).length:99,read:f.read,known:!!f.known}));
    const ctx={beatAt,chordAt,figs};
    const three=(a,b)=>({whole:of(notes,a,b,ctx),R:of(notes.filter(n=>!n.left),a,b,ctx),L:of(notes.filter(n=>n.left),a,b,ctx)});
    /* per figure: over the figure's whole stretch */
    for(const f of F){f.tex=three(f.from,f.to);f.texLabel=label(f.tex.whole)}
    const st=opt.fig&&opt.fig.hands;if(st)for(const h of["R","L"])for(const s of(st[h]&&st[h].stretches)||[]){const f=F[s.fig];if(f)s.tex={whole:label(f.tex.whole),R:label(f.tex.R),L:label(f.tex.L)}}
    /* per bar (bar lines from the time analysis); a bar whose two halves differ gets both (Couturier's ",") */
    const bars=[];if(B){const meter=tm.sig==="6/8"?6:tm.meter||4,pick=tm.pickup||0,lines=[];for(let k=0;k<B.length;k++)if(mod(k-pick,meter)===0)lines.push(B[k]);
      const end=Math.max(...notes.map(n=>n.t+(n.dur||0)));if(lines.length&&lines[0]>notes[0].t+SET.SAME)lines.unshift(notes[0].t);
      for(let i=0;i<lines.length&&lines[i]<end;i++){const a=lines[i],b=lines[i+1]!=null?lines[i+1]:Math.min(end,a+(B[1]-B[0])*meter);if(b-a<SET.SAME)continue;
        const x=three(a,b),m=(a+b)/2,h1=of(notes,a,m,ctx),h2=of(notes,m,b,ctx);
        if(h1.layers.length&&h2.layers.length&&label(h1)!==label(h2)&&label(x.whole)!==label(h1)&&label(x.whole)!==label(h2)){x.whole.change=true;x.whole.halves=[h1,h2]}
        bars.push({t:Math.round(a),e:Math.round(b),...x,f:features(notes,a,b,beatAt(a))})}}
    return{v:1,bars,set:{...SET}}}
  /* what is kept with the piece: the fields per bar */
  const store=r=>r?{v:1,bars:r.bars}:null;
  return{analyse,of,label,words,store,marks,dLabel,features,dNotes,MARKS,unitsOf,layersOf,SET,BEH,W_ROLE,W_BEH};
})();
if(typeof window!=="undefined")window.texture=texture;
