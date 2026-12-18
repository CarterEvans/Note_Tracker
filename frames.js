/* ---- Frames: figures as slots, parts 2–4 (plan doc "Figures as slots: plan", https://claude.ai/artifact/9cD4pbjb2yCxoADG9ubYCK) ----
   Built 2026-12-18 on Carter's "build as is, I'll test". A frame is a repeating order of pieces (pieces.js): octave → arpeggio,
   octave → arpeggio… Each place in the order is a slot; what was played there is its filling. Today's figure finder keeps running.
   Part 2  TIGHT frames: the same order of piece TYPES repeating, settings ignored (octave + arpeggio from the 5th and from the
           3rd are one frame). At least MIN_CYCLES cycles. One odd piece between cycles doesn't break it (ODD).
           LOOSE frames: slot 1 fixed, the other slots take any piece (octave → anything), kept when a slot really holds two
           kinds; the tight frames inside are listed under it.
           OVER CHORDS (Claude's draft, picked as the default): a frame matches on shape only; the chord progression under it is
           recorded as one more filling.
           A cycle starts on a strong beat when it can (STRONG: beat 1 in 3/4, beats 1 and 3 in 4/4, 1 and 4 in 6/8).
           FAMILIES: frames within FAMILY_EDITS edits of each other (setting 1, rhythm 1, form swapped 2, slot added/removed 2)
           are one family, named after the one played most.
   Part 3  RHYTHM SLOT: a frame's identity doesn't include where its slots sit in the beat (RHYTHM_SLOT on); each cycle's rhythm
           is recorded as the rhythm slot's filling, so quarters then 8ths stay one frame. RHYTHM_SLOT off = part 2 only
           (slot places in the beat must match too).
   Part 4  EDITING: frameFind.build() writes one cycle again with a slot's piece or settings changed, a new rhythm, or moved to
           another key. The chord of each place stays; a swapped chord moves notes to the nearest key with the same job.
   frameFind.analyse(piecesStore, time) -> {v, list:[frame]} ; frameFind.build(frame, k, edit, env) -> notes */
const frameFind=(()=>{
  const V=1,SET={MIN_CYCLES:2,MAX_SLOTS:4,ODD:1,LOOSE:true,RHYTHM_SLOT:true,FAMILY_EDITS:2,STRONG_START:true,POS_STEP:0.25};
  const KW={octave:"Octave",bass:"Bass note",block:"Block chord",arpeggio:"Arpeggio",alberti:"Alberti",rocking:"Rocking",broken:"Broken chord",scale:"Scale run",
    repeated:"Repeated note",trill:"Trill",tremolo:"Tremolo",line:"Line",note:"Single note","*":"anything",none:"Rest"};
  const MEL=new Set(["line","note"]);
  const mod=(a,n)=>((a%n)+n)%n;
  /* beats ↔ ms from the time analysis */
  function clock(time){const B=time&&time.beats&&time.beats.length>=2?time.beats:null,P=60000/((time&&time.bpm)||90);
    const len=k=>B?B[Math.min(Math.max(k,0)+1,B.length-1)]-B[Math.min(Math.max(k,0),B.length-2)]||P:P;
    const tOf=pos=>{if(!B)return pos*P;const k=Math.floor(pos);if(k<0)return B[0]+pos*len(0);if(k>=B.length-1)return B[B.length-1]+(pos-(B.length-1))*len(B.length-2);return B[k]+(pos-k)*(B[k+1]-B[k])};
    const posOf=t=>{if(!B)return t/P;if(t<=B[0])return(t-B[0])/len(0);for(let k=0;k<B.length-1;k++)if(t<B[k+1])return k+(t-B[k])/(B[k+1]-B[k]);return B.length-1+(t-B[B.length-1])/len(B.length-2)};
    const meter=time?(time.sig==="6/8"?6:time.meter||4):4,pick=time?time.pickup||0:0;
    const strong=pos=>{if(pos==null)return false;const k=Math.round(pos);if(Math.abs(pos-k)>.15)return false;const x=mod(k-pick,meter);return x===0||(meter===4&&x===2)||(meter===6&&x===3)};
    return{tOf,posOf,strong,meter}}

  /* ---------- part 2/3: finding frames ---------- */
  const primitive=pat=>{const k=pat.length;for(let d=1;d<k;d++)if(k%d===0&&pat.every((x,i)=>x===pat[i%d]))return false;return true};
  function search(keys,patAt,matchAt,startOk){const n=keys.length,out=[];let i=0;
    /* an odd piece is skipped only after a clean cycle, so a one-slot frame can't hop over every other piece */
    const extend=(i,k,pat)=>{const starts=[i],odd=[];let j=i+k,clean=true;for(;;){if(matchAt(j,pat)){starts.push(j);j+=k;clean=true;continue}
        if(SET.ODD&&clean&&starts.length>=2&&matchAt(j+1,pat)&&j+1+k<=n){odd.push(j);starts.push(j+1);j+=k+1;clean=false;continue}break}return{i,k,pat,starts,odd,end:j,cov:j-i-odd.length}};
    const bestAt=i=>{let best=null;for(let k=1;k<=SET.MAX_SLOTS&&i+k<=n;k++){const pat=patAt(i,k);if(!pat||!primitive(pat))continue;const r=extend(i,k,pat);
        if(r.starts.length>=SET.MIN_CYCLES&&(!best||r.cov>best.cov))best=r}return best};
    while(i<n){let best=bestAt(i);
      /* rotate so a cycle starts on a strong beat, when that loses at most one cycle's worth of pieces */
      if(best&&SET.STRONG_START&&!startOk(i))for(let s=1;s<best.k;s++){const r=bestAt(i+s);if(r&&r.k===best.k&&startOk(i+s)&&r.cov>=best.cov-best.k){best=r;break}}
      if(best){out.push(best);i=best.end}else i++}
    return out}
  /* what a slot's filling is called: the piece in words (its settings), lead-ins left out */
  const fillLabel=p=>(p.words||KW[p.kind]||p.kind).replace(/, with a lead-in.*$/,"");
  const count=a=>{const m=new Map();for(const x of a)m.set(x,(m.get(x)||0)+1);return[...m].map(([label,n])=>({label,n})).sort((a,b)=>b.n-a.n)};
  function frameOf(run,H,ps,C,loose){const k=run.k,cyc=[],ends=ps.map(p=>C.posOf(p.to));
    run.starts.forEach((s,ci)=>{const idx=[];for(let q=0;q<k;q++)idx.push(s+q);const a=ps[s].t,nx=run.starts[ci+1];
      const b=nx!=null?ps[nx].t:ps[s+k-1].to,bp=nx!=null?ps[nx].pos:ends[s+k-1];
      const ch=idx.map(i=>ps[i].chord).find(Boolean)||null;
      cyc.push({a,b,pos:ps[s].pos,end:bp,ps:idx,chord:ch,rhythm:idx.map(i=>ps[i].rhythm||"").join(" | ")})});
    const slots=run.pat.map(x=>loose&&x==="*"?"*":String(x).split("@")[0]);
    const fill=slots.map((_,q)=>{const xs=cyc.map(c=>ps[c.ps[q]]),L=count(xs.map(fillLabel));
      for(const f of L){const p=xs.find(x=>fillLabel(x)===f.label);f.kind=p.kind;f.set=p.set}return L});
    const rw=r=>r.split(" | ").map(x=>window.pieces&&pieces.rhythmWords?pieces.rhythmWords(x):x).join(" | ");
    return{hand:H,loose:!!loose,slots,name:slots.map(x=>KW[x]||x).join(" → "),cycles:cyc,fill,rhythms:count(cyc.map(c=>c.rhythm)).map(r=>({...r,words:rw(r.label)})),
      chords:count(cyc.map(c=>c.chord||"?")),prog:cyc.map(c=>c.chord||"?").join(" – "),odd:run.odd,from:run.i,to:run.end}}
  function analyse(pc,time){if(!pc)return null;const C=clock(time),list=[];
    for(const H of["R","L"]){const ps=(pc[H]||[]).slice().sort((a,b)=>a.t-b.t);if(ps.length<2)continue;
      if(ps.some(p=>p.pos==null))ps.forEach(p=>{if(p.pos==null)p.pos=C.posOf(p.t)});
      const key=(p,c0)=>SET.RHYTHM_SLOT?p.kind:p.kind+"@"+Math.round((p.pos-c0)/SET.POS_STEP)*SET.POS_STEP;
      const startOk=i=>ps[i]&&C.strong(ps[i].pos);
      /* tight: the order of piece types (and, with RHYTHM_SLOT off, where each sits in the cycle) */
      const tightPat=(i,k)=>{if(i+k>ps.length)return null;const pat=ps.slice(i,i+k).map(p=>key(p,ps[i].pos));return pat.some(x=>!MEL.has(x.split("@")[0]))?pat:null};
      const tightAt=(j,pat)=>{if(j+pat.length>ps.length)return false;for(let q=0;q<pat.length;q++)if(key(ps[j+q],ps[j].pos)!==pat[q])return false;return true};
      const tight=search(ps,tightPat,tightAt,startOk).map(r=>frameOf(r,H,ps,C,false));list.push(...tight);
      if(SET.LOOSE){const loosePat=(i,k)=>k<2||i+k>ps.length||MEL.has(ps[i].kind)?null:[ps[i].kind,...Array(k-1).fill("*")];
        /* a wildcard slot never holds the fixed slot's own kind (else octave → anything would swallow octave, octave…) */
        const looseAt=(j,pat)=>{if(j+pat.length>ps.length)return false;if(ps[j].kind!==pat[0])return false;for(let q=1;q<pat.length;q++)if(ps[j+q].kind===pat[0])return false;return true};
        for(const r of search(ps,loosePat,looseAt,startOk)){const f=frameOf(r,H,ps,C,true);
          if(!f.slots.some((x,q)=>x==="*"&&new Set(f.cycles.map(c=>ps[c.ps[q]].kind)).size>1))continue;
          f.inside=[];list.push(f)}}}
    list.forEach((f,i)=>f.id=i);
    for(const f of list)if(f.loose)f.inside=list.filter(g=>!g.loose&&g.hand===f.hand&&g.from>=f.from&&g.to<=f.to).map(g=>g.id);
    families(list);return{v:V,list}}

  /* ---------- similar frames: edits between two frames (plan doc table) ---------- */
  function setDiff(a,b){if(!a||!b)return 0;let n=0;for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(JSON.stringify(a[k])!==JSON.stringify(b[k]))n++;return n}
  function dist(A,B){const a=A.slots.map((k,q)=>({k,set:A.fill[q][0]&&A.fill[q][0].set})),b=B.slots.map((k,q)=>({k,set:B.fill[q][0]&&B.fill[q][0].set}));
    const D=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j*2:j===0?i*2:0));
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){const x=a[i-1],y=b[j-1],sub=x.k===y.k?(x.k==="*"?0:setDiff(x.set,y.set)):2;D[i][j]=Math.min(D[i-1][j]+2,D[i][j-1]+2,D[i-1][j-1]+sub)}
    return D[a.length][b.length]+((A.rhythms[0]||{}).label!==(B.rhythms[0]||{}).label?1:0)}
  function families(list){const par=list.map((_,i)=>i),find=i=>par[i]===i?i:par[i]=find(par[i]);
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)if(dist(list[i],list[j])<=SET.FAMILY_EDITS)par[find(i)]=find(j);
    const G=new Map();list.forEach((f,i)=>{const r=find(i);if(!G.has(r))G.set(r,[]);G.get(r).push(f)});
    let n=0;for(const fs of G.values()){const top=[...fs].sort((a,b)=>b.cycles.length-a.cycles.length)[0];for(const f of fs)f.family={id:n,name:top.name,size:fs.length};n++}}

  /* ---------- part 4: writing a cycle again ---------- */
  const NM={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  /* a chord name → root and the semitones of its chord tones by job ("1","3","5","7","9") */
  function chordTones(name){const m=/^([A-G])([#b♯♭]?)(.*)$/.exec(name||"");if(!m)return null;const r=mod(NM[m[1]]+({"#":1,"♯":1,"b":-1,"♭":-1}[m[2]]||0),12),x=m[3].split("/")[0];
    const dim=/^(°|dim|m7♭5|ø)/.test(x),min=dim||/^m(?!aj)/.test(x),aug=/^(\+|aug)/.test(x),sus4=/sus4?/.test(x)&&!/sus2/.test(x),sus2=/sus2/.test(x);
    const iv={"1":0,"3":sus4?5:sus2?2:min?3:4,"5":dim||/♭5/.test(x)?6:aug?8:7,"7":/maj7|M7|Δ/.test(x)?11:/°7|dim7/.test(x)?9:10,"9":2};
    return{r,iv,has7:/7/.test(x),name}}
  /* the key with this chord job nearest to `near` */
  const toneAt=(C,deg,near)=>{const pc=mod(C.r+(C.iv[deg]??0),12);let best=null;for(let o=-6;o<=6;o++)if(mod(near+o,12)===pc&&(best===null||Math.abs(o)<Math.abs(best-near)))best=near+o;return best};
  /* a note from one chord to another: same job, nearest key (notes outside the chord move with the root) */
  function moveNote(m,from,to){if(!from||!to)return m;const d=mod(m-from.r,12);const job=Object.keys(from.iv).find(k=>k!=="9"&&from.iv[k]===d)||(d===3||d===4?"3":d>=6&&d<=8?"5":null);
    const want=job?mod(to.r+to.iv[job],12):mod(m+mod(to.r-from.r+6,12)-6,12);let best=null;for(let o=-6;o<=6;o++)if(mod(m+o,12)===want&&(best===null||Math.abs(o)<Math.abs(best-m)))best=m+o;return best}
  const ORDER=["1","3","5","7","9"];
  /* what can be picked for each piece (part 4 pickers) */
  const OPTS={
    octave:{deg:["1","3","5"]},bass:{deg:["1","3","5","7"]},repeated:{deg:["1","3","5"],notes:[2,3,4,6,8]},
    block:{bottom:["1","3","5","7"],size:[3,4]},
    arpeggio:{from:["1","3","5","7"],dir:["up","down","up-and-back"],notes:[3,4,7],adds:["none","7","9","7+9"],doubled:["no","yes"]},
    alberti:{bottom:["1","3","5"],notes:[4,8]},rocking:{low:["1","3","5"],high:["3","5","1"],notes:[2,4,6,8]},
    broken:{from:["1","3","5"]},scale:{dir:["up","down"],notes:[3,4,5,6,8]}};
  const KINDS=["played","octave","bass","block","arpeggio","alberti","rocking","broken","repeated","scale","none"];
  const OPTW={deg:"chord tone",bottom:"lowest note",size:"keys",from:"starts on",dir:"direction",notes:"notes",adds:"adds",doubled:"top note doubled",low:"low note",high:"high note"};
  const DEGW={"1":"root","3":"3rd","5":"5th","7":"7th","9":"9th"};
  const optWord=(k,v)=>["deg","bottom","from","low","high"].includes(k)?DEGW[v]||v:k==="notes"&&v===7?"two octaves (7)":k==="adds"?(v==="none"?"none":String(v).split("+").map(x=>DEGW[x]).join(" + ")):String(v);
  /* a picked piece's settings, starting from what was played where they share a setting */
  function defaults(kind,p){const o=OPTS[kind]||{},s={},ps=p&&p.set||{};
    for(const k of Object.keys(o)){let v=o[k][0];
      if(k==="deg"&&ps.deg&&o[k].includes(ps.deg))v=ps.deg;
      if(k==="from"&&ps.from&&o[k].includes(ps.from))v=ps.from;
      if(k==="bottom"&&(ps.bottom||ps.degs&&ps.degs[0])&&o[k].includes(String(ps.bottom||ps.degs[0])))v=String(ps.bottom||ps.degs[0]);
      if(k==="dir"&&ps.dir&&o[k].includes(ps.dir))v=ps.dir;
      if(k==="notes"&&ps.notes&&o[k].includes(ps.notes))v=ps.notes;
      if(k==="size"&&ps.size&&o[k].includes(ps.size))v=ps.size;
      if(k==="adds"&&ps.adds&&ps.adds.length)v=o[k].includes(ps.adds.join("+"))?ps.adds.join("+"):v;
      if(k==="doubled"&&ps.doubled)v="yes";
      s[k]=v}return s}
  /* the keys a piece strikes, in order, each strike a list of keys */
  function strikes(kind,s,C,anchor,ctx){const T=t=>toneAt(C,t,anchor);
    /* chord tones one way from `start`, in the order of the chord (degs), n notes */
    const chordUp=(start,degs,n,down)=>{const pcs=degs.map(d=>mod(C.r+C.iv[d],12)),out=[start];let cur=start,j=pcs.indexOf(mod(start,12));if(j<0)j=0;
        while(out.length<n){j=down?(j-1+degs.length)%degs.length:(j+1)%degs.length;let q=cur+(down?-1:1);while(mod(q,12)!==pcs[j])q+=down?-1:1;out.push(q);cur=q}return out};
    const triad=["1","3","5"],with7=C.has7?["1","3","5","7"]:triad;
    switch(kind){
      case"none":return[];
      case"octave":{const b=T(s.deg);return[[b,b+12]]}
      case"bass":return[[T(s.deg)]];
      case"repeated":{const b=T(s.deg);return Array.from({length:s.notes},()=>[b])}
      case"block":{const degs=s.bottom==="7"?["1","3","5","7"]:s.size>=4&&C.has7?with7:triad;return[chordUp(T(s.bottom),degs,s.size)]}
      case"arpeggio":{let degs=[...triad];const ad=s.adds==="none"?(C.has7&&ctx&&ctx.swapped?["7"]:[]):String(s.adds).split("+");for(const a of ad)if(!degs.includes(a))degs.push(a);
        degs.sort((a,b)=>C.iv[a]-C.iv[b]);const from=degs.includes(s.from)?s.from:"1";
        const n=s.notes===7?degs.length*2+1:s.notes,down=s.dir==="down";let seq;
        if(s.doubled==="yes"){seq=chordUp(T(from),degs,Math.max(1,n-1),down);seq.push(seq[0]+(down?-12:12))}else seq=chordUp(T(from),degs,n,down);
        if(s.dir==="up-and-back")seq=seq.concat(seq.slice(0,-1).reverse());
        return seq.map(x=>[x])}
      case"alberti":{const v=chordUp(T(s.bottom),triad,3),pat=[0,2,1,2];return Array.from({length:s.notes},(_,i)=>[v[pat[i%4]]])}
      case"rocking":{const a=T(s.low);let b=toneAt(C,s.high,a+5);if(b<=a)b+=12;return Array.from({length:s.notes},(_,i)=>[i%2?b:a])}
      case"broken":{const v=chordUp(T(s.from),triad,3),pat=ctx&&ctx.rank&&ctx.rank.length?ctx.rank:[0,2,1];return pat.map(r=>[v[Math.min(r,2)]])}
      case"scale":{const sc=ctx&&ctx.scale&&ctx.scale.length?ctx.scale:[0,2,4,5,7,9,11];let m=anchor;while(!sc.includes(mod(m,12)))m++;const out=[m];
        while(out.length<s.notes){let q=out[out.length-1]+(s.dir==="down"?-1:1);while(!sc.includes(mod(q,12)))q+=(s.dir==="down"?-1:1);out.push(q)}return out.map(x=>[x])}}
    return null}
  const VAL={q:1,e:.5,e3:1/3,s:.25,h:2};
  const RHY=[["played","as played"],["q","quarters"],["e","8ths"],["e3","triplet 8ths"],["s","16ths"],["h","halves"]];
  /* one cycle written again. env: {pieces (this hand's), notes (the passage's), time, scale, shift}. edit: {slots:[null|{kind,set}], rhythm, shift}
     returns notes {t, midi, dur, v, left} in ms, from the cycle's start to its end (later slots can run past it when a rhythm stretches them) */
  function build(fr,k,ed,env){const c=fr.cycles[k];if(!c)return null;const Cl=clock(env.time),left=fr.hand==="L"?1:0,ps=c.ps.map(i=>env.pieces[i]);if(ps.some(x=>!x))return null;
    ed=ed||{};const shift=ed.shift||0,rv=ed.rhythm&&ed.rhythm!=="played"?VAL[ed.rhythm]:null,out=[];
    const own=(env.notes||[]).filter(n=>(n.left?1:0)===left);let pos=c.pos;
    ps.forEach((p,q)=>{const e=ed.slots&&ed.slots[q],start=q?p.pos:c.pos,end=q+1<ps.length?ps[q+1].pos:c.end,a=Cl.tOf(start),b=Cl.tOf(end);
      const swap=ed.chords&&ed.chords[k],from=chordTones(p.chord),to=swap?chordTones(swap):from;
      const played=own.filter(n=>n.t>=a-30&&n.t<b-30);
      /* the strikes: the played keys (moved to a swapped chord / key), or the picked piece written over this chord */
      let S=null,times=null,durs=null;
      if(!e||e.kind==="played"){const G=[];for(const n of played){const g=G[G.length-1];if(g&&n.t-g.t<=60)g.ns.push(n);else G.push({t:n.t,ns:[n]})}
        S=G.map(g=>g.ns.map(n=>(swap&&from&&to?moveNote(n.midi,from,to):n.midi)+shift));times=G.map(g=>Cl.posOf(g.t)-start);
        durs=G.map(g=>Math.max(...g.ns.map(n=>n.dur||200)))}
      else if(to){const ms=played.map(n=>n.midi),set0=e.set||defaults(e.kind,p),anchor=(ms.length?(e.kind==="scale"||e.kind==="repeated"?played[0].midi:e.kind==="arpeggio"&&set0.dir==="down"?Math.max(...ms):Math.min(...ms)):(left?48:64))+(swap&&from?mod(to.r-from.r+6,12)-6:0);
        const rank=p.kind==="broken"&&Array.isArray(p.notes)?(()=>{const m=p.notes.map(x=>Array.isArray(x)?x[0]:x),u=[...new Set(m)].sort((x,y)=>x-y);return m.map(x=>u.indexOf(x))})():null;
        S=(strikes(e.kind,set0,to,anchor,{scale:env.scale,rank,swapped:!!swap})||[]).map(st=>st.map(m=>m+shift))}
      if(!S)S=[];
      let span=Math.max(.25,end-start);
      if(rv){times=S.map((_,i)=>i*rv);span=Math.max(span,S.length*rv);durs=null}
      else if(!times||times.length!==S.length){const n=S.length,single=n===1;times=S.map((_,i)=>single?0:i*span/n);durs=null}
      S.forEach((st,i)=>{const t0=Cl.tOf(pos+times[i]),nx=i+1<S.length?Cl.tOf(pos+times[i+1]):Cl.tOf(pos+span),d=durs?durs[i]:Math.max(60,(nx-t0)*.95);
        for(const m of st)out.push({t:Math.round(t0),midi:m,dur:Math.round(d),v:64,left})});
      pos+=span});
    return{ns:out.sort((x,y)=>x.t-y.t||x.midi-y.midi),a:c.a,b:Math.max(c.b,Cl.tOf(pos))}}
  /* the frame in a few words, and its slots with fillings (the frame card) */
  const slotName=(fr,q)=>fr.slots.length===1?"the piece":q===0?"slot 1":"slot "+(q+1);
  return{V,SET,KW,OPTS,KINDS,OPTW,RHY,DEGW,optWord,defaults,analyse,build,dist,chordTones,moveNote,strikes,slotName};
})();
window.frameFind=frameFind;
