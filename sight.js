/* Sight reading: you choose exactly what is on the page; checked with the Tempo mode engine */
const sightGen=(()=>{
  const MXG=()=>window.patternMatrix;
  const FIFTHS={C:0,G:1,D:2,A:3,E:4,F:-1,"B♭":-2,"E♭":-3,"A♭":-4},L="CDEFGAB",BASE=[0,2,4,5,7,9,11];
  /* the Pattern matrix also reads in these keys (and in minor keys, written with their relative major's signature) */
  const KEYSIG={...FIFTHS,B:5,"F♯":6,"D♭":-5,"G♭":-6};
  const CATS={single:"Single notes",intervals:"Intervals",chords:"Chords",inversions:"Inversions",progressions:"Chord progressions",mixed:"Mixed",patterns:"Patterns",matrix:"Pattern matrix"};
  /* chord degrees, one per measure, repeating; all in the chosen key */
  const PROGS={"I–IV–V–I":[0,3,4,0],"I–V–vi–IV":[0,4,5,3],"ii–V–I":[1,4,0,0],"I–vi–IV–V":[0,5,3,4],"I–vi–ii–V":[0,5,1,4],"iii–vi–ii–V":[2,5,1,4],
    "12-bar blues":[0,3,0,0,3,3,0,0,4,3,0,4],"I–IV–I–V":[0,3,0,4],"vi–IV–I–V":[5,3,0,4],"I–ii–V–I":[0,1,4,0]};
  /* progressions that suit each style in quick sight reading (the musical styles plan uses the same style ids) */
  const STYLE_PROGS={jazz:["ii–V–I","I–vi–ii–V","iii–vi–ii–V"],blues:["12-bar blues","I–IV–I–V"],pop:["I–V–vi–IV","vi–IV–I–V","I–vi–IV–V"],
    classical:["I–IV–V–I","I–ii–V–I","I–vi–IV–V"],bossa:["ii–V–I","I–vi–ii–V","I–ii–V–I"],"":["I–IV–V–I","I–V–vi–IV","ii–V–I","I–vi–IV–V"]};
  const IVS={1:"2nds",2:"3rds",3:"4ths",4:"5ths",5:"6ths",6:"7ths",7:"octaves"};
  const QUAL=["major","minor","minor","major","major","minor","diminished"];
  /* lengths count eighths: a sixteenth is 0.5 and a triplet eighth 2/3. The score is written with 12 divisions per quarter. */
  const DIV=12,dur=len=>Math.round(len*DIV/2),LEN={8:"whole",4:"half",2:"quarter",1:"eighth",s:"sixteenth",t:"triplet eighth"};
  const near=(a,b)=>Math.abs(a-b)<1e-6;
  function noteType(len){
    for(const[v,type]of[[8,"whole"],[4,"half"],[2,"quarter"],[1,"eighth"],[0.5,"16th"]]){
      if(near(len,v))return{type};if(near(len,v*1.5))return{type,dot:true};if(near(len,v*2/3))return{type,trip:true}}
    return{type:"quarter"};
  }
  const pick=a=>a[Math.random()*a.length|0],range=(a,b)=>[...Array(Math.max(0,b-a+1))].map((_,i)=>a+i);
  const dName=d=>L[d%7]+Math.floor(d/7);                      /* d counts white keys: C4 = 28 */
  const tonicStep=key=>L.indexOf(key[0]);
  const keyAlter=(key,d)=>{const f=KEYSIG[key],l=L[d%7];return f>0&&"FCGDAEB".slice(0,f).includes(l)?1:f<0&&"BEADGCF".slice(0,-f).includes(l)?-1:0};
  const degree=(key,d)=>((d%7)-tonicStep(key)+7)%7;
  const lengths=l=>l.map(x=>LEN[x]).join(", ");
  function describe(o){
    if(o.cat==="matrix"&&window.patternMatrix)return patternMatrix.describe(o);
    const hands=[o.hand!=="left"?"RH "+dName(o.right[0])+"–"+dName(o.right[1]):null,o.hand!=="right"?"LH "+dName(o.left[0])+"–"+dName(o.left[1]):null].filter(Boolean);
    const parts=[hands.join(", "),o.key+" major",o.beats+"/4"];
    /* quick mode keeps one label per genre and difficulty, so its tries group together in Statistics */
    if(o.quick)return["Quick",(o.styleName||"Any style")+", "+["","easy","medium","hard"][o.diff],...parts].join(" · ");
    if(o.cat==="patterns"){
      /* Known figures (formerly Carter created patterns) have "mine:" ids, so they are shown by their code like the library's own */
      const PLx=window.patternLib,lab=l=>(l||[]).map(id=>{const x=PLx&&(PLx.note(id)||PLx.rhythm(id));return x&&x.mine?x.code:id}).join(" / ");
      parts.push(o.prog);if(o.hand!=="right")parts.push("LH "+lab(o.lpat));if(o.hand!=="left")parts.push("RH "+lab(o.rpat));parts.push("rhythm "+lab(o.rhythms));if(o.blend)parts.push("blended");if(o.sync&&o.hand==="both")parts.push("hands share the rhythm");return parts.join(" · ")}
    parts.push(lengths(o.lengths)+" notes");
    if(o.cat==="single")parts.push("jumps up to "+IVS[o.jump].replace(/s$/,""));
    if(o.cat==="intervals")parts.push(o.ivs.map(i=>IVS[i]).join(" ")+(o.together?" together":" one after another"));
    if(o.cat==="chords"||o.cat==="inversions"||o.cat==="mixed")parts.push([...o.quals,o.sevenths?"7ths":"triads"].join(" "));
    if(o.cat==="inversions")parts.push(o.invs.map(i=>["root","1st inv","2nd inv","3rd inv"][i]).join(" "));
    if(o.cat==="progressions")parts.push(o.prog+(o.closest?" closest inversions":" root position"));
    if(o.extra&&(o.cat==="single"||o.cat==="intervals"||o.cat==="mixed"))parts.push("extra sharps/flats");
    return parts.join(" · ");
  }
  /* what quick mode picked, by name, for the title */
  /* the matrix cell a quick exercise's accompaniment played, in words (pattern matrix labels) */
  function mxText(o){const M=MXG(),c=o.mx,L=(a,v)=>M.label(a,v),R=window.patternLib.rhythm(c.rhy);
    const bits=[L("fig",c.fig)+(c.start&&c.start!=="bottom"&&!["block","rolled","split","stride","octave","rootFifth"].includes(c.fig)?" from "+L("start",c.start):""),L("chord",c.chord),"start "+L("inv",c.inv),c.space!=="close"?L("space",c.space):"",
      c.move!=="stay"?L("move",c.move).replace(/ \(.*/,"")+" "+L("step",c.step):"",R?"in "+R.path[R.path.length-1]+" ("+R.code+")":""];
    return bits.filter(Boolean).join(", ")}
  function picked(o){const P=window.patternLib,nm=id=>{const p=P.note(id);return p?p.path[p.path.length-1]+" ("+p.code+")":id},rn=id=>{if(id==="values")return"your note values";const r=P.rhythm(id);return r?r.path[r.path.length-1]+" ("+r.code+")":id};
    const RN=["I","ii","iii","IV","V","vi","vii°"];return[o.allPick?"🎲 "+o.key+" major, "+o.beats+"/4, "+o.measures+" bars":null,o.chords?o.chords.slice(0,8).map(d=>RN[d]).join("–")+(o.chords.length>8?" …":""):o.prog,o.mx&&o.mxQuick&&o.mxQuick.side==="right"?"RH "+mxText(o):o.hand!=="left"?(o.melody?"RH melody"+(o.melodyFrom&&o.melodyFrom.length?" from "+o.melodyFrom.join(" + "):" (new)")+(o.melodyFrom&&o.melodyFrom.length===((o.chords||[]).length>8?2:1)?"":" in "+o.rhythms.map(rn).join(" + ")):"RH "+o.rpat.map(nm).join(" + ")+" in "+o.rhythms.map(rn).join(" + ")):null,o.mx&&o.mxQuick&&o.mxQuick.side==="left"?"LH "+mxText(o):o.hand!=="right"?(o.lblock&&!(o.lpat||[]).every(isBlock)?"LH block chords":"LH "+o.lpat.map(nm).join(" + ")+" in "+(o.lrhythms||o.rhythms).map(rn).join(" + ")):null,o.sync&&o.hand==="both"&&!o.mxQuick?"same rhythm in both hands":null,o.mxGap?"gap: "+o.mxGap:null,o.song?"form "+FORMS[Math.max(1,Math.min(4,Math.round(o.measures/4)))].map(f=>f[0].toUpperCase()+(f.endsWith("!")&&f[0]==="a"&&o.measures>4?"′":"")).join(" "):null].filter(Boolean).join(" · ")}
  function chordShapes(o,r,invs,only){
    const [lo,hi]=r,out=[];
    for(let root=lo-7;root<=hi;root++){const deg=degree(o.key,root);if(only!==undefined?deg!==only:!o.quals.includes(QUAL[deg]))continue;
      for(const k of invs){const tones=(o.sevenths?[0,2,4,6]:[0,2,4]).map(x=>root+x);if(k>=tones.length)continue;for(let i=0;i<k;i++)tones[i]+=7;tones.sort((a,b)=>a-b);
        if(tones[0]>=lo&&tones[tones.length-1]<=hi)out.push({tones,inv:k,deg})}}
    return out;
  }
  /* one hand's music: a list of measures, each a list of {d:[white-key numbers], len} */
  function hand(o,r,rhythm){
    const [lo,hi]=r;if(hi-lo<1)throw Error("Each hand needs a range of at least two notes.");
    let prev=lo+Math.floor((hi-lo)/2),pending=null,lastShape=null,step=0;
    const near=(list,key)=>{const s=[...list].sort((a,b)=>Math.abs(key(a)-prev)-Math.abs(key(b)-prev));return pick(s.slice(0,Math.max(3,Math.ceil(s.length/2))))};
    const single=()=>{const c=range(Math.max(lo,prev-o.jump),Math.min(hi,prev+o.jump)).filter(d=>d!==prev);prev=pick(c);return[prev]};
    const interval=together=>{if(pending){const p=pending;pending=null;prev=p[0];return p}
      const sizes=o.ivs.filter(i=>i<=hi-lo);if(!sizes.length)throw Error("Those intervals don't fit in that range. Widen the range or choose smaller intervals.");
      const i=pick(sizes),low=near(range(lo,hi-i),x=>x);prev=low;if(together)return[low,low+i];const up=Math.random()<.5;pending=[up?low+i:low];return[up?low:low+i]};
    const chord=invs=>{const c=chordShapes(o,r,invs);if(!c.length)throw Error("No chords of that kind fit in that range. Widen the range.");
      const fresh=c.filter(x=>!lastShape||x.tones.join()!==lastShape),s=near(fresh.length?fresh:c,x=>x.tones[0]);lastShape=s.tones.join();prev=s.tones[0];return s.tones};
    return rhythm.map((bar,m)=>{
      const kind=o.cat==="mixed"?pick(["single","intervals","chords"]):o.cat;pending=null;
      let fixed=null;
      if(kind==="progressions"){const deg=PROGS[o.prog][m%PROGS[o.prog].length],c=chordShapes(o,r,o.closest?range(0,o.sevenths?3:2):[0],deg);
        if(!c.length)throw Error("The "+o.prog+" progression doesn't fit in that range. Widen it or use closest inversions.");
        const from=lastShape?lastShape.split(",").map(Number):null,cost=s=>from?s.tones.reduce((t,d,i)=>t+Math.abs(d-from[i]),0):Math.abs(s.tones[0]-prev)+s.inv;
        fixed=c.sort((a,b)=>cost(a)-cost(b))[0].tones;lastShape=fixed.join()}
      return bar.map(len=>({len,d:fixed||(kind==="single"?single():kind==="intervals"?interval(o.cat==="mixed"||o.together):kind==="inversions"?chord(o.invs):chord([0]))}));
    });
  }
  /* Patterns category: rhythm cells fill each measure, and note patterns flow through them, across bar lines.
     Each note pattern is placed on the root of the chord in force when it starts. */
  /* note values ticked to practice: o.values = {lens:[lengths in eighths], rests:bool}; none means every value.
     compose() fills a stretch with them at random (triplets come three at a time), or gives null if they can't. */
  const near3=(a,b)=>Math.abs(a-b)<1e-6;
  const valOK=(o,len,rest)=>!o.values||(rest?o.values.rests:o.values.lens.some(v=>near3(v,len)));
  function compose(o,n,{rests=false,notes=true,restWeight=.25}={}){
    const T=6,goal=Math.round(n*T),lens=o.values?o.values.lens:[8,6,4,3,2,1.5,1,.5],units=[];
    if(notes)for(const l of lens){if(near3(l,2/3))units.push({t:12,items:[2/3,2/3,2/3]});else if(near3(l,4/3))units.push({t:24,items:[4/3,4/3,4/3]});else units.push({t:Math.round(l*T),items:[l]})}
    if(rests)for(const l of[8,6,4,2,1,.5])units.push({t:Math.round(l*T),items:[l],rest:true});
    const ok=[];ok[goal]=true;for(let t=goal-1;t>=0;t--)ok[t]=units.some(u=>t+u.t<=goal&&ok[t+u.t]);
    if(!ok[0])return null;
    const out=[];let t=0;while(t<goal){let c=units.filter(u=>t+u.t<=goal&&ok[t+u.t]);if(!notes)c=[c.sort((a,b)=>b.t-a.t)[0]];const w=c.map(u=>u.rest?restWeight:1),sum=w.reduce((a,b)=>a+b,0);let r=Math.random()*sum,u=c[c.length-1];
      for(let i=0;i<c.length;i++){r-=w[i];if(r<=0){u=c[i];break}}
      for(const l of u.items)out.push({len:l,rest:!!u.rest});t+=u.t}
    return out}
  /* the last bar of a phrase: a long held note, then a breath (a rest) if the phrase ends open */
  function cadenceBar(o,m,end){
    const full=o.beats*2,plain=(o.values?o.values.lens:[8,6,4,2]).filter(l=>!near3(l,2/3)&&!near3(l,4/3)).sort((a,b)=>b-a);
    const want=end?full:full-2,first=plain.find(l=>l<=want+1e-6)??plain.find(l=>l<=full+1e-6);
    const ev=[];let at=0;const add=(len,rest)=>{ev.push(rest?{m,at,len,rest:true,r:"cadence"}:{m,at,len,cad:1,r:"cadence"});at+=len};
    if(first===undefined){for(const x of compose(o,full)||[{len:full}])add(x.len,false);return ev}
    add(first,false);const rem=full-first;if(rem<1e-6)return ev;
    const canRest=!o.values||o.values.rests,c=canRest?(compose(o,rem,{rests:true,notes:false})||compose(o,rem,{rests:true})):compose(o,rem);
    if(!c&&o.values)throw Error("The ticked note values can't fill a "+o.beats+"/4 bar. Tick one more, such as quarter notes or rests.");
    for(const x of c||[{len:rem,rest:true}])add(x.len,x.rest);return ev}
  function rhythmEvents(o,list=o.rhythms){
    const full=o.beats*2,P=window.patternLib,events=[];
    const cells=list.filter(code=>code!=="values").map(code=>{const c=P.parseRhythm((P.rhythm(code)||{code}).code);return{code,c,len:c.reduce((t,x)=>t+x.len,0)}})
      .filter(x=>{const r=P.rhythm(x.code);return(r?P.fitsTime(r,o.beats):x.len<=full)&&x.c.every(c=>valOK(o,c.len,c.rest))});
    /* no rhythm uses only the ticked note values: each bar is made from those values */
    if(!cells.length&&o.values){for(let m=0;m<o.measures;m++){let at=0;const c=compose(o,full,{rests:o.values.rests});
      if(!c)throw Error("The ticked note values can't fill a "+o.beats+"/4 bar. Tick one more, such as quarter or half notes.");
      for(const x of c){events.push({m,at,len:x.len,rest:x.rest,r:"values"});at+=x.len}}return events}
    if(!cells.length)throw Error("None of the chosen rhythms fit a "+o.beats+"/4 bar. Choose one of the rhythms shown for "+o.beats+"/4.");
    /* positions are counted in whole ticks, six to an eighth, so triplets add up exactly */
    const T=6,tk=v=>Math.round(v*T),bar=tk(full);
    for(let m=0;m<o.measures;m++){let at=0;
      while(at<bar){const fits=cells.filter(x=>tk(x.len)<=bar-at);
        if(fits.length){const x=pick(fits);for(const c of x.c){events.push({m,at:at/T,len:c.len,rest:c.rest,r:x.code});at+=tk(c.len)}}
        else{const c=o.values&&compose(o,(bar-at)/T,{rests:o.values.rests});
          if(c){for(const x of c){events.push({m,at:at/T,len:x.len,rest:x.rest,r:"fill"});at+=tk(x.len)}}
          else if(o.values)throw Error("The ticked note values can't fill a "+o.beats+"/4 bar. Tick one more, such as quarter notes or rests.");
          else{const l=bar-at>=2*T?2:1;events.push({m,at:at/T,len:l,rest:false,r:"fill"});at+=l*T}}}}
    return events;
  }
  /* Blending makes a new figure from the chosen motifs: half of one joined to half of another, one played backwards,
     one turned upside down, or one moved to start on another chord tone. Every note remembers the motif it came from. */
  const BLENDS={join:"joined",reverse:"backwards",invert:"upside down",shift:"moved up"};
  function figure(o,pats){
    const a=pick(pats),own=p=>p.steps.map(n=>({n,src:p.code}));
    const ops=Object.keys(BLENDS).filter(k=>(k!=="join"||pats.length>1)&&(k==="shift"||a.steps.length>1));
    if(!o.blend||Math.random()<.4||!ops.length)return{steps:own(a),v:""};
    const op=pick(ops);let steps;
    if(op==="join"){const b=pick(pats.filter(x=>x!==a));steps=[...own(a).slice(0,Math.ceil(a.steps.length/2)),...own(b).slice(Math.floor(b.steps.length/2))]}
    else if(op==="reverse")steps=own(a).reverse();
    else if(op==="invert"){const pivot=a.steps[0][0].step;steps=own(a).map(x=>({...x,n:x.n.map(t=>({...t,step:2*pivot-t.step}))}))}
    else{const by=pick([2,4]);steps=own(a).map(x=>({...x,n:x.n.map(t=>({...t,step:t.step+by}))}))}
    return{steps,v:op};
  }
  function patterned(o,r,codes,template,codesB){
    const [lo,hi]=r,P=window.patternLib,events=template.map(e=>({...e}));
    /* settings and saved notes name patterns by id; the steps come from the pattern's current code */
    const parsed=list=>list.map(code=>({code,steps:P.stepsOf(P.note(code)||{code})})),pats=parsed(codes),patsB=codesB&&codesB.length?parsed(codesB):pats;
    let cur=null,si=0,prev=lo+Math.floor((hi-lo)/2),inst=0,motif=null,recover=0,last=null;
    /* in a piece (song), e.start marks where a figure begins afresh: "motif" states the idea, "again" repeats it on the
       chord in force, "new" brings a fresh one; e.b uses the B section's patterns. Cadence notes (e.cad) are written later. */
    for(const e of events){if(e.rest||e.cad)continue;
      /* a figure is placed on the root of the chord in force. With barAligned it moves to the new chord at each bar line
         (carrying on from where it was), so every note is heard over the chord it was built on */
      const newFig=!cur||si>=cur.steps.length||!!e.start,newBar=o.barAligned&&cur&&e.m!==cur.m;
      if(newFig||newBar){/* in a piece, a figure that ends inside the bar plays again (fragments repeat, as in a sentence's continuation) */
        const f=!newFig?cur:o.song&&!e.start&&cur?{steps:cur.steps,v:cur.v}:e.start==="again"&&motif?motif:e.start==="frag"&&motif?{steps:motif.steps.slice(0,Math.ceil(motif.steps.length/2)),v:motif.v}:figure(o,e.b?patsB:pats);if(e.start==="motif")motif=f;
        const reach=P.reach(f.steps.map(x=>x.n)),deg=chordAt(o,e.m);
        /* prefer a root where the whole figure fits the range; otherwise the one that goes outside it least */
        const over=d=>Math.max(0,lo-(d+reach[0]))+Math.max(0,d+reach[1]-hi);
        const roots=range(lo-reach[1]-7,hi-reach[0]+7).filter(d=>degree(o.key,d)===deg&&d+reach[0]>=5&&d+reach[1]<=56);
        if(!roots.length)throw Error("A pattern doesn't fit on the keyboard. Choose a range nearer the middle.");
        /* melody rules: after a leap bigger than a 4th, turn back the other way; e.rise climbs toward the phrase's high point */
        /* and the figure's first note within reach of the note just played, so the hand isn't stretched across octaves */
        const f0=f.steps[0].n.map(t=>t.step),gap=d=>last===null?0:Math.min(...f0.map(s=>Math.abs(d+s-last)));
        const want=e.rise?1:recover,cost=d=>Math.abs(d-prev)+(want&&d!==prev&&Math.sign(d-prev)!==want?4:0)+(gap(d)>7?20:gap(d)>4?2:0);
        const root=roots.sort((a,b)=>over(a)-over(b)||cost(a)-cost(b))[0];recover=Math.abs(root-prev)>3?-Math.sign(root-prev):0;
        if(newFig){cur={...f,root,m:e.m};si=0;inst++}else cur={...cur,root,m:e.m};prev=root}
      /* a sharp or flat is counted from the chord root's own major scale, so b7 is always a minor 7th above the root */
      const x=cur.steps[si++],st=x.n,rootPc=BASE[cur.root%7]+keyAlter(o.key,cur.root);e.d=st.map(n=>cur.root+n.step);
      e.alt=st.map((n,k)=>n.alter||n.fixed?((rootPc+BASE[((n.step%7)+7)%7]+n.alter-BASE[e.d[k]%7])%12+18)%12-6:null);e.p=x.src;e.v=cur.v;e.i=inst;last=e.d[0]}
    return range(0,o.measures-1).map(m=>events.filter(e=>e.m===m));
  }
  const chordAt=(o,m)=>o.chords?o.chords[m]:PROGS[o.prog][m%PROGS[o.prog].length];
  /* A piece (quick mode): 4-bar phrases. 8 bars are a question and an answer (A A'), 16 bars A A' B A'.
     A phrase that ends open finishes on V (a half cadence); the answer ends V to I. A 12-bar blues keeps its own chords. */
  const FORMS={1:["a!"],2:["a","a!"],3:["a","a!","a!"],4:["a","a!","b","a!"]};
  function songPlan(o){
    const n=Math.max(1,Math.min(4,Math.round(o.measures/4))),form=FORMS[n],base=PROGS[o.prog],blues=base.length===12;
    const chords=range(0,o.measures-1).map(m=>base[m%base.length]);
    form.forEach((f,p)=>{const s=p*4;if(s+3>=o.measures)return;
      if(blues){if(p===form.length-1)chords[s+3]=0;return}
      if(f.endsWith("!")){chords[s+2]=4;chords[s+3]=0}else{chords[s+3]=4;if(chords[s+2]===4)chords[s+2]=3}});
    return{form,chords};
  }
  /* rhythms for a piece: the right hand repeats bar 1's rhythm in bar 2 and varies it in bar 3; the left hand keeps one
     groove. Each phrase ends with a long note (and a breath when the phrase ends open). Repeated phrases reuse the rhythm. */
  function songRhythm(o,plan,lists,groove,shared){
    const full=o.beats*2,one=list=>rhythmEvents({...o,measures:1},list),tmpl={},out=[];
    plan.form.forEach((f,p)=>{const L=f[0],s=p*4;
      if(!tmpl[L]){if(shared)tmpl[L]=shared[L];else{const b1=one(lists[L]);tmpl[L]=[b1,b1,groove?b1:one(lists[L])]}}
      tmpl[L].forEach((bar,k)=>{let first=true;for(const e of bar){const x={...e,m:s+k,b:L==="b"};
        if(first&&!e.rest){x.start=k===0?"motif":groove||k===1?"again":"frag";first=false}if(!groove&&k===2)x.rise=true;out.push(x)}});
      const end=f.endsWith("!");
      out.push(...cadenceBar(o,s+3,end))});
    return{events:out,tmpl};
  }
  /* after the figures are placed: a repeated phrase plays the same notes wherever its chords are the same, and each
     phrase's last bar holds a chord tone (the right hand moves to the nearest one, the left hand plays root and fifth) */
  function finishSong(o,plan,bars,r,lh){
    const [lo,hi]=r,firstOf={};
    plan.form.forEach((f,p)=>{const L=f[0],s=p*4;
      if(firstOf[L]===undefined)firstOf[L]=s;
      else for(let k=0;k<3;k++){const a=bars[firstOf[L]+k],b=bars[s+k];if(!a||!b||plan.chords[firstOf[L]+k]!==plan.chords[s+k]||a.length!==b.length)continue;
        b.forEach((e,i)=>{if(!e.rest){e.d=a[i].d;e.alt=a[i].alt;e.p=a[i].p;e.v=a[i].v;e.i=a[i].i}})}});
    let prev=lo+Math.floor((hi-lo)/2);
    bars.forEach((bar,m)=>{for(const e of bar){if(e.rest)continue;
      if(e.cad){const deg=plan.chords[m],tones=range(lo-2,hi+2).filter(d=>[0,2,4].includes((degree(o.key,d)-deg+7)%7));
        if(lh){const roots=range(lo-3,hi).filter(d=>degree(o.key,d)===deg&&d+4<=hi+2);const root=(roots.length?roots:[prev]).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev))[0];e.d=[root,root+4]}
        else{const want=deg===0&&plan.form.length&&m===bars.length-1?tones.filter(d=>degree(o.key,d)===0):tones,c=(want.length?want:tones).filter(d=>d>=lo&&d<=hi);
          /* the phrase settles: the nearest chord tone, stepping down rather than up, except a leading tone rises to the tonic */
          const lead=degree(o.key,prev)===6,cost=d=>Math.abs(d-prev)+(d>prev&&!lead?.5:0);e.d=[(c.length?c:tones).sort((a,b)=>cost(a)-cost(b))[0]]}
        e.alt=e.d.map(()=>null)}
      if(e.d)prev=e.d[0]}});
    return bars;
  }
  /* A melody for the right hand (quick mode). Each phrase states an idea in bar 1, borrowed from a real tune (see
     phrases.js and the Music library) or made up; bar 2 repeats it on the next chord; bar 3 builds toward the phrase's
     high point (the first half of the idea, twice, a step higher the second time); bar 4 settles on the cadence.
     Made-up notes put chord tones on the strong beats and move by step between them (passing and neighbour notes),
     turn back after a leap, and in jazz and blues add chromatic approach notes and blue notes. */
  const PCW=[0,2,4,5,7,9,11],midiAt=(d,a)=>(Math.floor(d/7)+1)*12+PCW[((d%7)+7)%7]+a;
  const PLAYABLE=[.5,1,1.5,2,3,4,6,8,1/3,2/3,4/3];
  function motifFits(x,o){const ns=x.notes.filter(n=>!n.rest),lens=x.notes.map(n=>n.len),full=o.beats*2;
    if(x.beats!==o.beats||ns.length<2||Math.abs(lens.reduce((a,b)=>a+b,0)-full)>1e-6)return false;
    if(o.style&&x.genres&&!x.genres.includes(o.style))return false;
    if(!lens.every(l=>PLAYABLE.some(v=>near(v,l))))return false;
    if(!x.notes.every(n=>valOK(o,n.len,!!n.rest)))return false;
    const ok=o.diff===1?[1,2,4,6,8]:o.diff===2?[1,2,3,4,6,8]:PLAYABLE;if(!lens.every(l=>ok.some(v=>near(v,l))))return false;
    const leaps=ns.slice(1).map((n,i)=>Math.abs(n.pos-ns[i].pos));return Math.max(...leaps)<=(o.diff===1?4:o.diff===2?5:7)}
  function melodyBars(o,plan,r){
    const [lo,hi]=r,full=o.beats*2,M=o.mel||{},leapP=M.leap??.25,mid=Math.round(lo+(hi-lo)*.4),top=Math.round(lo+(hi-lo)*.85);
    const chordTone=(d,m)=>[0,2,4].includes(((degree(o.key,d)-plan.chords[m])%7+7)%7);
    const target=(k,f)=>k>=3?mid:Math.round(mid+(top-mid)*Math.sin(Math.PI/2*Math.min(1,(k+f)/2.5)));
    const one=list=>rhythmEvents({...o,measures:1},list).map(e=>({at:e.at,len:e.len,rest:e.rest}));
    const strongAt=at=>near(at,0)||(o.beats===4&&near(at,4));
    const alterOf=(d,rel)=>rel?keyAlter(o.key,d)+rel:null;
    let prev=mid;const used=[];
    /* notes as scale steps from a root -> this bar, on the copy of its chord root that keeps them in range near the line */
    function place(notes,m,k,lift=0){
      const roots=range(lo-16,hi+2).filter(d=>degree(o.key,d)===plan.chords[m]),pos=notes.filter(n=>!n.rest).map(n=>n.pos+lift);
      const t=target(k,.3),cost=d=>{const ps=pos.map(x=>x+d);return 10*ps.reduce((a,x)=>a+Math.max(0,lo-x)+Math.max(0,x-hi),0)+Math.abs(ps[0]-prev)+.5*Math.abs(ps.reduce((a,b)=>a+b,0)/ps.length-t)};
      const root=roots.sort((a,b)=>cost(a)-cost(b))[0];let at=0;
      const ev=notes.map(n=>{const e={m,at,len:n.len,rest:!!n.rest};at+=n.len;if(!n.rest){const d=root+n.pos+lift;e.d=[d];e.alt=[alterOf(d,n.alt)];prev=d}return e});
      return{ev,root}}
    /* made-up notes over a rhythm: chord tones on strong beats (and on long notes), steps in between */
    function invent(rhythm,m,k){
      const ev=rhythm.map(e=>({...e,m})),ns=ev.filter(e=>!e.rest);if(!ns.length)return{ev,root:prev};
      let strong=ns.map((e,i)=>strongAt(e.at)||e.len>=4?i:-1).filter(i=>i>=0);if(!strong.length)strong=[0];
      const pitch=[],alt=[];let p=prev,turn=0;
      for(const i of strong){const t=target(k,ns[i].at/full),c=range(lo,hi).filter(d=>chordTone(d,m));
        const cost=d=>.8*Math.abs(d-p)+.6*Math.abs(d-t)+(Math.abs(d-p)>4?6:0)+(d===p?.7:0)+(turn&&d!==p&&Math.sign(d-p)!==turn?3:0)+Math.random()*1.2;
        const d=c.sort((a,b)=>cost(a)-cost(b))[0];turn=Math.abs(d-p)>3?-Math.sign(d-p):0;p=d;pitch[i]=d}
      let cur=prev;
      ns.forEach((e,j)=>{if(pitch[j]!==undefined){cur=pitch[j];return}
        let nx=strong.find(i=>i>j);const goal=nx!==undefined?pitch[nx]:target(k+1,0),left=(nx!==undefined?nx:ns.length)-j,gap=goal-cur;
        let step=gap===0?(Math.random()<.5?1:-1):Math.abs(gap)<=left?Math.sign(gap):Math.sign(gap)*2;
        if(Math.random()<leapP*.4&&Math.abs(gap)>2)step=Math.sign(gap)*2;
        cur=Math.max(lo,Math.min(hi,cur+step));pitch[j]=cur});
      /* style colour: a chromatic note leading into a strong beat (jazz), a bent third (blues) */
      ns.forEach((e,j)=>{alt[j]=null;const nx=j+1<ns.length&&strong.includes(j+1)?pitch[j+1]:null;
        if(o.style==="jazz"&&nx!==null&&!strong.includes(j)&&Math.random()<.3){const d=nx-1,want=midiAt(nx,keyAlter(o.key,nx))-1,a=want-midiAt(d,0);if(Math.abs(a)<=1){pitch[j]=d;alt[j]=a}}
        if(o.style==="blues"&&!strong.includes(j)&&degree(o.key,pitch[j])===2&&Math.random()<.5)alt[j]=keyAlter(o.key,pitch[j])-1});
      ns.forEach((e,j)=>{e.d=[pitch[j]];e.alt=[alt[j]]});prev=pitch[ns.length-1];
      let root=pitch[0];while(degree(o.key,root)!==plan.chords[m])root--;return{ev,root}}
    const rel=(ev,root)=>ev.map(e=>e.rest?{rest:true,len:e.len}:{pos:e.d[0]-root,len:e.len,alt:e.alt[0]===null?0:e.alt[0]-keyAlter(o.key,e.d[0])});
    /* the B section borrows a different idea; ratings lean the choice toward ideas you liked */
    const PB=typeof phraseBank!=="undefined"?phraseBank:null,pool=PB?PB.motifs().filter(x=>motifFits(x,o)):[];
    /* a tune is picked first, then one of its bars, so a long piece doesn't crowd out the short ones */
    const tuneOf=x=>x.id.split(":").slice(0,-1).join(":"),wt=id=>M.weight?M.weight(id):1;
    const wpick=(l,w)=>{const sum=w.reduce((a,b)=>a+b,0);let t=Math.random()*sum;for(let i=0;i<l.length;i++){t-=w[i];if(t<=0)return l[i]}return l[l.length-1]};
    const choose=avoid=>{if(!pool.length||Math.random()>(M.borrow??.6))return null;const l=pool.filter(x=>!avoid.includes(x.id)),c=l.length?l:pool;
      const tunes=[...new Set(c.map(tuneOf))],tune=wpick(tunes,tunes.map(t=>wt("tune:"+t)*(o.style&&t.startsWith("lib:")?.5:1))),bars=c.filter(x=>tuneOf(x)===tune);
      return wpick(bars,bars.map(x=>wt("motif:"+x.id)))};
    const mat={},bars=range(0,o.measures-1).map(()=>[]),tmpl={};
    plan.form.forEach((f,p)=>{const L=f[0],s=p*4,list=L==="b"?(o.rhythmsB||o.rhythms):o.rhythms;if(s>=o.measures)return;
      if(!mat[L]){const x=choose(Object.values(mat).map(v=>v.motif&&v.motif.id));mat[L]={motif:x,r1:x?null:one(list),r3:one(list)};if(x)used.push(x)}
      const M1=mat[L];
      const b1=M1.motif?place(M1.motif.notes,s,0):invent(M1.r1,s,0);
      /* bar 1 as steps from its chord's root, so it can be repeated on another chord */
      const idea=rel(b1.ev,b1.root);if(!M1.idea)M1.idea=idea;
      const b2=place(M1.idea,s+1,1);
      let half=0,cut=-1;M1.idea.forEach((n,i)=>{if(cut<0){half+=n.len;if(near(half,full/2))cut=i}});
      const b3=cut>=0?(()=>{const frag=M1.idea.slice(0,cut+1),a=place(frag,s+2,2),b=place(frag,s+2,2,1);b.ev.forEach(e=>e.at+=full/2);return{ev:[...a.ev,...b.ev]}})():invent(M1.r3,s+2,2);
      const end=f.endsWith("!");
      const b4=cadenceBar(o,s+3,end);
      [b1.ev,b2.ev,b3.ev,b4].forEach((ev,k)=>{if(s+k<o.measures)bars[s+k]=ev});
      if(!tmpl[L])tmpl[L]=[b1.ev,b2.ev,b3.ev].map(ev=>ev.map(e=>({at:e.at,len:e.len,rest:e.rest,r:"melody"})))});
    return{bars,tmpl,used}}
  /* AI melody (ai.js): the model's notes for bars 2 and 3 of each phrase are tidied to fit the exercise. They are
     snapped to the difficulty's note lengths, put in the key (jazz and blues may keep a chromatic note), moved into the
     hand's range, given chord tones on the strong beats, and kept within the difficulty's largest leap.
     Bar 1 (the idea it continued) and bar 4 (the cadence) stay as they were. */
  function aiBars(o,bars,ai){
    const full=o.beats*2,[lo,hi]=o.right,grid=o.diff>=3?.5:1,form=FORMS[Math.max(1,Math.min(4,Math.round(o.measures/4)))];
    const lens=(o.diff===1?[8,6,4,2,1]:o.diff===2?[8,6,4,3,2,1]:[8,6,4,3,2,1.5,1,.5]).filter(l=>l<=full&&valOK(o,l,false)),rests=[8,6,4,2,1,.5].filter(l=>l<=full&&(full===6||l!==6));
    const maxLeap=o.diff===1?4:o.diff===2?5:7,keep=o.style==="jazz"||o.style==="blues";
    const chordTone=(d,m)=>[0,2,4].includes(((degree(o.key,d)-o.chords[m])%7+7)%7);
    const toD=midi=>{const c=Math.round((midi/12-1)*7);let best=null;
      for(let d=c-3;d<=c+3;d++){const k=midiAt(d,keyAlter(o.key,d));if(k===midi)return{d,alt:null};if(!best||Math.abs(k-midi)<Math.abs(best.k-midi)||(Math.abs(k-midi)===Math.abs(best.k-midi)&&k<best.k))best={d,k}}
      if(keep)for(let d=c-3;d<=c+3;d++){const a=midi-midiAt(d,0);if(Math.abs(a)<=1&&a!==keyAlter(o.key,d))return{d,alt:a}}
      return{d:best.d,alt:null}};
    const out=bars.map(b=>b.map(e=>({...e,d:e.d&&[...e.d],alt:e.alt&&[...e.alt]})));
    const last=m=>{for(let i=m;i>=0;i--){const n=out[i].filter(e=>!e.rest&&e.d);if(n.length)return n[n.length-1].d[0]}return Math.round((lo+hi)/2)};
    /* a gap is a rest; with rests not ticked, the last note is played again in the ticked values */
    const fill=(n,at,m,list,d=null)=>{const ev=[];
      if(o.values&&n>1e-6){const c=compose(o,n,{rests:o.values.rests,notes:!o.values.rests})||compose(o,n,{rests:o.values.rests});
        if(c){for(const x of c){ev.push(x.rest||d===null?{m,at,len:x.len,rest:true}:{m,at,len:x.len,rest:false,d:[d],alt:[null]});at+=x.len}return ev}}
      while(n>1e-6){const r=list.find(l=>l<=n+1e-6)||n;ev.push({m,at,len:r,rest:true});at+=r;n-=r}return ev};
    function bar(notes,m){
      const steps=o.beats*4,ns=notes.map(n=>({...n,at:Math.round(n.start*.5/grid)*grid})).filter(n=>n.at>=0&&n.at<full-1e-6).sort((a,b)=>a.at-b.at);
      const on=[];for(const n of ns)if(!on.length||on[on.length-1].at<n.at-1e-6)on.push(n);
      if(!on.length)return null;
      let prev=last(m-1);
      /* the whole bar moves by octaves to sit in the range, near the line so far */
      const shift=[-24,-12,0,12,24].map(k=>({k,c:on.reduce((t,n)=>{const d=toD(n.pitch+k).d;return t+10*(Math.max(0,lo-d)+Math.max(0,d-hi))},0)+Math.abs(toD(on[0].pitch+k).d-prev)})).sort((a,b)=>a.c-b.c)[0].k;
      const ev=fill(on[0].at,0,m,rests,o.values&&!o.values.rests?prev:null);
      on.forEach((n,i)=>{const at=n.at,ioi=(i+1<on.length?on[i+1].at:full)-at,len=lens.find(l=>l<=ioi+1e-6);if(!len){ev.push(...fill(ioi,at,m,rests,o.values&&!o.values.rests?prev:null));return}
        let {d,alt}=toD(n.pitch+shift);
        if(near(at,0)||(o.beats===4&&near(at,4))||len>=4){if(!chordTone(d,m)||alt!==null){const c=range(lo,hi).filter(x=>chordTone(x,m)).sort((a,b)=>Math.abs(a-d)-Math.abs(b-d));d=c[0];alt=null}}
        while(Math.abs(d-prev)>maxLeap)d+=d>prev?-7:7;
        while(d<lo)d+=7;while(d>hi)d-=7;
        ev.push({m,at,len,rest:false,d:[d],alt:[alt]});prev=d;if(ioi-len>1e-6)ev.push(...fill(ioi-len,at+len,m,rests,d))});
      return ev}
    const first={};
    form.forEach((f,p)=>{const L=f[0],s=p*4;if(s+2>=o.measures||!ai[L])return;
      for(const k of[1,2]){const m=s+k;
        if(first[L]!==undefined&&o.chords[first[L]+k]===o.chords[m]){out[m]=out[first[L]+k].map(e=>({...e,m,d:e.d&&[...e.d],alt:e.alt&&[...e.alt]}));continue}
        const steps=o.beats*4,b=bar(ai[L].filter(n=>n.start>=(k-1)*steps&&n.start<k*steps).map(n=>({...n,start:n.start-(k-1)*steps})),m);if(b)out[m]=b}
      if(first[L]===undefined)first[L]=s});
    return out}
  /* for the AI: a bar of the melody as sixteenth steps, and chord names for the model */
  function seedNotes(o,ev){return ev.filter(e=>!e.rest&&e.d).map(e=>({pitch:midiAt(e.d[0],e.alt&&e.alt[0]!==null?e.alt[0]:keyAlter(o.key,e.d[0])),start:Math.round(e.at*2),end:Math.round((e.at+e.len)*2)}))}
  function chordName(o,deg){const root=tonicStep(o.key)+deg,d=28+root,pc=midiAt(d,keyAlter(o.key,d))%12;
    return["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"][pc]+["","m","m","","","m","dim"][deg]}
  /* eighths come in pairs, sixteenths in one-beat groups and triplet eighths three to a beat, so beats stay whole */
  const GROUPS={1:[[1,1]],s:[[.5,.5,.5,.5],[1,.5,.5],[.5,.5,1]],t:[[2/3,2/3,2/3]]};
  function bars(o){
    const full=o.beats*2,allowed=o.lengths.map(l=>l===8&&full===6?6:l);
    return range(1,o.measures).map(()=>{const out=[];let left=full;
      while(left>0){const fits=allowed.filter(l=>GROUPS[l]?left>=2:l<=left);
        if(!fits.length){const f=left>=2?2:1;out.push(f);left-=f;continue}
        const l=pick(fits);if(GROUPS[l]){out.push(...pick(GROUPS[l]));left-=2}else{out.push(l);left-=l}}
      return out});
  }
  /* notes from the two hands sounding together a semitone (or a minor 9th) apart */
  function clashes(score){let n=0;
    for(const m of score.measures){const r=m.notes.filter(x=>x.staff===1),l=m.notes.filter(x=>x.staff!==1);
      for(const a of r)for(const b of l)if(a.at<b.at+b.dur-1e-6&&b.at<a.at+a.dur-1e-6&&[1,11].includes(((a.midi-b.midi)%12+12)%12))n++}
    return n}
  /* with harmony set, a few versions are made and the one where the hands clash least is kept */
  function generate(o){
    if(!o.harmony||o.hand!=="both")return generateOnce(o);
    let best=null;for(let k=0;k<12;k++){const x=generateOnce(o),c=clashes(x.score);if(!best||c<best.c)best={x,c};if(!c)break}
    best.x.clashes=best.c;return best.x;
  }
  const isBlock=c=>{const p=window.patternLib&&window.patternLib.note(c);return!!(p&&p.path[0]==="Block chords")};
  function generateOnce(o){
    const pat=o.cat==="patterns";
    /* Pattern matrix (matrix.js): one cell of the matrix, its notes already placed; it's written out like the rest */
    let mx=null;if(o.cat==="matrix"){mx=window.patternMatrix.build(o);o=mx.opts}
    if(mx){}
    else if(pat){if(!(o.rhythms||[]).length)throw Error("Choose at least one rhythm.");
      if(o.hand!=="right"&&!(o.lpat||[]).length)throw Error("Choose at least one left-hand pattern.");
      if(o.hand!=="left"&&!(o.rpat||[]).length)throw Error("Choose at least one right-hand pattern.")}
    else if(!o.lengths.length)throw Error("Choose at least one note length.");
    if(o.cat==="intervals"&&!o.ivs.length)throw Error("Choose at least one interval.");
    if(["chords","inversions","mixed"].includes(o.cat)&&!o.quals.length)throw Error("Choose at least one chord type.");
    if(o.cat==="inversions"&&!o.invs.filter(i=>i<(o.sevenths?4:3)).length)throw Error("Choose at least one inversion.");
    const full=o.beats*2,rh=pat||mx?null:bars(o),lh=pat||mx?null:o.cat==="progressions"||o.cat==="chords"||o.cat==="inversions"?rh:bars(o);
    /* the left hand may have rhythms of its own (lrhythms); otherwise both hands draw from the same list */
    const shared=pat&&o.sync?rhythmEvents(o):null,rhy=list=>shared||rhythmEvents(o,list&&list.length?list:o.rhythms);
    /* a piece: phrases, cadences and a motif (quick mode) */
    const plan=pat&&o.song?songPlan(o):null;if(plan)o={...o,chords:plan.chords};
    /* the left hand may have note values of its own (lvalues) */
    const oL=o.lvalues!==undefined&&!o.sync?{...o,values:o.lvalues}:o;
    for(const v of[o.values,oL.values])if(v&&pat&&!compose({values:v},full,{rests:v.rests}))throw Error("The ticked note values can't fill a "+o.beats+"/4 bar. Tick one more, such as quarter notes"+(v.rests?"":" or rests")+".");
    const song=(side,r,codes,codesB,lists,groove,shared)=>{const oo=side===2?oL:o,x=songRhythm(oo,plan,lists,groove,shared);return{bars:finishSong(oo,plan,patterned(oo,r,codes,x.events,codesB),r,side===2),tmpl:x.tmpl}};
    let rSong=null;
    if(plan&&o.hand!=="left"&&o.fixedRH){const fx=o.fixedRH.map(b=>b.map(e=>({...e,d:e.d&&[...e.d],alt:e.alt&&[...e.alt]})));
      const tmpl={};plan.form.forEach((f,p)=>{if(!tmpl[f[0]])tmpl[f[0]]=[0,1,2].map(k=>(fx[p*4+k]||[]).map(e=>({at:e.at,len:e.len,rest:e.rest,r:"melody"})))});
      rSong={bars:finishSong(o,plan,fx,o.right,false),tmpl}}
    else if(plan&&o.hand!=="left"&&o.melody){const m=melodyBars(o,plan,o.right);rSong={bars:finishSong(o,plan,m.bars,o.right,false),tmpl:m.tmpl};o={...o,melodyFrom:m.used.map(x=>x.src),motifs:m.used.map(x=>x.id)}}
    else if(plan&&o.hand!=="left")rSong=song(1,o.right,o.rpat,o.rpatB,{a:o.rhythms,b:o.rhythmsB||o.rhythms},false);
    const lSong=plan&&o.hand!=="right"?song(2,o.left,o.lpat,null,{a:o.lrhythms||o.rhythms,b:o.lrhythms||o.rhythms},!o.sync,o.sync&&rSong?rSong.tmpl:null):null;
    /* quick mode on the pattern matrix: the hand left to the app plays a matrix cell over the piece's chords; each
       phrase's last bar holds that bar's chord (the notes of the bar within an octave of its lowest) */
    let mq=null;if(plan&&o.mxQuick&&MXG()){const sideN=o.mxQuick.side==="left"?2:1,full=o.beats*2;
      const progId=({"I–IV–V–I":"I-IV-V-I","I–V–vi–IV":"I-V-vi-IV","ii–V–I":"ii-V-I","I–vi–IV–V":"I-vi-IV-V","I–vi–ii–V":"I-vi-ii-V","iii–vi–ii–V":"iii-vi-ii-V","12-bar blues":"blues","I–IV–I–V":"I-IV-I-V","vi–IV–I–V":"vi-IV-I-V","I–ii–V–I":"I-ii-V-I"})[o.prog]||"one";
      const keyId=String(o.key).replace("♯","s").replace("♭","b");
      mq=MXG().quick({o:{cat:"matrix"},style:o.style,diff:o.diff,hand:sideN===2?"L":"R",beats:o.beats,key:keyId,prog:progId,rhy:o.mxQuick.rhy,lean:o.mxQuick.lean,measures:o.measures,degs:plan.chords});
      const bars=mq.parts[sideN];
      plan.form.forEach((f,p)=>{const m=p*4+3,bar=bars[m];if(!bar)return;const ns=bar.filter(e=>!e.rest&&e.d);if(!ns.length)return;
        const low=Math.min(...ns.flatMap(e=>e.d)),seen=new Map();for(const e of ns)e.d.forEach((d,i)=>{if(d<=low+6&&!seen.has(d))seen.set(d,e.alt?e.alt[i]:null)});
        const ds=[...seen.keys()].sort((a,b)=>a-b).slice(0,4),e0=ns[0],oo=sideN===2&&o.lvalues!==undefined&&!o.sync?{...o,values:o.lvalues}:o;
        bars[m]=cadenceBar(oo,m,f.endsWith("!")).map(c=>c.rest?{m,at:c.at,len:c.len,rest:true}:{...e0,at:c.at,len:c.len,d:[...ds],alt:ds.map(d=>seen.get(d)),roll:false,cad:true})});
      o={...o,mx:mq.cell,mxTag:MXG().tag(mq.cell),mxGap:mq.gap?mq.gap.title:null,linkUse:mq.opts.linkUse,swing:o.swing||mq.cell.feel==="swing"}}
    const parts=mx?mx.parts:plan?{1:mq&&o.mxQuick.side==="right"?mq.parts[1]:rSong&&rSong.bars,2:mq&&o.mxQuick.side==="left"?mq.parts[2]:lSong&&lSong.bars}:pat?{1:o.hand!=="left"?patterned(o,o.right,o.rpat,rhy()):null,2:o.hand!=="right"?patterned(o,o.left,o.lpat,rhy(o.lrhythms)):null}
      :{1:o.hand!=="left"?hand(o,o.right,rh):null,2:o.hand!=="right"?hand(o,o.left,lh):null};
    /* block chords (a hand set to "any block chords" or a block chord pattern, or the left hand under a melody the
       app wrote when it is left to the app): the bar's chord, three notes
       close together. Each bar starts on the voicing nearest the last chord, so the hand barely moves, and then
       moves within the chord with one of the usual inversion figures, so the block isn't simply repeated:
         hold      the same voicing (kept rare)
         rock      root position and the next inversion up, back and forth
         climb     up through the inversions (root position, first, second), or down when there's no room
         neighbor  the pedal six-four: the bass stays and the upper two notes step up and back (C E G, C F A, C E G)
         split     bass then chord ("oom-pah"): the root alone, low, then the other two notes above it
       The rhythm comes from the left hand's ticked note values: halves on easy and medium (or a half and a quarter
       in 3/4), quarters on hard; a whole-bar chord only when nothing else fits. A rhythm you chose for the hand is
       kept. Easy starts each bar in root position. Phrase endings keep their held chord. */
    const figs=new Set(),BT=["[1 3 5]","[3 5 8]","[5 8 10]"];
    const blockify=(bars,[lo,hi],oo,codes,fixedRhythm)=>{let prev=null;
      /* a chosen root-position or inversion pattern sets the voicing each bar starts from; jazz shells and rootless
         voicings are left as they are */
      const own=(codes||[]).length&&codes.every(c=>BT.includes(c));
      const vals=o.sync?o.values:oo.values,ok=l=>!vals||vals.lens.some(x=>near3(x,l)),full=o.beats*2;
      const sh1=(o.beats===3?(o.diff===3?[[2,2,2],[4,2]]:[[4,2],[2,4]]):(o.diff===3?[[2,2,2,2],[4,2,2]]:[[4,4],[4,2,2],[2,2,4]])).filter(sh=>sh.every(ok)),shapes=sh1.length?sh1:[[full]].filter(sh=>sh.every(ok));
      const up=v=>[v[1],v[2],v[0]+7],down=v=>[v[2]-7,v[0],v[1]],fits=v=>v[0]>=lo-2&&v[2]<=hi+2;
      const FIG={hold:.5,rock:3,climb:3,neighbor:3,split:3};
      bars.forEach((bar,m)=>{const deg=o.chords[m],ct=d=>[0,2,4].includes(((degree(o.key,d)-deg)%7+7)%7),root=d=>((degree(o.key,d)-deg)%7+7)%7===0;
        const opts=range(lo,hi).filter(ct).map(d=>{const v=[d];for(let x=d+1;v.length<3&&x<=d+7;x++)if(ct(x))v.push(x);return v})
          .filter(v=>v[2]<=hi&&(o.diff!==1||root(v[0])));
        const pool=opts.length?opts:range(lo-3,hi).filter(d=>ct(d)&&root(d)).map(d=>[d,d+2,d+4]);if(!pool.length)return;
        const mid=prev?prev.reduce((a,b)=>a+b)/3:lo+(hi-lo)/3,near1=list=>list.slice().sort((x,y)=>Math.abs(x[1]-mid)-Math.abs(y[1]-mid))[0];
        const t=bar.find(e=>!e.rest&&e.d),cad=bar.some(e=>e.cad);
        let v=own&&t&&t.d.length===3&&t.d.every(ct)?[...t.d].sort((x,y)=>x-y):near1(pool);
        if(!fixedRhythm&&!o.sync&&!cad&&shapes.length&&t){const sh=pick(shapes);bar.length=0;let at=0;for(const len of sh){bar.push({...t,at,len});at+=len}}
        const notes=bar.filter(e=>!e.rest&&e.d),n=notes.length;
        /* the figure for this bar */
        let seq=notes.map(()=>v);
        if(n>1&&!cad){const names=Object.keys(FIG).filter(f=>(f!=="neighbor"||pool.some(x=>root(x[0])))&&(f!=="hold"||n<=4)),w=names.map(x=>FIG[x]*(o.mel&&o.mel.weight?o.mel.weight("blk:"+x):1));let r0=Math.random()*w.reduce((a,b)=>a+b,0),f=names[names.length-1];for(let i=0;i<names.length;i++){r0-=w[i];if(r0<=0){f=names[i];break}}figs.add(f);
          if(f==="neighbor"){const r=root(v[0])?v:near1(pool.filter(x=>root(x[0]))),nb=[r[0],r[1]+1,r[2]+1];v=r;seq=notes.map((_,i)=>i%2&&fits(nb)?nb:r);if(n>2)seq[n-1]=r}
          else if(f==="rock"){const w=fits(up(v))?up(v):down(v);seq=notes.map((_,i)=>i%2?w:v)}
          else if(f==="split"){const r=near1(pool.filter(x=>root(x[0])).concat([v])),b=root(r[0])?r[0]:v.find(root)||v[0],low=b-7>=lo-2?b-7:b,top=[...r.filter(d=>d!==b)];seq=notes.map((_,i)=>i%2?top:[low])}
          else if(f==="climb"){const dir=fits(up(up(v)))?up:down,st=[v];for(let k=0;k<2;k++){const y=dir(st[st.length-1]);if(fits(y))st.push(y)}
            /* up the inversions and back down again (0 1 2 1 0 1 ...), so a long bar never sits on the top chord */
            const L=st.length,per=Math.max(1,2*L-2);seq=notes.map((_,i)=>{const k=i%per;return st[k<L?k:per-k]})}
          /* a figure with no room in this hand's range would just repeat the block: bass then chord instead */
          if(f!=="hold"&&seq.every(x=>x.join()===seq[0].join())){const b=v.find(root)!==undefined?v.find(root):v[0],low=b-7>=lo-2?b-7:b;seq=notes.map((_,i)=>i%2?v.filter(d=>d!==b):[low])}}
        notes.forEach((e,i)=>{e.d=[...seq[i]];e.alt=seq[i].map(()=>null)});prev=seq[n-1]||v})};
    if(plan&&o.lblock&&parts[2]&&!(o.lpat||[]).some(c=>!BT.includes(c)&&isBlock(c)))blockify(parts[2],o.left,oL,o.lpat.every(isBlock)?o.lpat:null,!!o.lrFixed);
    if(plan&&o.rblock&&parts[1]&&!(o.rpat||[]).some(c=>!BT.includes(c)&&isBlock(c)))blockify(parts[1],o.right,o,o.rpat,!!o.rrFixed);
    if(figs.size)o={...o,blkFigs:[...figs]};
    /* less repetition inside a bar: the bar is cut into beats (or half bars when a figure spans two beats), and a
       beat that plays the same notes in the same rhythm as the beat before is varied: its notes go in another order,
       move an octave, or start on the next note, or it becomes one held note or chord (when that value is ticked).
       A third identical beat in a row is always varied; a second one often is. A repeated phrase (A A′) keeps the
       first phrase's bars where its chords are the same. The app's melody, phrase endings and a shared rhythm
       (rhythm stays, notes may change) are respected. */
    const vary=(bars,[lo,hi],oo,shared)=>{const T=6,tk=v=>Math.round(v*T),full=o.beats*2,sig=evs=>evs.map(e=>(e.rest?"r":(e.d||[]).join("."))+"@"+tk(e.at)%T+":"+tk(e.len)).join(" ");
      const ok=v=>v[0]>=lo-2&&v[v.length-1]<=hi+2,flat=evs=>evs.filter(e=>!e.rest&&e.d);
      const ops=(seg,m)=>{const ns=flat(seg),out=[],c=x=>x.map(e=>({...e,d:e.d&&[...e.d],alt:e.alt&&[...e.alt]}));
        /* every note moves to the next chord tone up (or down): a single note steps along the chord, an octave or a
           chord moves as a whole */
        const deg=o.chords[m],ct=d=>[0,2,4].includes(((degree(o.key,d)-deg)%7+7)%7);
        if(ns.length)for(const dir of[1,-1]){const u=c(seg);let fine=true;flat(u).forEach(e=>{const nd=e.d.map(d0=>{let x=d0+dir;while(!ct(x)&&Math.abs(x-d0)<5)x+=dir;return ct(x)?x:null});
          if(nd.some(x=>x===null)||new Set(nd).size<nd.length||!ok([...nd].sort((a,b)=>a-b)))fine=false;else{e.d=nd;e.alt=nd.map(()=>null)}});if(fine)out.push(u)}
        if(ns.length>1){const r=c(seg),rn=flat(r),ds=ns.map(e=>[e.d,e.alt]).reverse();rn.forEach((e,i)=>{e.d=[...ds[i][0]];e.alt=ds[i][1]&&[...ds[i][1]]});out.push(r);
          const t=c(seg),tn=flat(t),rot=ns.map(e=>[e.d,e.alt]);tn.forEach((e,i)=>{const x=rot[(i+1)%rot.length];e.d=[...x[0]];e.alt=x[1]&&[...x[1]]});out.push(t)}
        for(const sh of[7,-7]){const u=c(seg);if(flat(u).every(e=>ok(e.d.map(d=>d+sh)))){flat(u).forEach(e=>e.d=e.d.map(d=>d+sh));out.push(u)}}
        /* a chord: another inversion (lowest note up an octave, or highest down) */
        for(const dir of[1,-1]){const u=c(seg);let fine=flat(u).length>0;flat(u).forEach(e=>{if(e.d.length<2){fine=false;return}const ix=e.d.map((d,i)=>i).sort((a,b)=>e.d[a]-e.d[b]),j=dir>0?ix[0]:ix[ix.length-1],nd=e.d[j]+7*dir;if(e.d.includes(nd)){fine=false;return}e.d[j]=nd});if(fine&&flat(u).every(e=>ok([...e.d].sort((a,b)=>a-b))))out.push(u)}
        /* the same note or chord again and again inside the beat: every other one moves to the next chord tone */
        if(ns.length>2)for(const dir of[1,-1]){const u=c(seg);let fine=true;flat(u).forEach((e,i)=>{if(i%2===0)return;const nd=e.d.map(d0=>{let x=d0+dir;while(!ct(x)&&Math.abs(x-d0)<5)x+=dir;return ct(x)?x:null});
          if(nd.some(x=>x===null)||new Set(nd).size<nd.length||!ok([...nd].sort((a,b)=>a-b)))fine=false;else{e.d=nd;e.alt=nd.map(()=>null)}});if(fine)out.push(u)}
        /* a chord without its top note (every other one when the beat has several) */
        if(ns.length&&ns.every(e=>e.d.length>1)){const u=c(seg);flat(u).forEach((e,i)=>{if(ns.length>1&&i%2===0)return;const ix=e.d.map((d,k)=>k).sort((a,b)=>e.d[b]-e.d[a])[0];e.d=e.d.filter((d,k)=>k!==ix);if(e.alt)e.alt=e.alt.filter((d,k)=>k!==ix)});out.push(u)}
        /* repeated chords inside the beat: every other one in the next inversion */
        if(ns.length>2&&ns.every(e=>e.d.length>1))for(const dir of[1,-1]){const u=c(seg);let fine=true;flat(u).forEach((e,i)=>{if(i%2===0)return;const ix=e.d.map((d,k)=>k).sort((a,b)=>e.d[a]-e.d[b]),j=dir>0?ix[0]:ix[ix.length-1],nd=e.d[j]+7*dir;if(e.d.includes(nd)){fine=false;return}e.d[j]=nd;if(!ok([...e.d].sort((a,b)=>a-b)))fine=false});if(fine)out.push(u)}
        /* one note or chord on the beat: played twice as two shorter notes */
        if(!shared&&seg.length===1&&!seg[0].rest&&valOK(oo,seg[0].len/2,false)){const e=seg[0],h=e.len/2;out.push([{...e,len:h,d:[...e.d],alt:e.alt&&[...e.alt]},{...e,at:e.at+h,len:h,d:[...e.d],alt:e.alt&&[...e.alt]}])}
        const len=seg.reduce((a,e)=>a+e.len,0);if(!shared&&ns.length&&seg.length>1&&valOK(oo,len,false))out.push([{...ns[0],at:seg[0].at,len,d:[...ns[0].d],alt:ns[0].alt&&[...ns[0].alt]}]);
        return out};
      const done={};
      plan.form.forEach((f,p)=>{for(let k=0;k<3;k++){const m=p*4+k,bar=bars[m];if(!bar||bar.some(e=>e.cad))continue;
        const key=f[0]+k;if(done[key]&&done[key].chord===o.chords[m]&&done[key].was===sig(bar)){const src=done[key].bar;bar.length=0;src.forEach(e=>bar.push({...e,d:e.d&&[...e.d],alt:e.alt&&[...e.alt]}));continue}
        const was=sig(bar);
        for(const seg of[2,4]){if(full%seg)continue;const cuts=[];let fine=true;for(let a=0;a<full;a+=seg){const g=bar.filter(e=>tk(e.at)>=tk(a)&&tk(e.at)<tk(a+seg));if(!g.length||tk(g[0].at)!==tk(a)||tk(g.reduce((x,e)=>x+e.len,0))!==tk(seg)){fine=false;break}cuts.push(g)}
          if(!fine)continue;let run=1;
          for(let i=0;i<cuts.length;i++){if(i===0){const v=cuts[0].filter(e=>!e.rest).map(e=>(e.d||[]).join("."));if(!v.some((x,q)=>q>=2&&x===v[q-1]&&x===v[q-2]))continue}            const a=cuts[i].map(e=>(e.rest?"r":(e.d||[]).join("."))+":"+tk(e.len)).join(" "),b=(cuts[i-1]||[]).map(e=>(e.rest?"r":(e.d||[]).join("."))+":"+tk(e.len)).join(" ");
            run=a===b?run+1:1;
            /* a beat that hammers one note or chord three times is varied too */
            const inner=(()=>{const before=cuts.slice(0,i).flat().filter(e=>!e.rest).length,v=cuts.slice(0,i+1).flat().filter(e=>!e.rest).map(e=>(e.d||[]).join("."));return v.some((x,q)=>q>=2&&q>=before&&x===v[q-1]&&x===v[q-2])})();
            if(!inner&&(run<2||(run===2&&Math.random()<.3)))continue;
            const run3=list=>{const evs=list.filter(e=>!e.rest).map(e=>(e.d||[]).join("."));return evs.filter((v,q)=>q>=2&&v===evs[q-1]&&v===evs[q-2]).length},base3=run3(cuts.flat()),nx=cuts[i+1]?cuts[i+1].map(e=>(e.rest?"r":(e.d||[]).join("."))+":"+tk(e.len)).join(" "):null,alts=ops(cuts[i],m).filter(x=>{const z=x.map(e=>(e.rest?"r":(e.d||[]).join("."))+":"+tk(e.len)).join(" ");if(z===b||z===nx)return false;
              /* and never three identical notes or chords in a row */
              const r3=run3([...cuts.slice(0,i).flat(),...x,...cuts.slice(i+1).flat()]);return r3===0||r3<base3});if(!alts.length)continue;
            const pickd=pick(alts);cuts[i]=pickd;run=1}
          bar.length=0;cuts.flat().forEach(e=>bar.push(e));break}
        /* whatever the beats, never the same note or chord three times running: the third one changes */
        {const deg=o.chords[m],ct=d=>[0,2,4].includes(((degree(o.key,d)-deg)%7+7)%7),ns=flat(bar),key2=e=>e.d.join(".");
          for(let q=2;q<ns.length;q++){const e=ns[q];if(key2(e)!==key2(ns[q-1])||key2(e)!==key2(ns[q-2]))continue;
            const tries=[],al=e.alt||e.d.map(()=>null);if(e.d.length>1){const ix=e.d.map((d,k)=>k).sort((a,b)=>e.d[b]-e.d[a])[0];tries.push([e.d.filter((d,k)=>k!==ix),al.filter((d,k)=>k!==ix)])}
            for(const dir of[1,-1]){const nd=e.d.map(d0=>{let x=d0+dir;while(!ct(x)&&Math.abs(x-d0)<5)x+=dir;return ct(x)?x:null});if(!nd.includes(null)&&new Set(nd).size===nd.length&&ok([...nd].sort((a,b)=>a-b)))tries.push([nd,nd.map(()=>null)])}
            for(const sh of[7,-7]){const nd=e.d.map(d=>d+sh);if(ok([...nd].sort((a,b)=>a-b)))tries.push([nd,[...al]])}
            const t2=tries.find(([nd])=>nd.join(".")!==key2(ns[q-1])&&(!ns[q+1]||nd.join(".")!==key2(ns[q+1])))||tries[0];if(t2){e.d=[...t2[0]];e.alt=[...t2[1]]}}}
        done[key]={chord:o.chords[m],was,bar:bar.map(e=>({...e,d:e.d&&[...e.d],alt:e.alt&&[...e.alt]}))}}})};
    const mqSide=mq?(o.mxQuick.side==="left"?2:1):0;
    if(plan&&parts[1]&&!o.melody&&!o.fixedRH&&mqSide!==1)vary(parts[1],o.right,o,o.sync||o.rFit);
    if(plan&&parts[2]&&mqSide!==2)vary(parts[2],o.left,oL,o.sync||o.lFit);
    /* a clear bass: notes sounding together low down need room. Below these MIDI notes an interval of that many
       semitones turns muddy (the usual low interval limits), so the upper note moves up an octave or is left out */
    const LIL={1:52,2:51,3:48,4:46,5:46,6:46,7:34,8:43,9:41,10:41,11:41};
    const pitchOf=(d,a)=>midiAt(d,a!==null&&a!==undefined?a:keyAlter(o.key,d));
    const clear=(bars,hiLimit)=>{if(!bars)return;for(const bar of bars)for(const e of bar){if(e.rest||!e.d||e.d.length<2)continue;
      let ns=e.d.map((d,i)=>({d,a:e.alt?e.alt[i]:null})).sort((x,y)=>x.d-y.d),changed=false;
      for(let i=1;i<ns.length;i++){const low=pitchOf(ns[i-1].d,ns[i-1].a),iv=pitchOf(ns[i].d,ns[i].a)-low;
        if(iv<=0||iv>=12||low>=(LIL[iv]||0))continue;
        /* when that would stretch the hand past an octave, the whole chord moves up an octave instead (a two-note jazz shell keeps
           its root and 7th); only when there's no room for that either is the note left out */
        const up=ns[i].d+7;if(up<=hiLimit&&!ns.some(x=>x.d===up)&&pitchOf(up,ns[i].a)-pitchOf(ns[0].d,ns[0].a)<=12)ns[i]={...ns[i],d:up};
        else if(ns.length===2&&ns[1].d+7<=hiLimit){ns=ns.map(x=>({...x,d:x.d+7}))}else ns.splice(i,1);
        ns.sort((x,y)=>x.d-y.d);changed=true;i=0}
      if(changed){e.d=ns.map(x=>x.d);e.alt=ns.map(x=>x.a)}}};
    /* one hand per staff: a chord spans at most an octave, and every note struck within a beat of another stays within
       an octave of it, so nothing is stretched across octaves. A chord too wide loses its top note an octave (or the note
       when that doubles another); a note too far from the ones just played moves by octaves toward them. Leaps of more
       than an octave are still allowed when the hand has a beat or more to move. */
    const oneHand=(bars,[lo,hi])=>{if(!bars)return;const full=o.beats*2,ps=e=>e.d.map((d,i)=>pitchOf(d,e.alt?e.alt[i]:null)),wide=l=>Math.max(...l)-Math.min(...l)>12;
      const list=[];bars.forEach((bar,m)=>bar.forEach(e=>{if(!e.rest&&e.d&&e.d.length)list.push({e,t:m*full+e.at})}));
      for(const {e} of list){let guard=8;while(e.d.length>1&&wide(ps(e))&&guard--){const ix=e.d.map((d,i)=>i).sort((a,b)=>e.d[b]-e.d[a])[0],nd=e.d[ix]-7;
        if(e.d.includes(nd)){e.d.splice(ix,1);if(e.alt)e.alt.splice(ix,1)}else e.d[ix]=nd}
        if(e.alt){const k=e.d.map((d,i)=>i).sort((a,b)=>e.d[a]-e.d[b]);e.d=k.map(i=>e.d[i]);e.alt=k.map(i=>e.alt[i])}else e.d.sort((a,b)=>a-b)}
      /* octaves and chords may move along as a block (an octave run is one hand moving), so they are measured against the
         notes just before them: bottom to bottom and top to top within an octave */
      list.forEach((x,i)=>{const before=list.slice(0,i).filter(y=>x.t-y.t<2-1e-6);if(!before.length)return;const prevG=ps(before[before.length-1].e),block=x.e.d.length>1||prevG.length>1,near=before.flatMap(y=>ps(y.e));
        const span=sh=>{const l=x.e.d.map((d,k)=>pitchOf(d+sh,x.e.alt?x.e.alt[k]:null));if(block)return Math.max(Math.abs(Math.min(...l)-Math.min(...prevG)),Math.abs(Math.max(...l)-Math.max(...prevG)));const u=[...near,...l];return Math.max(...u)-Math.min(...u)};
        /* a move that fits the hand comes first, then one that stays near the hand's range, so a wide figure can't climb away */
        const mud=sh=>{const l=x.e.d.map((d,k)=>pitchOf(d+sh,x.e.alt?x.e.alt[k]:null)).sort((a,b)=>a-b);return l.slice(1).some((v,k)=>{const iv=v-l[k];return iv>0&&iv<12&&l[k]<(LIL[iv]||0)})?50:0};
        const out=sh=>(span(sh)>12?100:0)+mud(sh)+x.e.d.reduce((t,d)=>t+Math.max(0,lo-3-(d+sh))+Math.max(0,d+sh-hi-3),0);
        if(span(0)<=12)return;const sh=[-7,7,-14,14,-21,21].filter(s=>x.e.d.every(d=>d+s>=5&&d+s<=56)).sort((a,b)=>out(a)-out(b)||span(a)-span(b)||Math.abs(a)-Math.abs(b))[0];
        if(sh!==undefined&&span(sh)<span(0))x.e.d=x.e.d.map(d=>d+sh)})};
    if(pat){if(mqSide!==1)oneHand(parts[1],o.right);if(mqSide!==2)oneHand(parts[2],o.left)}
    clear(parts[2],o.left[1]+7);clear(parts[1],o.right[1]+7);
    const clef=s=>{const r=s===1?o.right:o.left;return(r[0]+r[1])/2>=27?["G",2]:["F",4]};
    const extra=o.extra&&["single","intervals","mixed"].includes(o.cat);
    const acc=a=>`<accidental>${a===1?"sharp":a===-1?"flat":"natural"}</accidental>`;
    /* tags: "measure|beat|midi|left" -> [note pattern, rhythm, pattern number], for scoring each pattern */
    const tags={},PC=[0,2,4,5,7,9,11],midiOf=(d,alter)=>(Math.floor(d/7)+1)*12+PC[d%7]+alter;
    /* an accidental lasts to the end of the measure, so a sign is shown whenever a note differs from what the reader expects */
    let bar=new Map();
    /* one note (or chord member). head is its type, dot and triplet timing; after is what follows <staff>: beams and brackets */
    const noteXML=(d,len,staff,chord,fixed,tag,look)=>{let alter=keyAlter(o.key,d),shown="";const expect=bar.has(d)?bar.get(d):alter;
      if(fixed!==null)alter=fixed;
      else if(extra&&!chord&&Math.random()<.15)alter=alter===0?pick([1,-1]):0;
      if(alter!==expect)shown=acc(alter);bar.set(d,alter);
      if(tag)tags[tag.m+"|"+Math.round(tag.at/2*100)/100+"|"+midiOf(d,alter)+"|"+(staff>1?1:0)]=tag.x?[tag.p,tag.r,tag.i,tag.v||"",tag.x]:[tag.p,tag.r,tag.i,tag.v||""];
      return`<note>${chord?"<chord/>":""}<pitch><step>${L[d%7]}</step>${alter?`<alter>${alter}</alter>`:""}<octave>${Math.floor(d/7)}</octave></pitch><duration>${dur(len)}</duration><voice>${staff===1?1:5}</voice>${look.type}${shown}${look.tm}<staff>${staff}</staff>${chord?"":look.after}${look.roll?"<notations><arpeggiate/></notations>":""}</note>`};
    const TM="<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>";
    /* how each item of a measure is written: eighths and shorter inside one beat are beamed together (a second beam joins
       neighbouring sixteenths), and a triplet bracket runs from a group's first note to where it lands on a beat
       (one beat, or two for quarter-note triplets) */
    function looks(items){
      let at=0,tripAt=0;const out=items.map(n=>{const t=noteType(n.len),x={t,at,beat:Math.floor(at/2+1e-6),rest:!!n.rest,beams:[],tuplet:""};
        if(t.trip){if(near(tripAt,0))x.tuplet="start";tripAt+=n.len;if(near(tripAt,2)||tripAt>=4-1e-6){x.tuplet=x.tuplet?"":"stop";tripAt=0}}else tripAt=0;
        at+=n.len;return x});
      const short=x=>!x.rest&&(x.t.type==="eighth"||x.t.type==="16th");
      for(let i=0;i<out.length;){let j=i;while(j+1<out.length&&short(out[i])&&short(out[j+1])&&out[j+1].beat===out[i].beat)j++;
        if(j>i){for(let k=i;k<=j;k++)out[k].beams.push(k===i?"begin":k===j?"end":"continue");
          for(let k=i;k<=j;k++){if(out[k].t.type!=="16th")continue;const p=k>i&&out[k-1].t.type==="16th",nx=k<j&&out[k+1].t.type==="16th";
            out[k].beams.push(p&&nx?"continue":p?"end":nx?"begin":k===i?"forward hook":"backward hook")}}
        i=j+1}
      return out.map(x=>({type:`<type>${x.t.type}</type>${x.t.dot?"<dot/>":""}`,tm:x.t.trip?TM:"",
        after:x.beams.map((b,k)=>`<beam number="${k+1}">${b}</beam>`).join("")+(x.tuplet?`<notations><tuplet type="${x.tuplet}"${x.tuplet==="start"?' bracket="yes"':""}/></notations>`:"")}));
    }
    const restXML=(len,s,look)=>`<note><rest/><duration>${dur(len)}</duration><voice>${s===1?1:5}</voice>${look.type}${look.tm}<staff>${s}</staff>${look.after.replace(/<beam[^]*?<\/beam>/g,"")}</note>`;
    const staffXML=(s,m)=>{bar=new Map();if(!parts[s])return`<note><rest measure="yes"/><duration>${dur(full)}</duration><voice>${s===1?1:5}</voice><staff>${s}</staff></note>`;
      const items=parts[s][m],lk=looks(items);
      return items.map((n,k)=>n.rest?restXML(n.len,s,lk[k]):n.d.map((d,i)=>noteXML(d,n.len,s,i>0,n.alt?n.alt[i]:null,n.p?n:null,n.roll&&n.d.length>1?{...lk[k],roll:true}:lk[k])).join("")).join("")};
    let out="";for(let m=0;m<o.measures;m++){
      const attrs=m===0?`<attributes><divisions>${DIV}</divisions><key><fifths>${o.fifths??KEYSIG[o.key]}</fifths></key><time><beats>${o.beats}</beats><beat-type>4</beat-type></time><staves>2</staves>${[1,2].map(s=>`<clef number="${s}"><sign>${clef(s)[0]}</sign><line>${clef(s)[1]}</line></clef>`).join("")}</attributes>`:"";
      out+=`<measure number="${m+1}">${attrs}${staffXML(1,m)}<backup><duration>${dur(full)}</duration></backup>${staffXML(2,m)}</measure>`}
    const xml=`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${out}</part></score-partwise>`;
    return{xml,opts:o,rh:plan&&rSong?rSong.bars:null,form:plan?plan.form:null,label:describe(o),detail:o.quick?picked(o):"",beats:o.beats,score:parseScore(xml),tags:pat||mx?tags:null};
  }
  return{generate,rhythmEvents,aiBars,seedNotes,chordName,describe,CATS,PROGS,STYLE_PROGS,IVS,FIFTHS,dName};
})();

window.sightGen=sightGen;

const sight=(()=>{
  const q=i=>$("sr-"+i),G=sightGen,L="CDEFGAB";
  let again=null,drawn=null,ex=null,view=null,run=null,looking=null,painted=[],marks=new Map(),token=0;
  const WHITE=[];for(let d=5;d<=56;d++)WHITE.push(d);   /* A0 to C8 */
  const noteOptions=sel=>WHITE.map(d=>`<option value="${d}"${d===sel?" selected":""}>${G.dName(d)}${d===28?" (middle C)":""}</option>`).join("");
  const NV=[["8","whole"],["6","dotted half"],["4","half"],["3","dotted quarter"],["2","quarter"],["1.5","dotted eighth"],["1","eighth"],["0.5","sixteenth"],["t","triplet eighths"],["qt","quarter-note triplets"],["r","rests"]];
  /* quarter-note triplets are the hardest value to read, so they appear only when you tick them */
  const NV_ON=NV.map(x=>x[0]).filter(v=>v!=="qt");
  /* the ticked note values (null when all are ticked), and whether a rhythm uses only them */
  const noteValues=(g="nv")=>{const t=[...document.querySelectorAll(`input[name=sr-${g}]`)].filter(e=>e.checked).map(e=>e.value);if(!t.length||t.length===NV.length)return null;
    const lens=t.filter(v=>v!=="r").map(v=>v==="t"?2/3:v==="qt"?4/3:+v);return lens.length?{lens,rests:t.includes("r")}:null};
  const fitsValues=(r,v)=>!v||PL.parseRhythm(r.code).every(c=>c.rest?v.rests:v.lens.some(x=>Math.abs(x-c.len)<1e-6));
  const checks=(name,list,on)=>list.map(([v,t])=>`<label><input type="checkbox" name="sr-${name}" value="${v}"${on.includes(v)?" checked":""}> ${t}</label>`).join("");
  const PL=window.patternLib,MX=window.patternMatrix;
  const libChecks=(name,list,on,label)=>list.map(p=>`<label style="display:block" data-fam="${esc(p.path[0])}"${p.from?` title="Heard in: ${esc(p.from)}"`:p.desc?` title="${esc(p.desc)}"`:""}><input type="checkbox" name="sr-${name}" value="${esc(p.id)}"${on.includes(p.id)?" checked":""}> ${label(p)}${p.from?" ♪":""}</label>`).join("");
  /* pattern categories are the library's families; each shows the types inside it */
  const suits=side=>p=>p.hand===side||p.hand==="any",FAMS=[...new Set(PL.NOTES.map(p=>p.path[0]))];
  const inFam=p=>(p.path.length>1?p.path.slice(1).join(" › ")+" · ":"")+p.code,
    patChecks=(name,side,on)=>libChecks(name,PL.NOTES.filter(suits(side)),on,inFam);
  const handBox=(h,title,lo,hi)=>`<fieldset id="sr-${h}Box"><legend>${title}</legend><label>One octave <select id="sr-${h}Oct"><option value="">custom</option>${[1,2,3,4,5,6,7].map(o=>`<option value="${o}">C${o} to C${o+1}${o===4?" (from middle C)":""}</option>`).join("")}</select></label><br><label>Lowest <select id="sr-${h}Lo">${noteOptions(lo)}</select></label><label>Highest <select id="sr-${h}Hi">${noteOptions(hi)}</select></label></fieldset>`;
  $("srSetupBody").innerHTML=`<style>#srSetupBody [hidden]{display:none!important}#srSetupBody select{max-width:100%}#srSetupBody fieldset{min-width:0}#sr-handsBox fieldset label{display:block}#sr-handsBox details label{display:inline-block;margin-right:10px}#sr-handsBox select{width:100%}#sr-rateBox:not([hidden]){display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap}#sr-rateBox button.sel{background:#3b5fa8}#sr-focusBox select{width:100%}</style><div class="tabs" id="sr-modeTabs"><button data-mode="quick">Quick</button><button data-mode="advanced">Advanced</button>${MX?'<button data-mode="matrix">Pattern matrix</button>':""}</div><input type="hidden" id="sr-mode" value="quick"><p id="sr-modeNote"></p><div class="cards"><fieldset><legend>What to read</legend><label>Category <select id="sr-cat">${Object.entries(G.CATS).filter(([v])=>v!=="patterns"&&v!=="matrix").map(([v,t])=>`<option value="${v}">${t}</option>`).join("")}<optgroup label="Patterns">${FAMS.map(f=>`<option value="fam:${esc(f)}">${esc(f)}</option>`).join("")}</optgroup></select></label><br>
  <label data-for="patterns quick">Genre <select id="sr-style"><option value="">any</option>${PL.GENRES.map(g=>`<option value="${g.id}">${g.name}</option>`).join("")}</select></label><br data-for="patterns quick">
  <label data-for="quick">Difficulty <select id="sr-diff"><option value="1" title="quarters and eighths">easy</option><option value="2" selected title="adds dotted and syncopated rhythms">medium</option><option value="3" title="adds sixteenths and triplets">hard</option></select></label><br data-for="quick">
  <label data-for="quick" title="Google Magenta's melody model continues each phrase's idea over the chords; the rules then tidy it. About 8 MB to download the first time."><input type="checkbox" id="sr-ai" checked> AI melody (Magenta)</label><br data-for="quick"><label data-for="quick" title="Every exercise the app chooses everything except the difficulty: genre, key, time signature, length, both hands' patterns and rhythms, and the melody. Your other Quick settings are kept for when you untick it."><input type="checkbox" id="sr-qall"> 🎲 App writes the whole piece</label><br data-for="quick">${MX?`<label data-for="quick" title="The accompaniment (or a hand left to the app) plays a pattern matrix combination picked from the genre and difficulty: chord type, inversion, spacing, figure, inversion movement and rhythm, joined the way players connect the chords."><input type="checkbox" id="sr-qmx" checked> Build from the pattern matrix</label><br data-for="quick"><label data-for="quick" title="About one exercise in three uses a combination from Statistics → Matrix coverage → Gaps to work on, when it fits the genre."><input type="checkbox" id="sr-qgap"> Lean toward my gaps</label><br data-for="quick">`:""}<label data-for="quick" id="sr-qsyncRow">Rhythm in each hand <select id="sr-qsync"><option value="">different</option><option value="1">the same (hands together)</option></select></label><br data-for="quick">
  <div data-for="quick" id="sr-handsBox">${["right","left"].map(h=>`<fieldset id="sr-${h[0]}Box"><legend>${h==="right"?"Right hand":"Left hand"} practices</legend>
    <label>Pattern <select id="sr-${h[0]}Pat"><option value="">app picks (${h==="right"?"a melody":"the genre's accompaniment"})</option>${FAMS.map(f=>`<optgroup label="${esc(f)}"><option value="fam:${esc(f)}">any ${esc(f).toLowerCase()}</option>${PL.NOTES.filter(p=>p.path[0]===f).map(p=>`<option value="${esc(p.id)}">${esc(p.path.slice(1).join(" › ")||f)} · ${esc(p.code)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <label>Rhythm <select id="sr-${h[0]}Rhy"><option value="">app picks</option>${PL.RHYTHMS.map(r=>`<option value="${esc(r.id)}">${esc(r.path.join(" › "))} · ${esc(r.code)}</option>`).join("")}</select></label>
    <details><summary>Note values</summary>${checks("nv"+h[0].toUpperCase(),NV,NV_ON)}</details></fieldset>`).join("")}<small>Each hand can practice its own pattern, rhythm and note values. Leave them on "app picks" to let the genre choose.</small></div>
  <label>Hands <select id="sr-hand"><option value="right">right hand</option><option value="left">left hand</option><option value="both">both hands</option></select></label><br>
  <label>Key <select id="sr-key">${Object.keys(G.FIFTHS).map(k=>`<option value="${k}">${k} major</option>`).join("")}</select></label><label>Time <select id="sr-sig"><option value="4">4/4</option><option value="3">3/4</option></select></label><br>
  <label>Measures <select id="sr-count"><option>4</option><option selected>8</option><option>16</option></select></label><br><div data-for="single intervals chords inversions progressions mixed"><b>Note lengths</b><br>${checks("len",[["8","whole"],["4","half"],["2","quarter"],["1","eighth"],["s","sixteenth"],["t","triplet eighths"]],["4","2"])}</div></fieldset>
  ${MX?MX.html():""}${handBox("right","Right hand range",28,35)}${handBox("left","Left hand range",21,28)}
  <fieldset id="sr-opts"><legend>Category settings</legend>
  <div data-for="single mixed"><label>Largest jump <select id="sr-jump">${Object.entries(G.IVS).map(([v,t])=>`<option value="${v}">${t.replace(/s$/,"")}</option>`).join("")}</select></label></div>
  <div data-for="intervals mixed">${checks("iv",Object.entries(G.IVS),["2","4"])}<br><span data-for="intervals"><label>Played <select id="sr-together"><option value="1">together</option><option value="0">one after another</option></select></label></span></div>
  <div data-for="single intervals mixed"><label><input type="checkbox" id="sr-extra"> Add extra sharps and flats</label></div>
  <div data-for="chords inversions mixed"><b>Chord types</b><br>${checks("qual",[["major","major"],["minor","minor"],["diminished","diminished"]],["major","minor"])}</div>
  <div data-for="chords inversions progressions mixed"><label><input type="checkbox" id="sr-sevenths"> Seventh chords (instead of triads)</label></div>
  <div data-for="inversions"><b>Inversions</b><br>${checks("inv",[["0","root"],["1","1st"],["2","2nd"],["3","3rd (7ths)"]],["0","1","2"])}</div>
  <div data-for="progressions patterns"><label>Progression <select id="sr-prog">${Object.keys(G.PROGS).map(p=>`<option>${p}</option>`).join("")}</select></label><br><span data-for="progressions"><label><input type="checkbox" id="sr-closest" checked> Use the closest inversions</label></span></div>
  <div data-for="patterns" class="pats"><div id="sr-rpatBox"><b id="sr-rpatHead"></b><br>${patChecks("rpat","right",["1 2 3 4 5"])}</div><div id="sr-lpatBox"><b id="sr-lpatHead"></b> <label id="sr-lfamBox">plays <select id="sr-lfam">${FAMS.filter(f=>PL.NOTES.some(p=>p.path[0]===f&&suits("left")(p))).map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join("")}</select></label><br>${patChecks("lpat","left",["[1 8] 3' 5' 8'"])}</div><label><input type="checkbox" id="sr-blend"> Blend motifs into new ones (join halves, play backwards, turn upside down, move up)</label><br><label><input type="checkbox" id="sr-sync"> Both hands share the rhythm (hands together)</label><br><small>♪ marks a figure taken from a piece or style; hover over it to see which. Patterns follow the chord progression and may run across bar lines. Any pattern can be played to any rhythm. A pattern goes a little outside your note range when it doesn't fit inside it. Style limits the types and rhythms to ones heard in that style; plain shapes suit every style.</small></div></fieldset>
  <fieldset data-for="patterns"><legend>Note values to practice</legend>${checks("nv",NV,NV_ON)}<small>Rhythms use only the ticked values (and rests only if ticked). If no rhythm fits, bars are made from your values.</small></fieldset>
  <fieldset data-for="patterns" class="pats"><legend>Rhythms</legend>${libChecks("rhy",PL.RHYTHMS,["q","q e e"],r=>PL.rhythmSVG(r.code)+" "+esc(r.path.join(" › ")))}<small>Only rhythms that fit the time signature and style are shown.</small></fieldset>
  <fieldset><legend>Practice</legend><label>BPM <input id="sr-bpm" type="number" min="30" max="160" value="60"></label><label><input type="checkbox" id="sr-metro" checked> Metronome</label><label><input type="checkbox" id="sr-inf"> ∞ Infinite mode (new music until you stop)</label><br><label>Look first <select id="sr-look"><option value="0">no</option><option value="10" selected>10 s</option><option value="30">30 s</option></select></label><br><label><input type="checkbox" id="sr-live" checked> Live feedback</label><label><input type="checkbox" id="sr-names"> Note names afterward</label><br><label>Timing adjust (ms) <input id="sr-adj" type="number" step="10" value="0"></label></fieldset></div>
  <div id="sr-summary"></div><button id="sr-open" class="big">Practice ›</button><div id="sr-warn"></div>`;
  if(MX)MX.bind($("srSetupBody"));
  const FIELDS=["cat","hand","key","sig","count","rightOct","rightLo","rightHi","leftOct","leftLo","leftHi","jump","together","prog","style","lfam","mode","diff","qsync","rPat","rRhy","lPat","lRhy","bpm","look"],TICKS=["qall",...(MX?["qmx","qgap"]:[]),"ai","inf","extra","sevenths","closest","metro","live","names","blend","sync"],GROUPS=["len","iv","qual","inv","lpat","rpat","rhy","nv","nvR","nvL"];
  const ticked=n=>[...document.querySelectorAll(`input[name=sr-${n}]`)].filter(e=>e.checked).map(e=>e.value);
  /* ticked boxes the current category, style and time signature show; hidden ones keep their tick for later */
  const boxes=n=>[...document.querySelectorAll(`input[name=sr-${n}]`)],shown=e=>e.parentElement.style.display!=="none";
  const tickedShown=n=>boxes(n).filter(e=>e.checked&&shown(e)).map(e=>e.value);
  const FAM_ALIAS={"Carter created patterns":"Known figures"},famOf=v=>v.startsWith("fam:")?(FAM_ALIAS[v.slice(4)]||v.slice(4)):null,kindOf=v=>famOf(v)?"patterns":v;
  q("jump").value="2";q("hand").value="right";q("rightOct").value="4";q("leftOct").value="3";
  try{const p=JSON.parse(localStorage.getItem("srPrefs"));if(p){for(const f of FIELDS)if(p[f]!==undefined)q(f).value=p[f];for(const f of TICKS)if(p[f]!==undefined)q(f).checked=p[f];for(const g of GROUPS)if(p[g])document.querySelectorAll(`input[name=sr-${g}]`).forEach(e=>e.checked=p[g].includes(e.value));
    /* settings saved before quarter-note triplets became opt-in: untick them once */
    if(!p.qtOptIn)for(const g of["nv","nvR","nvL"])document.querySelectorAll(`input[name=sr-${g}][value=qt]`).forEach(e=>e.checked=false)}}catch(e){}
  /* settings saved before pattern families: "Patterns" opens the family of the first right-hand pattern */
  if(!q("cat").value){const p=PL.note(ticked("rpat")[0]);q("cat").value="fam:"+(p?p.path[0]:FAMS[0])}
  function save(){const p={};for(const f of FIELDS)p[f]=q(f).value;for(const f of TICKS)p[f]=q(f).checked;for(const g of GROUPS)p[g]=ticked(g);p.qtOptIn=true;try{localStorage.setItem("srPrefs",JSON.stringify(p))}catch(e){}}
  /* quick mode: the genre and difficulty choose a progression, and a pattern and rhythm for each hand, fresh every time.
     The right hand gets a rhythm at the chosen difficulty; the left hand a steadier one, so the hands fit together. */
  const any=a=>a[Math.random()*a.length|0],shuffle=a=>[...a].sort(()=>Math.random()-.5);
  /* ratings: 👍 / 👎 and tags on quick exercises, kept in this browser (localStorage "srRatings").
     What you liked is picked more often, what you didn't less; "too jumpy" calms the melody, "boring" livens it. */
  const RATE_KEY="srRatings";
  const ratings=()=>{try{return JSON.parse(localStorage.getItem(RATE_KEY))||[]}catch(e){return[]}};
  function liking(){
    const all=ratings().slice(-300),score={},recent=all.slice(-20),count=t=>recent.filter(x=>(x.tags||[]).includes(t)).length;
    for(const x of all)for(const id of x.ids||[])score[id]=(score[id]||0)+(x.up?1:-1)+((x.tags||[]).includes("nice")?.5:0);
    /* votes from everyone else who uses the app (shared-ratings.js), when the shared database is set up */
    const pooled=id=>typeof sharedRatings!=="undefined"?sharedRatings.score(id):0;
    const side=b=>all.filter(x=>!!(x.motifs||[]).length===b).reduce((t,x)=>t+(x.up?1:-1),0);
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    return{weight:id=>clamp(1+.5*((score[id]||0)+pooled(id)),.15,4),leap:clamp(.25*Math.pow(.75,count("jumpy"))*Math.pow(1.3,count("boring")),.03,.7),
      borrow:clamp(.6+.05*side(true)-.05*side(false),.2,.9)};
  }
  /* …and toward the known figures you actually play (known-figures.js) */
  const playedW=k=>window.knownFigures&&typeof k==="string"&&PL.note(k)?knownFigures.weight(PL.note(k).id):1;
  const wany=(a,id=x=>x.id||x)=>{const L=liking(),w=a.map(x=>L.weight(id(x))*playedW(id(x))),sum=w.reduce((s,v)=>s+v,0);let t=Math.random()*sum;for(let i=0;i<a.length;i++){t-=w[i];if(t<=0)return a[i]}return a[a.length-1]};
  function quickPick(o){
    /* 🎲 the app writes the whole piece: a random genre, key, time and length, both hands, every choice left to the app */
    const all=!!(q("qall")&&q("qall").checked);
    if(all)o={...o,hand:"both",key:any(Object.keys(G.FIFTHS)),beats:Math.random()<.7?4:3,measures:Math.random()<.5?8:16};
    const OV=all?{style:any(["",...PL.GENRES.map(g=>g.id)]),rPat:"",rRhy:"",lPat:"",lRhy:"",qsync:Math.random()<.25?"1":""}:{},V=id=>id in OV?OV[id]:q(id).value,NVv=g=>all?{lens:[8,6,4,3,2,1.5,1,.5,2/3],rests:true}:noteValues(g);
    const style=V("style"),diff=+q("diff").value||2;
    const pool=(side,fam)=>{const l=PL.NOTES.filter(p=>suits(side)(p)&&(!fam||p.path[0]===fam)),st=l.filter(p=>PL.inStyle(p,style));return st.length?st:l};
    const famsFor=side=>[...new Set(pool(side).map(p=>p.path[0]))];
    /* each hand can have its own pattern, rhythm and note values; "app picks" leaves it to the genre */
    const want={right:{p:V("rPat"),r:V("rRhy"),v:NVv("nvR")},left:{p:V("lPat"),r:V("lRhy"),v:NVv("nvL")}};
    const famOfPick=x=>x.startsWith("fam:")?({"Carter created patterns":"Known figures"}[x.slice(4)]||x.slice(4)):x?(PL.note(x)||{path:[""]}).path[0]:"";
    const rPick=famOfPick(want.right.p),lPick=famOfPick(want.left.p);
    const rf=rPick&&famsFor("right").concat(rPick).includes(rPick)?rPick:any(famsFor("right"));
    const lprefs=[...(o.beats===3&&Math.random()<.5?["Waltz"]:[]),...(LH_PREF[style]||LH_PREF[""])].filter(f=>famsFor("left").includes(f));
    const lf=lPick?lPick:o.hand==="left"?any(famsFor("left")):any(lprefs.slice(0,2).length?lprefs.slice(0,2):famsFor("left"));
    const rhythms=(max,v)=>{let l=PL.RHYTHMS.filter(r=>PL.fitsTime(r,o.beats)&&(r.level||1)<=max&&fitsValues(r,v));
      if(!l.length)l=PL.RHYTHMS.filter(r=>PL.fitsTime(r,o.beats)&&fitsValues(r,v));if(!l.length)return[{id:"values",level:1}];const st=l.filter(r=>PL.inStyle(r,style));return st.length?st:l};
    const top=rhythms(diff,want.right.v),atLevel=top.filter(r=>(r.level||1)===diff);
    let rr=[wany(atLevel.length?atLevel:top),...(Math.random()<.5?[wany(rhythms(Math.max(1,diff-1),want.right.v))]:[])].map(r=>r.id);
    /* a hand playing alone gets the full difficulty; with both, the left hand's rhythm is a level steadier */
    let lr=[wany(rhythms(o.hand==="left"?diff:Math.max(1,diff-1),want.left.v)).id];
    const fit=id=>{const r=PL.rhythm(id);return r&&PL.fitsTime(r,o.beats)};
    if(want.right.r&&fit(want.right.r))rr=[want.right.r];
    if(want.left.r&&fit(want.left.r))lr=[want.left.r];
    /* the same rhythm in both hands: the right hand's, unless only the left hand's was chosen */
    let same=o.hand==="both"&&V("qsync")==="1";if(same&&want.left.r&&!want.right.r)rr=lr;
    const isBlockPick=x=>!!x&&!x.startsWith("fam:")&&!!PL.note(x)&&PL.note(x).path[0]==="Block chords";
    const exact=side=>{const x=want[side].p;return x&&!x.startsWith("fam:")?[x]:null};
    const pats=(side,fam)=>exact(side)||(()=>{const l=pool(side,fam),a=wany(l),b=Math.random()<.4?wany(l.filter(x=>x!==a)):null;return[a,b].filter(Boolean).map(p=>p.id)})();
    const g=PL.GENRES.find(x=>x.id===style),rpat=pats("right",rf),lpat=pats("left",lf).slice(0,1);
    /* a pattern you chose fits the bar (Carter, 2026-12-05): its notes fill one bar each time, lined up with the other
       hand. The hand's rhythm becomes one with that many notes in a bar (or twice as many), or, when none has, one made
       for it: even notes when they divide the bar, otherwise steady notes with the last one held (or a rest). */
    /* notes in one bar of a rhythm (its cell repeated to fill the bar; 0 when it doesn't fill it exactly) */
    const notesIn=(id,v)=>{try{const one=()=>G.rhythmEvents({...o,measures:1,values:v||null},[id]);const a=one();if(a.some(e=>e.r!==id))return 0;return a.filter(e=>!e.rest).length}catch(e){return 0}};
    const fitBar=(side,codes,cur,v,lv)=>{if(!want[side].p||!codes.length)return null;const Ls=[...new Set(codes.map(c=>PL.stepsOf(PL.note(c)||{code:c}).length))];if(Ls.length!==1||Ls[0]<2)return null;const L=Ls[0];
      const fitsL=id=>{const n=notesIn(id,v);return n&&n%L===0};if(cur.length&&cur.every(fitsL))return[cur[0]];
      /* a rhythm you chose for this hand stays when it fits the pattern (even if "same rhythm" would give it the other hand's) */
      if(want[side].r&&fitsL(want[side].r))return[want[side].r];if(want[side].r)return null;
      const ok=rhythms(3,v).filter(r=>r.id!=="values"&&!r.mine).map(r=>r.id).filter(id=>{const n=notesIn(id,v);return n===L||n===2*L});
      const near=ok.filter(id=>(PL.rhythm(id).level||1)<=lv);if(near.length||ok.length)return[wany(near.length?near:ok,x=>x)];
      /* made for it, only from the note values ticked for this hand */
      const F=o.beats*2,TOK=[[8,"w"],[6,"h."],[4,"h"],[3,"q."],[2,"q"],[1.5,"e."],[1,"e"],[.5,"s"],[4/3,"q3"],[2/3,"e3"]],okL=l=>!v||v.lens.some(x=>Math.abs(x-l)<1e-6),
        tok=l=>{const t=TOK.find(([x])=>Math.abs(x-l)<1e-6);return t&&okL(l)?t[1]:null};
      const even=tok(F/L);if(even&&!even.endsWith("3"))return[Array(L).fill(even).join(" ")];
      for(const u of[2,1,.5]){if(u*L>F+1e-6||!tok(u))continue;const R=F-u*L,last=tok(u+R);if(last&&!last.endsWith("3"))return[[...Array(L-1).fill(tok(u)),last].join(" ")];
        if(v&&!v.rests)continue;let rest=R;const rs=[];for(const[x,t]of TOK.filter(([x,t])=>!t.endsWith("3")&&!t.endsWith(".")&&okL(x)))while(rest>=x-1e-6){rs.push("r"+t);rest-=x}if(rest<1e-6)return[[...Array(L).fill(tok(u)),...rs].join(" ")]}
      return even?[Array(L).fill(even).join(" ")]:null};
    {const effL=same&&o.hand==="both"?rr:lr,fr=o.hand!=="left"?fitBar("right",rpat,rr,want.right.v,diff):null,fl=o.hand!=="right"?fitBar("left",lpat,effL,want.left.v,o.hand==="left"?diff:Math.max(1,diff-1)):null;
      if(fr)rr=fr;if(fl)lr=fl;if(same&&(fr||fl)){if(fr&&fl&&fr[0]!==fl[0]||fl&&want.right.r||fr&&want.left.r)same=false;else if(fr)lr=rr;else rr=lr}var fitR=!!fr,fitL=!!fl}
    /* the pattern matrix plays the hand left to the app: the left hand under the melody, or a hand playing alone */
    let mxSide=MX&&q("qmx")&&q("qmx").checked?(o.hand!=="right"&&!want.left.p?"left":o.hand==="right"&&!want.right.p?"right":null):null;
    const mxRhy=mxSide?(()=>{const w=want[mxSide];
      /* the same rhythm in both hands: the matrix hand plays the right hand's rhythm (when it is one the matrix knows) */
      if(same&&o.hand==="both"){const ok=id=>id!=="values"&&PL.rhythm(id)&&!PL.rhythm(id).mine&&fit(id)&&fitsValues(PL.rhythm(id),want.right.v),sh=rr.filter(ok);if(sh.length)return sh;return rhythms(diff,want.right.v).map(r=>r.id).filter(ok)}
      if(w.r&&fit(w.r))return[w.r];const lv=mxSide==="left"&&o.hand==="both"?Math.max(1,diff-1):diff;
      return rhythms(lv,w.v).map(r=>r.id).filter(id=>id!=="values"&&!(PL.rhythm(id)||{}).mine&&fitsValues(PL.rhythm(id),w.v))})():null;
    /* no matrix rhythm uses the ticked note values: that hand is written the usual way */
    if(mxSide&&!mxRhy.length)mxSide=null;
    /* the B section of a 16-bar piece: another type from the same family, in its own rhythm, for contrast */
    const others=pool("right",rf).map(p=>p.id).filter(id=>!rpat.includes(id));
    const rpatB=exact("right")?rpat:others.length?[any(others)]:rpat;
    const rOthers=want.right.r&&fit(want.right.r)?[]:top.map(r=>r.id).filter(id=>id!=="values"&&!rr.includes(id)),rhythmsB=same||fitR?(o.hand==="left"?lr:[...new Set(rr)]):rOthers.length?[any(rOthers)]:[...new Set(rr)];
    return{...o,cat:"patterns",quick:true,song:true,rpatB,rhythmsB:o.hand==="left"?lr:rhythmsB,diff,style,styleName:g?g.name:"",family:o.hand==="left"?lf:rf,lfam:lf,prog:wany(G.STYLE_PROGS[style]||G.STYLE_PROGS[""],x=>"prog:"+x),
      /* the right hand plays a melody unless you chose a pattern for it */
      melody:o.hand!=="left"&&!want.right.p,mel:liking(),
      /* and with it, block chords in the left hand unless you chose a left-hand pattern */
      rFit:fitR,lFit:fitL,allPick:all,
      mxQuick:mxSide?{side:mxSide,rhy:mxRhy,lean:!!(q("qgap")&&q("qgap").checked)}:null,
      lblock:!(mxSide==="left")&&o.hand!=="right"&&(want.left.p==="fam:Block chords"||isBlockPick(want.left.p)||o.hand==="both"&&!want.right.p&&!want.left.p),
      rblock:o.hand!=="left"&&(want.right.p==="fam:Block chords"||isBlockPick(want.right.p)),lrFixed:!!(want.left.r&&fit(want.left.r)),rrFixed:!!(want.right.r&&fit(want.right.r)),
      rpat,lpat,handPicks:{right:want.right.p||want.right.r?1:0,left:want.left.p||want.left.r?1:0},
      values:o.hand==="left"?want.left.v:want.right.v,lvalues:want.left.v,
      /* a hand playing alone uses the rhythms meant for it */
      rhythms:o.hand==="left"?lr:[...new Set(rr)],lrhythms:o.hand==="both"&&!same?lr:null,blend:false,sync:same,harmony:true,barAligned:true};
  }
  /* pieces in the Music library lend their bars to the melodies too (read again when the library changes) */
  let libSeen="";
  function libraryPhrases(){if(typeof phraseBank==="undefined"||typeof library==="undefined")return;const l=library.list(),k=l.map(p=>p.id).join();if(k!==libSeen){libSeen=k;phraseBank.setLibrary(l)}}
  function options(){libraryPhrases();
    const o=advanced();if(q("mode").value==="matrix"&&MX)return{cat:"matrix",measures:o.measures,mxAllowed:MX.allowed()};return q("mode").value==="quick"?quickPick(o):o;
  }
  function advanced(){
    const span=h=>{const a=+q(h+"Lo").value,b=+q(h+"Hi").value;return[Math.min(a,b),Math.max(a,b)]};
    return{cat:kindOf(q("cat").value),family:famOf(q("cat").value),style:q("style").value,lfam:q("lfam").value,hand:q("hand").value,key:q("key").value,beats:+q("sig").value,measures:+q("count").value,lengths:ticked("len").map(v=>isNaN(v)?v:Number(v)),right:span("right"),left:span("left"),jump:+q("jump").value,ivs:ticked("iv").map(Number),together:q("together").value==="1",extra:q("extra").checked,quals:ticked("qual"),sevenths:q("sevenths").checked,invs:ticked("inv").map(Number),prog:q("prog").value,closest:q("closest").checked,lpat:tickedShown("lpat"),rpat:tickedShown("rpat"),rhythms:tickedShown("rhy").length||!noteValues()?tickedShown("rhy"):["values"],values:noteValues(),blend:q("blend").checked,sync:q("sync").checked};
  }
  /* the left hand's default accompaniment for each style, first one with types to offer wins */
  const LH_PREF={jazz:["Bass","Block chords","Stride"],blues:["Bass","Stride"],bossa:["Bass","Block chords"],pop:["Arpeggios","Bass","Broken chords"],classical:["Broken chords","Arpeggios","Waltz"],"":["Bass","Arpeggios","Broken chords"]};
  let lastStyle=null;   /* a new style picks that style's usual left-hand accompaniment */
  function refresh(){
    const h=q("hand").value,style=q("style").value,beats=+q("sig").value,main=h==="left"?"left":"right";
    const ok=side=>p=>suits(side)(p)&&PL.inStyle(p,style),has=(fam,side)=>PL.NOTES.some(p=>p.path[0]===fam&&ok(side)(p));
    /* offer only the families with types for the hand the category drives, in this style */
    q("cat").querySelectorAll("option[value^='fam:']").forEach(o=>o.hidden=o.disabled=!has(o.value.slice(4),main));
    if(q("cat").selectedOptions[0]&&q("cat").selectedOptions[0].disabled)q("cat").value=q("cat").querySelector("option[value^='fam:']:not([disabled])").value;
    const c=q("cat").value,quick=q("mode").value==="quick",matrix=q("mode").value==="matrix"&&!!MX,kind=quick?"quick":matrix?"matrix":kindOf(c),fam=famOf(c);
    $("srSetupBody").querySelectorAll("[data-for]").forEach(e=>e.hidden=!e.dataset.for.split(" ").includes(kind));
    q("modeTabs").querySelectorAll("button").forEach(b=>b.classList.toggle("sel",b.dataset.mode===q("mode").value));
    q("cat").parentElement.hidden=q("opts").hidden=quick||matrix;
    /* the matrix has its own hand, key and time axes, and places each hand itself */
    for(const f of["hand","key","sig"])q(f).parentElement.hidden=matrix;
    if(matrix){q("rightBox").hidden=q("leftBox").hidden=true;MX.refresh();
      q("modeNote").innerHTML="<small>Build exercises from any mix of the pattern axes: chord type, inversion, spacing, figure, inversion movement, rhythm, progression, key and hand.</small>";
      const n=MX.count();q("summary").textContent="Pattern matrix: "+(n>1?"up to "+n.toLocaleString()+" combinations ticked, a new one each exercise":"one combination ticked");q("warn").textContent="";lastStyle=style;return}
    q("modeNote").innerHTML=quick?"<small>Pick a genre and difficulty (easy: quarters and eighths; medium adds dotted and syncopated rhythms; hard adds sixteenths and triplets). Each exercise picks a chord progression in your key that suits the genre, and a pattern and rhythm for each hand. Choose exact patterns and rhythms under Advanced.</small>":"<small>Choose exactly what to read. Quick picks it for you from a genre.</small>";
    q("rightBox").hidden=q("rpatBox").hidden=h==="left";q("leftBox").hidden=q("lpatBox").hidden=h==="right";
    if(quick){q("qsyncRow").style.display=h==="both"?"":"none";q("rBox").hidden=h==="left";q("lBox").hidden=h==="right";
      for(const [k,side] of[["r","right"],["l","left"]]){const sel=q(k+"Pat");
        sel.querySelectorAll("option[value]:not([value=''])").forEach(op=>{const v=op.value;op.hidden=op.disabled=v.startsWith("fam:")?!PL.NOTES.some(p=>p.path[0]===v.slice(4)&&suits(side)(p)):!suits(side)(PL.note(v))});
        sel.querySelectorAll("optgroup").forEach(g=>g.hidden=![...g.children].some(op=>!op.disabled));
        if(sel.selectedOptions[0]&&sel.selectedOptions[0].disabled)sel.value="";
        const rs=q(k+"Rhy"),v=noteValues("nv"+k.toUpperCase());rs.querySelectorAll("option[value]:not([value=''])").forEach(op=>{const r=PL.rhythm(op.value);op.hidden=op.disabled=!PL.fitsTime(r,+q("sig").value)||!fitsValues(r,v)});
        if(rs.selectedOptions[0]&&rs.selectedOptions[0].disabled)rs.value=""}
      const g=PL.GENRES.find(x=>x.id===style);q("summary").textContent="Quick: "+(g?g.name:"any genre")+", "+q("diff").selectedOptions[0].textContent+" · "+G.describe(advanced()).split(" · ").slice(0,3).join(" · ")+" · new patterns and rhythms each time";q("warn").textContent="";lastStyle=style;return}
    if(fam){
      q("lfam").querySelectorAll("option").forEach(o=>o.hidden=o.disabled=!has(o.value,"left"));
      if(!has(q("lfam").value,"left")||(lastStyle!==null&&style!==lastStyle)){const pref=[...(beats===3?["Waltz"]:[]),...(LH_PREF[style]||LH_PREF[""])].find(f=>has(f,"left"));q("lfam").value=pref||q("lfam").querySelector("option:not([disabled])").value}
      const lf=h==="left"?fam:q("lfam").value;
      q("lfamBox").hidden=h!=="both";q("rpatHead").textContent="Right hand: "+fam;q("lpatHead").textContent=h==="both"?"Left hand":"Left hand: "+fam;
      const show=(n,side,f)=>{const list=boxes(n);list.forEach(e=>{const p=PL.note(e.value);e.parentElement.style.display=p&&p.path[0]===f&&ok(side)(p)?"block":"none"});
        /* a category always has something ticked */
        if(!list.some(e=>e.checked&&shown(e))){const first=list.find(shown);if(first)first.checked=true}};
      show("rpat","right",fam);show("lpat","left",lf);
      /* rhythms that fit the time signature and the style */
      const rl=boxes("rhy");rl.forEach(e=>{const r=PL.rhythm(e.value);e.parentElement.style.display=r&&PL.fitsTime(r,beats)&&PL.inStyle(r,style)&&fitsValues(r,noteValues())?"block":"none"});
      if(!rl.some(e=>e.checked&&shown(e))){const first=rl.find(shown);if(first)first.checked=true}
    }
    lastStyle=style;
    q("summary").textContent=(fam||G.CATS[c])+": "+G.describe(options());q("warn").textContent="";
  }
  q("modeTabs").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;q("mode").value=b.dataset.mode;refresh();save()});
  /* Known figures (mypatterns.js) can be saved while the app is open: their boxes and menu entries are
     rebuilt in place, keeping what was ticked */
  function syncMine(){
    const F=PL.mine.FAMILY,box=$("srSetupBody"),isMine=v=>String(v).startsWith("mine:");
    const kept=new Set([...box.querySelectorAll("input[type=checkbox]")].filter(e=>e.checked&&isMine(e.value)).map(e=>e.name+"="+e.value));
    const picked={};for(const k of["rPat","lPat","rRhy","lRhy","cat","lfam"])picked[k]=q(k).value;
    box.querySelectorAll("input[type=checkbox]").forEach(e=>{if(isMine(e.value))e.parentElement.remove()});
    box.querySelectorAll("option").forEach(o=>{if(isMine(o.value)||o.value==="fam:"+F||(o.parentElement===q("lfam")&&o.value===F))o.remove()});
    box.querySelectorAll("optgroup").forEach(g=>{if(g.label===F)g.remove()});
    const mineN=PL.NOTES.filter(p=>p.mine),mineR=PL.RHYTHMS.filter(r=>r.mine),add=(el,html,before)=>{const t=document.createElement("template");t.innerHTML=html;el.insertBefore(t.content,before||null)};
    const i=FAMS.indexOf(F);if(i>=0)FAMS.splice(i,1);if(mineN.length)FAMS.push(F);
    for(const [side,k] of[["right","r"],["left","l"]]){const l=mineN.filter(suits(side));
      add(q(k+"patBox"),libChecks(k+"pat",l,[],inFam));
      if(l.length)add(q(k+"Pat"),`<optgroup label="${esc(F)}"><option value="fam:${esc(F)}">any ${esc(F).toLowerCase()}</option>${l.map(p=>`<option value="${esc(p.id)}">${esc(p.path.slice(1).join(" › "))} · ${esc(p.code)}</option>`).join("")}</optgroup>`);
      add(q(k+"Rhy"),mineR.map(r=>`<option value="${esc(r.id)}">${esc(r.path.join(" › "))} · ${esc(r.code)}</option>`).join(""))}
    if(mineN.length){const g=[...q("cat").querySelectorAll("optgroup")].find(x=>x.label==="Patterns");if(g)add(g,`<option value="fam:${esc(F)}">${esc(F)}</option>`);
      if(mineN.some(suits("left")))add(q("lfam"),`<option value="${esc(F)}">${esc(F)}</option>`)}
    const rf=box.querySelector("input[name=sr-rhy]");if(rf){const fs=rf.closest("fieldset");add(fs,libChecks("rhy",mineR,[],r=>PL.rhythmSVG(r.code)+" "+esc(r.path.join(" › "))),fs.querySelector("small"))}
    box.querySelectorAll("input[type=checkbox]").forEach(e=>{if(isMine(e.value)&&kept.has(e.name+"="+e.value))e.checked=true});
    for(const k in picked){const sel=q(k);if([...sel.options].some(o=>o.value===picked[k]))sel.value=picked[k]}
    refresh();
  }
  addEventListener("patternlib-change",syncMine);
  $("srSetupBody").addEventListener("change",e=>{const m=e.target.id.match(/^sr-(right|left)(Oct|Lo|Hi)$/);
    if(m){if(m[2]==="Oct"){if(e.target.value){q(m[1]+"Lo").value=7*+e.target.value;q(m[1]+"Hi").value=7*+e.target.value+7}}else q(m[1]+"Oct").value=""}
    refresh();save()});
  refresh();
  const onStage=()=>!$("srStage").hidden;
  function screen(stage){$("srSetup").hidden=stage;$("srStage").hidden=!stage}
  function showReview(on){$("srPanel").hidden=!on||!$("sr-review").innerHTML;q("res").hidden=!$("sr-review").innerHTML}
  function names(){if(!ex)return"";const t=buildTimeline(ex.score),line=h=>ex.score.measures.map((m,i)=>{const g={};t.notes.filter(n=>n.m===i&&(n.staff===1)===h).forEach(n=>(g[n.rel]=g[n.rel]||[]).push(N[n.midi%12]));return Object.keys(g).sort((a,b)=>a-b).map(k=>g[k].join("+")).join(" ")||"rest"}).join(" | ");return"<p><b>Right:</b> "+line(true)+"<br><b>Left:</b> "+line(false)+"</p>"}
  function draw(){const t=++token;view=null;if(avgOn)avgOff();drawn=showSheet($("srSheet"),ex.xml,ex.score).then(v=>{if(t===token){view=v;sizeSheet(view,"fit")}})}
  /* a new exercise with whatever the settings say; false if they can't make one */
  function fresh(){
    stop();let made;try{made=G.generate(options())}catch(e){q("warn").textContent=e.message;q("msg").textContent=e.message;return false}
    ex=made;marks.clear();painted=[];q("review").innerHTML="";showReview(false);q("title").textContent=ex.opts.quick?(ex.opts.styleName||"Any genre")+" · "+ex.detail:(ex.opts.family||G.CATS[ex.opts.cat])+" · "+ex.label
    /* Pattern matrix, as players connect them: how many chord changes came from your playing */
    {const u=ex.opts.linkUse;if(u&&u.total){const C=window.corpusLinks,cs=Object.entries(u.corpus||{}),nc=cs.reduce((t,[,n])=>t+n,0);
      q("title").textContent+=" · "+u.used+" of "+u.total+" chord changes from your playing"+cs.map(([s,n])=>", "+n+" from "+(C&&C.sources[s]?C.sources[s].name:s)).join("")+(u.used+nc<u.total?" (the rest: nearest inversion)":"")}}
    q("msg").textContent=midi?"Look it over, then press Start.":"Connect your piano on the home screen to be scored.";rateReset();draw();aiImprove(ex,++aiToken);return true}
  /* AI melody: the exercise appears straight away with the rule-based melody; when the model has written its own
     bars 2-3 for each phrase (continuing bar 1 over the chords), the exercise is rebuilt with them, unless you've
     already started playing or moved on. If the model can't load, the rule-based melody stays. */
  let aiToken=0;
  async function aiImprove(made,token){
    const o=made.opts;if(!q("ai").checked||!o.quick||!o.melody||!made.rh||!made.form||typeof aiMelody==="undefined"||aiMelody.failed())return;
    const note=t=>{if(token===aiToken&&!run)q("msg").textContent=t};
    note(aiMelody.ready()?"AI is writing the melody…":"Loading the AI melody model (about 8 MB, first time only)…");
    try{
      const ai={},steps=o.beats*4,L=new Set();
      for(const [p,f] of made.form.entries()){const s=p*4;if(L.has(f[0])||s+2>=o.measures)continue;L.add(f[0]);
        const seed=G.seedNotes(o,made.rh[s]);if(!seed.length)continue;
        const chords=[0,1,2].map(k=>G.chordName(o,o.chords[s+k]));
        const temp=Math.max(.6,Math.min(1.3,.9*(o.mel&&o.mel.leap?Math.sqrt(o.mel.leap/.25):1)));
        ai[f[0]]=(await aiMelody.continueMelody(seed,steps,2*steps,chords,temp)).map(n=>({...n,start:n.start-steps,end:n.end-steps}))}
      if(token!==aiToken||run||looking||again||learn.listening())return;
      const next=G.generate({...o,fixedRH:G.aiBars(o,made.rh,ai),ai:true});
      ex=next;q("title").textContent=(ex.opts.styleName||"Any genre")+" · "+ex.detail+" · AI melody";painted=[];draw();
      note(midi?"AI melody ready. Look it over, then press Start.":"AI melody ready. Connect your piano on the home screen to be scored.")
    }catch(e){console.warn("AI melody",e);note("The AI melody couldn't load here, so this one uses the built-in melody.")}
  }
  function enter(){q("bpm2").value=q("bpm").value;q("metro2").checked=q("metro").checked;screen(true);center();if(!fresh()){screen(false)}}
  function back(){stop();leaveFull();screen(false);showReview(false)}
  function idle(){clearTimeout(again);again=null;clearInterval(looking);looking=null;q("go").textContent="▶ Start"}
  function stop(){if(run){const i=q("inf").checked;q("inf").checked=false;run.stop();q("inf").checked=i}else if(looking||again){token++;idle()}}
  function cancel(){clearInterval(looking);looking=null;if(run){run.cancel();run=null}idle()}
  function start(){
    if(!ex)return;for(const n of painted)colorNote(view,n,null);painted=[];marks.clear();clearGhosts(view);q("review").innerHTML="";showReview(false);q("go").textContent="■ Stop";
    let left=+q("look").value;const look=left,wrong=[],at=ex,timed=[];tpStart(at);
    const go=()=>{clearInterval(looking);looking=null;const bpm=Math.min(160,Math.max(30,+q("bpm").value||60));
      run=tempoRun({tl:buildTimeline(at.score),bpm,metronome:()=>q("metro").checked,adjust:+q("adj").value||0,
        onBeat:c=>q("msg").textContent=c.count?"Count-in: "+countWord(c.n-1,at.beats):"Measure "+(c.m+1)+", beat "+c.n,onMeasure:m=>markMeasure(view,m),
        onJudge:(kind,n,diff)=>{if(kind==="ok"&&diff!=null&&q("metro").checked){timed.push({n,ms:diff});if(q("live").checked)timingPlace.liveMark(view,n,diff,bpm)}
          if(kind==="wrong"){const w={m:n.m,midi:n.midi,rel:n.at};wrong.push(w);if(q("live").checked)ghost(view,w,at.opts.hand)}
          if(!q("live").checked)return;if(kind!=="missed"){marks.set(n.midi,kind==="ok"?"#2fbf71":"#e5484d");paint([...held.keys()])}if(n.rel!==undefined){colorNote(view,n,kind==="ok"?"#1a9c58":"#d92d35");painted.push(n)}},
        onEnd:r=>{run=null;idle();try{timingPlace.log(tpSrc(at),bpm,timed,tpGrid(at))}catch(e){console.warn("timing log",e)}marks.clear();paint([...held.keys()]);q("msg").textContent="Press Start to retry, or Next for a new one with the same settings.";
          if(!q("live").checked)for(const w of wrong)ghost(view,w,at.opts.hand);
          if(!r.expected||!(r.correct+r.wrong+r.extra)){q("msg").textContent="No playing was detected, so nothing was saved.";return}
          /* only the first full try at an exercise counts as sight reading */
          let info=null;if(!at.tried&&(r.correct||r.wrong||r.extra)){at.tried=true;const pat=at.tags?r.notes.map(n=>at.tags[n[0]+"|"+Math.round(n[6]*100)/100+"|"+n[1]+"|"+n[2]]||0):undefined;
            info=stats.addSight({opts:at.opts,cat:at.opts.cat,label:at.label,hand:at.opts.hand,key:at.opts.key,bpm,look,pat},r)}
          q("review").innerHTML=resultHTML(r,at.tried&&!info?"Retry (not counted in sight-reading stats)":"First read")+(info?info.html:"")+(q("names").checked?names():"");
          if(q("inf").checked&&!r.partial&&(r.correct||r.wrong||r.extra)){const last=r.accuracy;if(info&&info.praise)stats.cheer(info.praise);
            again=setTimeout(()=>{again=null;if(fresh())drawn.then(()=>{if(mode==="sight"&&onStage()&&!run){start();q("msg").textContent="Last one: "+last+"%. Next exercise. Press Stop to finish."}})},900);q("go").textContent="■ Stop";return}
          showReview(true);if(info&&info.praise)stats.cheer(info.praise)}});if(window.playhead&&q("metro").checked)playhead(view,()=>run)};
    if(left){q("msg").textContent="Study the music: "+left+"s";looking=setInterval(()=>{if(--left<=0)go();else q("msg").textContent="Study the music: "+left+"s"},1000)}else go();
  }
  /* ---- timing placement (Carter, 2026-12-06; timing-place.js): ⏱ Placement shows each played note's copy where it was
     played (metronome on); 📊 Average, only when not playing, shows where each note lands on average at a logged BPM
     for this exercise (retries). Never both at once. Every timed note is logged per exact BPM. ---- */
  var avgOn=false,avgBpm=null,avgLive=null;
  const tpSrc=at=>"sight:"+(at.tmId||(at.tmId=Date.now().toString(36)+Math.random().toString(36).slice(2,6)));
  const tpGrid=at=>at.tmGrid||(at.tmGrid=timingPlace.grid(buildTimeline(at.score)));
  function tpBpm(){return Math.min(160,Math.max(30,+q("bpm").value||60))}
  function tpStart(at){if(avgOn)avgOff();if(!view||!window.setTiming)return;setTiming(view,q("live").checked&&q("metro").checked?timingPlace.marks(buildTimeline(at.score),tpBpm(),tpGrid(at),null):[])}
  /* the average view turns live feedback off (Carter, 2026-12-06) and puts it back when it closes */
  function avgOff(){avgOn=false;q("tpavg").classList.remove("on");q("tpbox").innerHTML="";if(avgLive!==null){q("live").checked=q("live2").checked=avgLive;avgLive=null;save()}}
  function avgShow(){if(!view||!ex)return;setTiming(view,avgOn&&avgBpm?timingPlace.marks(buildTimeline(ex.score),avgBpm,tpGrid(ex),timingPlace.averages(tpSrc(ex),avgBpm)):[]);
    /* the notes whose timing needs work, in plain words (Carter, 2026-12-06) */
    const box=q("tpbox"),old=box.querySelector(".tpList");if(old)old.remove();if(!avgOn||!avgBpm)return;const L=timingPlace.problemNotes(tpSrc(ex),avgBpm,buildTimeline(ex.score)).slice(0,6);
    if(L.length)box.insertAdjacentHTML("beforeend",`<details class="tpList" open><summary>⏱ ${L.length} note${L.length>1?"s":""} to work on</summary><ul>${L.map(x=>"<li>"+x.text+"</li>").join("")}</ul></details>`)}
  q("tpavg").onclick=()=>{if(avgOn){avgOff();if(view)setTiming(view,[]);return}
    if(run||looking||again){q("msg").textContent="The average view is only for when you're not playing. Stop first.";return}
    if(!ex)return;avgOn=true;avgLive=q("live").checked;q("live").checked=q("live2").checked=false;save();for(const n of painted)colorNote(view,n,null);painted=[];marks.clear();paint([...held.keys()]);if(view)clearGhosts(view);q("tpavg").classList.add("on");
    const box=q("tpbox");box.innerHTML=timingPlace.picker(tpSrc(ex),avgBpm||tpBpm());const sel=box.querySelector("select");
    if(sel){avgBpm=+sel.value;sel.onchange=()=>{avgBpm=+sel.value;avgShow()}}else avgBpm=null;avgShow()};
  /* one Feedback switch (Carter, 2026-12-06): colours for right/wrong notes and the timing copies together */
  q("live2").checked=q("live").checked;q("live").addEventListener("change",()=>{q("live2").checked=q("live").checked});
  q("live2").onchange=()=>{q("live").checked=q("live2").checked;if(q("live").checked&&avgOn){avgOff();if(view)setTiming(view,[])}save();if(!q("live").checked&&view&&!run)setTiming(view,[])};
  /* ---- Listen: plays the exercise at the BPM shown (piano if connected, else the computer), ungraded, with the sheet following ---- */
  q("new").insertAdjacentHTML("afterend",`<button id="sr-listen" title="Hear the exercise. Nothing is scored.">🔊 Listen</button><select id="sr-lsound" title="Where the sound comes from"><option value="auto">piano if connected</option><option value="piano">piano</option><option value="computer">computer / headset</option></select>`);
  try{q("lsound").value=localStorage.getItem("srListenSound")||"auto"}catch(e){}
  q("lsound").onchange=()=>{try{localStorage.setItem("srListenSound",q("lsound").value)}catch(e){}};
  /* ---- rating a quick exercise: 👍 / 👎 plus optional tags; later exercises lean toward what you liked ---- */
  q("res").insertAdjacentHTML("afterend",`<span id="sr-rateBox" hidden><span>Rate it:</span><button id="sr-up" title="I liked this one">👍</button><button id="sr-down" title="Not for me">👎</button>${[["jumpy","Too jumpy"],["boring","Boring"],["nice","Nice melody"]].map(([v,t])=>`<label><input type="checkbox" name="sr-tag" value="${v}"> ${t}</label>`).join("")}<small id="sr-rated"></small></span>`);
  let rated=null;
  function rateReset(){rated=null;document.querySelectorAll("input[name=sr-tag]").forEach(e=>e.checked=false);q("rated").textContent="";q("up").classList.remove("sel");q("down").classList.remove("sel");q("rateBox").hidden=!(ex&&ex.opts.quick)}
  function rate(up){if(!ex)return;const o=ex.opts,tags=[...document.querySelectorAll("input[name=sr-tag]:checked")].map(e=>e.value);
    if(up===undefined){if(!rated)return;up=rated.up}
    const rec={t:rated?rated.t:Date.now(),up,tags,ai:!!o.ai,style:o.style||"",diff:o.diff,prog:o.prog,motifs:o.motifs||[],
      ids:[...(o.melody?[]:o.rpat||[]),...(o.blkFigs||[]).map(f=>"blk:"+f),...(o.lblock&&!(o.lpat||[]).every(c=>{const p=PL.note(c);return p&&p.path[0]==="Block chords"})?[]:o.lpat||[]),...(o.rhythms||[]),...(o.lrhythms||[]),"prog:"+o.prog,...(o.motifs||[]).flatMap(id=>["motif:"+id,"tune:"+id.split(":").slice(0,-1).join(":")])]};
    const all=ratings().filter(x=>!rated||x.t!==rated.t);all.push(rec);try{localStorage.setItem(RATE_KEY,JSON.stringify(all.slice(-500)))}catch(e){}
    if(typeof sharedRatings!=="undefined")sharedRatings.send(rec);
    rated=rec;q("up").classList.toggle("sel",up);q("down").classList.toggle("sel",!up);q("rated").textContent="Saved. Next exercises lean toward what you like."+(typeof sharedRatings!=="undefined"&&sharedRatings.on?" Shared anonymously so the app learns from everyone.":"")}
  q("up").onclick=()=>rate(true);q("down").onclick=()=>rate(false);document.querySelectorAll("input[name=sr-tag]").forEach(e=>e.onchange=()=>rate());
  const listenBpm=()=>Math.min(160,Math.max(30,+q("bpm").value||60));
  function stopListening(){if(learn.listening())learn.stopListen();q("listen").textContent="🔊 Listen"}
  function listenNow(){
    if(!ex)return;if(!view){q("msg").textContent="The sheet music is still loading.";return}
    if(run||looking||again)stop();stopListening();for(const n of painted)colorNote(view,n,null);painted=[];
    const l=learn.listen(buildTimeline(ex.score),{msq:60000/listenBpm(),view,sound:q("lsound").value,noPedal:true,detach:true,shape:true,swing:["jazz","blues"].includes(ex.opts.style)||!!ex.opts.swing,
      onEnd:why=>{q("listen").textContent="🔊 Listen";q("msg").textContent=why==="no-piano"?"Connect the piano, or choose computer / headset sound.":why==="no-sound"?"This browser can't play sound.":"Press Start when you're ready to play it."}});
    if(!l)return;q("listen").textContent="■ Stop listening";q("msg").textContent="Listening at "+listenBpm()+" BPM. Nothing is scored."+(l.usesPiano?"":" Sound is coming from the computer.")}
  q("listen").onclick=()=>learn.listening()?stopListening():listenNow();
  q("open").onclick=enter;$("srBack").onclick=()=>{stopListening();back()};q("new").onclick=()=>{stopListening();fresh()};q("go").onclick=()=>{stopListening();run||looking||again?stop():start()};
  q("res").onclick=()=>showReview(true);$("srClose").onclick=()=>showReview(false);$("srFs").onclick=toggleFull;
  q("bpm2").onchange=()=>{q("bpm").value=q("bpm2").value;save();if(learn.listening())learn.setListenSpeed(60000/listenBpm());if(run||looking){cancel();start()}};
  q("metro2").onchange=()=>{q("metro").checked=q("metro2").checked;save()};
  let timer;const refit=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(mode==="sight"&&onStage()&&view&&!run){painted=[];sizeSheet(view,"fit")}},300)};
  addEventListener("resize",refit);document.addEventListener("fullscreenchange",refit);
  function preset(o){
    screen(false);
    /* a Pattern matrix try: that exact combination ticked */
    if(o.opts&&o.opts.cat==="matrix"&&o.opts.mx&&MX){q("mode").value="matrix";MX.lock(o.opts.mx);if(o.opts.measures)q("count").value=o.opts.measures;refresh();save();q("warn").textContent="Filled in from your practice suggestion.";return}
    q("mode").value="advanced";
    if(o.opts){const s=o.opts,first=PL.note(((s.hand==="left"?s.lpat:s.rpat)||[])[0]),lf=PL.note((s.lpat||[])[0]);
      for(const[f,v]of[["cat",s.cat==="patterns"?"fam:"+(s.family||(first?first.path[0]:FAMS[0])):s.cat],["style",s.style||""],["lfam",s.lfam||(lf?lf.path[0]:q("lfam").value)],["hand",s.hand],["key",s.key],["sig",s.beats],["count",s.measures],["jump",s.jump],["together",s.together?"1":"0"],["prog",s.prog],["rightLo",s.right[0]],["rightHi",s.right[1]],["leftLo",s.left[0]],["leftHi",s.left[1]]])q(f).value=v;
      for(const f of["extra","sevenths","closest","blend","sync"])q(f).checked=!!s[f];for(const[g,v]of[["len",s.lengths],["iv",s.ivs],["qual",s.quals],["inv",s.invs],["lpat",s.lpat],["rpat",s.rpat],["rhy",s.rhythms]])if(v)document.querySelectorAll(`input[name=sr-${g}]`).forEach(e=>e.checked=v.map(String).includes(e.value));q("rightOct").value=q("leftOct").value=""}
    else{q("cat").value=o.cat==="patterns"?"fam:"+FAMS[0]:o.cat;q("hand").value=o.hand;if(o.lo!==undefined){q(o.hand+"Lo").value=o.lo;q(o.hand+"Hi").value=o.hi;q(o.hand+"Oct").value=""}}
    refresh();save();q("warn").textContent="Filled in from your practice suggestion."}
  /* one of Carter's patterns (such as a problem measure marked "needs practice") set up to drill in Advanced sight reading:
     its own family and hand, just that pattern ticked, and its rhythm when it has one; everything else stays as it was */
  /* id can also be a list of ids from one family (the Patterns page's "Practice the whole group") */
  function drill(id){
    const ids=[].concat(id).filter(i=>PL.NOTES.some(x=>x.id===i));id=ids.length>1?ids:ids[0];
    const p=PL.NOTES.find(x=>x.id===ids[0]);if(!p)return;const h=p.hand==="left"?"left":"right",o=advanced();
    const r=p.rhythmId&&PL.RHYTHMS.some(x=>x.id===p.rhythmId)?[p.rhythmId]:p.rhythm&&PL.RHYTHMS.find(x=>x.code===p.rhythm)?[PL.RHYTHMS.find(x=>x.code===p.rhythm).id]:o.rhythms;
    preset({opts:{...o,cat:"patterns",family:p.path[0],style:"",hand:h,[h==="left"?"lpat":"rpat"]:ids,rhythms:r,blend:false}});
    q("warn").textContent="Set up to practice “"+(ids.length>1?p.path.slice(1,-1).join(" › ")+"” ("+ids.length+" patterns)":p.path[p.path.length-1]+"”")+". Press Practice."}
  return{preset,drill,options,enter(){if(onStage()&&ex)draw()},
    leave(){if(learn.listening())learn.stopListen();stop();leaveFull();marks.clear();screen(false);showReview(false)},play(n){run&&run.note(n)},color:n=>marks.get(n),generate:G.generate};
})();
window.sight=sight;
