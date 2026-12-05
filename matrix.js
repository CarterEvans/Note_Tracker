/* ---- Pattern matrix (Carter, 2026-12-05) ----
   Every exercise is one cell of a matrix whose axes are agreed with Carter:
     chord type × starting inversion × spacing × chord-to-chord voice leading × figure (+ the note it starts on)
     × inversion movement within one chord (+ how often it moves) × how long each chord lasts × rhythm × time × feel
     × progression × key × hand (+ the left hand's own figure and rhythm when both hands play).
   In Sight reading → Pattern matrix you tick values on each axis: one ticked locks that axis, several (or none) let each
   exercise pick one. The cell an exercise used is kept with its first read (opts.mx), and every note carries its figure,
   rhythm and chord detail, so later parts (tagging your playing, the coverage map, the gap finder, and one day pooling
   data from other players) can count by axis.
   THE TAG FORMAT IS STABLE: axis ids and value ids below never change (new values may be added). tag(cell) gives
   "mx1;chord=dia7;inv=1;…" in AXES order; parse(tag) reads it back. */
const patternMatrix=(()=>{
  const VERSION=1,PL=window.patternLib;
  const PROGS={one:[0],"I-IV-V-I":[0,3,4,0],"ii-V-I":[1,4,0],"I-ii-V-I":[0,1,4,0],"I-V-vi-IV":[0,4,5,3],"I-vi-IV-V":[0,5,3,4],
    "I-vi-ii-V":[0,5,1,4],"iii-vi-ii-V":[2,5,1,4],"vi-IV-I-V":[5,3,0,4],"I-IV-I-V":[0,3,0,4],blues:[0,3,0,0,3,3,0,0,4,3,0,4]};
  /* [id, label, tonic letter (C=0), tonic pitch class, minor, key signature name used by the sheet, fifths] */
  const KEYS=[["C","C major",0,0,0,"C",0],["G","G major",4,7,0,"G",1],["D","D major",1,2,0,"D",2],["A","A major",5,9,0,"A",3],["E","E major",2,4,0,"E",4],["B","B major",6,11,0,"B",5],["Fs","F♯ major",3,6,0,"F♯",6],
    ["F","F major",3,5,0,"F",-1],["Bb","B♭ major",6,10,0,"B♭",-2],["Eb","E♭ major",2,3,0,"E♭",-3],["Ab","A♭ major",5,8,0,"A♭",-4],["Db","D♭ major",1,1,0,"D♭",-5],
    ["Am","A minor",5,9,1,"C",0],["Em","E minor",2,4,1,"G",1],["Bm","B minor",6,11,1,"D",2],["Fsm","F♯ minor",3,6,1,"A",3],["Csm","C♯ minor",0,1,1,"E",4],["Gsm","G♯ minor",4,8,1,"B",5],
    ["Ebm","E♭ minor",2,3,1,"G♭",-6],["Dm","D minor",1,2,1,"F",-1],["Gm","G minor",4,7,1,"B♭",-2],["Cm","C minor",0,0,1,"E♭",-3],["Fm","F minor",3,5,1,"A♭",-4],["Bbm","B♭ minor",6,10,1,"D♭",-5]];
  const RHY=()=>PL.RHYTHMS.filter(r=>!r.mine).map(r=>[r.id,r.path[r.path.length-1]]);
  /* the axes, in tag order. def = ticked the first time. only = shown only for that hand setting */
  const AXES=[
    {id:"chord",name:"Chord type",values:[["dia3","triads of the key"],["dia7","7th chords of the key"],["maj","major"],["min","minor"],["dim","diminished"],["aug","augmented"],["maj7","major 7th"],["dom7","dom 7th"],["min7","minor 7th"],["hdim7","half-dim 7th"],["dim7","diminished 7th"],["sus2","sus2"],["sus4","sus4"],["six","6th"],["add9","add9"]],def:["dia3"],
      note:"“Of the key” follows the progression (ii is minor, V is major…). A single type puts that type on every chord's root."},
    {id:"inv",name:"Starting inversion",values:[["0","root position"],["1","1st"],["2","2nd"],["3","3rd (4-note chords)"]],def:["0"]},
    {id:"space",name:"Spacing",values:[["close","close"],["open","open (spread)"],["octTop","octave on top"],["shell","shell 1-3-7"],["rootless","rootless 3-5-7-9"]],def:["close"],
      note:"Open voicings are wider than an octave, so they're played broken or as arpeggios, not as block chords. Shell and rootless need 7th or 6th chords."},
    {id:"lead",name:"Chord to chord",values:[["near","nearest inversion"],["same","same inversion"],["player","as players connect them"]],def:["near"],
      note:"“As players connect them” moves each chord the way it was played into the next one in your playing (Free play, recordings, Carter created patterns); a change nobody has played yet uses the nearest inversion."},
    {id:"fig",name:"Figure",values:[["block","block"],["rolled","rolled"],["brUp","broken up"],["brDown","broken down"],["brUpDown","broken up and back"],["alberti","Alberti (low-high-mid-high)"],
      ["arp1Up","arpeggio 1 octave up"],["arp1Down","arpeggio 1 octave down"],["arp1UpDown","arpeggio 1 octave up and back"],["arp2Up","arpeggio 2 octaves up"],["arp2Down","arpeggio 2 octaves down"],["arp2UpDown","arpeggio 2 octaves up and back"],
      ["arpAllUp","arpeggio all octaves up"],["arpAllUpDown","arpeggio all octaves up and back"],["split","bass then chord"],["stride","stride (low bass, chord)"],["octave","octave bass"],["rootFifth","root and fifth"],["passing","with passing notes"]],def:["block"]},
    {id:"start",name:"Broken figures start on",values:[["bottom","the lowest note"],["second","the 2nd note"],["third","the 3rd note"]],def:["bottom"]},
    {id:"move",name:"Inversion movement within a chord",values:[["stay","stay"],["climb","climb (root → 1st → 2nd…)"],["descend","descend"],["climbBack","climb and back"]],def:["stay"],
      note:"Each move the chord goes to its next inversion; an arpeggio or broken figure starts again from the new inversion."},
    {id:"step",name:"Movement step",values:[["beat","every beat"],["half","every half bar (4/4)"],["bar","every bar (chords lasting 2 bars)"]],def:["beat"]},
    {id:"harm",name:"Each chord lasts",values:[["1","1 bar"],["2","2 bars"]],def:["1"]},
    {id:"rhy",name:"Rhythm",values:RHY,def:["q"],rhythm:true},
    {id:"time",name:"Time",values:[["4","4/4"],["3","3/4"]],def:["4"]},
    {id:"feel",name:"Feel",values:[["straight","straight"],["swing","swing (heard in Listen)"]],def:["straight"]},
    {id:"prog",name:"Progression",values:[["one","one chord (I)"],["I-IV-V-I","I IV V I"],["ii-V-I","ii V I"],["I-ii-V-I","I ii V I"],["I-V-vi-IV","I V vi IV"],["I-vi-IV-V","I vi IV V"],["I-vi-ii-V","I vi ii V"],["iii-vi-ii-V","iii vi ii V"],["vi-IV-I-V","vi IV I V"],["I-IV-I-V","I IV I V"],["blues","12-bar blues"]],def:["I-IV-V-I"],
      note:"In a minor key the same numbers are read in minor (i iv V i…), with a major V."},
    {id:"key",name:"Key",values:KEYS.map(k=>[k[0],k[1]]),def:["C"]},
    {id:"hand",name:"Hand",values:[["R","right"],["L","left"],["both","both"]],def:["R"],note:"With both hands the right hand plays the figure and the left hand its own figure and rhythm below."},
    {id:"lfig",name:"Left hand figure (both hands)",values:[["root","held root"],["octave","octave"],["rootFifth","root and fifth"],["broken","broken 1-5-8-5"],["block","block chord"],["split","bass then chord"]],def:["root"],only:"both"},
    {id:"lrhy",name:"Left hand rhythm (both hands)",values:RHY,def:["h"],rhythm:true,only:"both"}];
  const AX=Object.fromEntries(AXES.map(a=>[a.id,a])),vals=a=>typeof a.values==="function"?a.values():a.values;
  const label=(axis,v)=>{const x=vals(AX[axis]).find(y=>y[0]===v);return x?x[1]:v};

  /* ---- the tag: a cell as a stable string, and back ---- */
  const keysFor=cell=>AXES.filter(a=>!a.only||cell.hand===a.only).map(a=>a.id);
  /* axes a cell doesn't say (a reading of your playing may not know them) are left out */
  const tag=cell=>"mx"+VERSION+";"+keysFor(cell).filter(k=>cell[k]!==undefined&&cell[k]!==null).map(k=>k+"="+cell[k]).join(";");
  const parse=s=>{const p=String(s||"").split(";");if(!/^mx\d+$/.test(p[0]))return null;const c={};for(const kv of p.slice(1)){const i=kv.indexOf("=");if(i>0)c[kv.slice(0,i)]=kv.slice(i+1)}return c};

  /* ---- music: keys, chords, voicings ---- */
  const L="CDEFGAB",WH=[0,2,4,5,7,9,11],MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10];
  const keyOf=id=>{const k=KEYS.find(x=>x[0]===id)||KEYS[0];return{id:k[0],name:k[1],let:k[2],pc:k[3],minor:!!k[4],sig:k[5],fifths:k[6]}};
  /* scale degree i (may run past 7) of a key: its letter (0-6) and pitch class. In minor, V and vii use the raised 7th */
  const deg=(K,i,raise)=>{const j=((i%7)+7)%7,sc=K.minor?MIN:MAJ;let pc=K.pc+sc[j];if(K.minor&&raise&&j===6)pc+=1;return{let:(K.let+j)%7,pc:((pc%12)+12)%12}};
  /* a chord tone: s semitones above the root, l letters above it (a 9th is l=8), n its name */
  const T=(s,l)=>({s,l,n:{0:"1",1:"2",2:"3",3:"4",4:"5",5:"6",6:"7",8:"9"}[l]});
  const TYPES={maj:[[0,0],[4,2],[7,4]],min:[[0,0],[3,2],[7,4]],dim:[[0,0],[3,2],[6,4]],aug:[[0,0],[4,2],[8,4]],maj7:[[0,0],[4,2],[7,4],[11,6]],dom7:[[0,0],[4,2],[7,4],[10,6]],
    min7:[[0,0],[3,2],[7,4],[10,6]],hdim7:[[0,0],[3,2],[6,4],[10,6]],dim7:[[0,0],[3,2],[6,4],[9,6]],sus2:[[0,0],[2,1],[7,4]],sus4:[[0,0],[5,3],[7,4]],six:[[0,0],[4,2],[7,4],[9,5]],add9:[[0,0],[4,2],[7,4],[14,8]]};
  const NAMES={"0,4,7":"maj","0,3,7":"min","0,3,6":"dim","0,4,8":"aug","0,4,7,11":"maj7","0,4,7,10":"dom7","0,3,7,10":"min7","0,3,6,10":"hdim7","0,3,6,9":"dim7"};
  const SEVENTHISH=["dia7","maj7","dom7","min7","hdim7","dim7","six"];
  /* the chord on scale degree r: root letter and pitch class, its tones, a 9th for rootless voicings, and its type */
  function chordOn(K,r,type){
    const raise=K.minor&&(r===4||r===6),root=deg(K,r,raise);let tones;
    if(type==="dia3"||type==="dia7"){tones=[0,2,4,6].slice(0,type==="dia3"?3:4).map(i=>{const x=deg(K,r+i,raise),s=((x.pc-root.pc)%12+12)%12;return T(s,i)})}
    else tones=(TYPES[type]||TYPES.maj).map(([s,l])=>T(s,l));
    const kind=NAMES[tones.map(t=>t.s).join()]||type;
    /* the 9th: a major 9th, or the key's own 9th over a chord of the key */
    const nine=type.startsWith("dia")?(()=>{const x=deg(K,r+1,raise);return T(((x.pc-root.pc)%12+12)%12+12,8)})():T(14,8);
    return{r,root,tones,kind,nine,type};
  }
  /* the tones a spacing uses, in close order from the root */
  function toneSet(c,space){
    if(space==="shell"){const sev=c.tones.find(t=>t.l===6||t.l===5);return sev?[c.tones[0],c.tones[1],sev]:null}
    if(space==="rootless"){if(!c.tones.some(t=>t.l===6||t.l===5))return null;return[...c.tones.slice(1),c.nine]}
    return c.tones;
  }
  const pcOf=(c,t)=>(c.root.pc+t.s)%12,letOf=(c,t)=>(c.root.let+t.l)%7;
  /* the pitch with pitch class pc nearest to target (the lower one on a tie) */
  const nearPc=(pc,target)=>{let m=target-((target-pc)%12+12)%12;return target-m>6?m+12:m};
  /* a close stack: tone k of the set in the bass at about bassTarget, the other tones in the octave above it, lowest first
     (so an add9 in root position is C D E G) */
  function stack(c,set,k,bassTarget){const bt=set[k],b=nearPc(pcOf(c,bt),bassTarget),out=[{m:b,t:bt,l:letOf(c,bt)}];
    for(const t of set){if(t===bt)continue;const m=b+(((pcOf(c,t)-b)%12+12)%12||12);out.push({m,t,l:letOf(c,t)})}
    return out.sort((x,y)=>x.m-y.m)}
  /* spacing applied to a close stack */
  function spaced(close,space){
    if(space==="open"){const v=close.map(x=>({...x}));if(v.length===3)v[1].m+=12;else v[v.length-2].m-=12;return v.sort((a,b)=>a.m-b.m)}
    if(space==="octTop")return[...close,{...close[0],m:close[0].m+12}];
    return close}
  /* a voicing: k = which tone of the set is in the bass, the close stack it comes from, the notes as played */
  const voicing=(c,set,k,bass,space)=>{const close=stack(c,set,((k%set.length)+set.length)%set.length,bass);return{k:((k%set.length)+set.length)%set.length,close,notes:spaced(close,space)}};
  /* the next inversion up (the lowest note goes up an octave) or down (the highest comes down) */
  const above=(c,set,k,b)=>{const t=set[((k%set.length)+set.length)%set.length];return b+(((pcOf(c,t)-b)%12+12)%12||12)};
  const stepUp=(c,set,v,space)=>voicing(c,set,v.k+1,above(c,set,v.k+1,v.close[0].m),space);
  const stepDown=(c,set,v,space)=>voicing(c,set,v.k-1,above(c,set,v.k-1,v.close[0].m)-12,space);
  const cost=(a,b)=>a.notes.length===b.notes.length?a.notes.reduce((s,x,i)=>s+Math.abs(x.m-b.notes[i].m),0):a.notes.reduce((s,x)=>s+Math.min(...b.notes.map(y=>Math.abs(y.m-x.m))),0);
  /* which inversion a voicing is, by the chord tone in its bass (0 root, 1 3rd, 2 5th, 3 7th or 6th, 4 the 9th) */
  const invOf=(c,v)=>{const b=v.notes[0].t,i=c.tones.findIndex(t=>t.l===b.l);return i<0?(b.l===8?4:0):i};

  /* ---- each hand's room: [lowest, highest] for the whole figure, and where its chords sit ---- */
  const ZONE={R:{lo:52,hi:96,soft:[57,86],home:62},L:{lo:28,hi:67,soft:[38,64],home:48}};

  /* ---- rhythm: a cell repeated across the bar, any gap filled with quarters and eighths ---- */
  function barRhythm(id,beats){const r=PL.rhythm(id);if(!r||!PL.fitsTime(r,beats))return null;
    const cell=PL.parseRhythm(r.code),T6=6,tk=v=>Math.round(v*T6),bar=beats*2*T6,cl=cell.reduce((t,x)=>t+tk(x.len),0),out=[];let at=0;
    while(at+cl<=bar){for(const x of cell){out.push({at:at/T6,len:x.len,rest:!!x.rest});at+=tk(x.len)}}
    while(at<bar){const l=bar-at>=2*T6?2:1;out.push({at:at/T6,len:l,rest:false,fill:true});at+=l*T6}
    return out}

  /* the chord changes made from players' links in the last exercise */
  let use={used:0,total:0,corpus:{}};
  function fromPlayer(prev,c,set,startV,space,Z){
    if(!window.matrixTag||set!==c.tones)return null;const l=matrixTag.linksFor(prev.r,c.r,c.tones.length);if(!l.length)return null;
    /* links leaving the chord in the inversion it's in now come first */
    const cur=String(startV.k),same=l.filter(x=>x.from.inv===cur),pool=same.length?same:l,x=pool[Math.random()*pool.length|0];
    const k=x.to.inv===null||x.to.inv===undefined?0:+x.to.inv;if(k>=set.length)return null;
    const v=voicing(c,set,k,startV.notes[0].m+(x.bass||0),space);v.src=x.src||"you";
    if(v.notes[0].m<Z.soft[0]-3||v.notes[v.notes.length-1].m>Z.soft[1]+3)return null;return v}
  class Bad extends Error{}
  const bad=m=>{throw new Bad(m)};
  /* ---- one hand's music for a cell: bars of {at,len,notes:[{m,l}],roll,x} ---- */
  function playHand(cell,K,chords,beats,measures,zoneId,figId,rhyId,isMain){
    const Z=ZONE[zoneId],full=beats*2,harm=+cell.harm||1,space=isMain?cell.space:"close";
    const rb=barRhythm(rhyId,beats);if(!rb)bad("That rhythm doesn't fit "+beats+"/4.");
    /* where the inversion moves: segment length in eighths (the whole chord when it stays) */
    const move=isMain?cell.move:"stay",seg=move==="stay"?harm*full:cell.step==="beat"?2:cell.step==="half"?(beats%2?bad("Half-bar steps need 4/4."):beats):(harm<2?bad("Moving every bar needs chords that last 2 bars."):full);
    const bars=[];let startV=null,firstBass=null,lowPrev=null,inst=0;
    for(let s=0;s*harm<measures;s++){const c=chords[s],set=toneSet(c,space);
      if(!set)bad("Shell and rootless voicings need 7th or 6th chords.");
      const n=set.length;let v;
      if(isMain){const inv=+cell.inv;if(inv>=n)bad("A 3rd inversion needs a 4-note chord.");
        /* the first chord sits in the middle of the hand; then nearest or same inversion (the same stays near where it began) */
        if(!startV){v=voicing(c,set,inv,Z.home,space);firstBass=v.notes[0].m}
        else if(cell.lead==="same")v=voicing(c,set,inv,firstBass,space);
        /* as players connect them: a link played from this chord (by degree) to the next sets the next chord's inversion
           and how far its bass moves; with none played yet, the nearest inversion */
        else if(cell.lead==="player"&&(v=fromPlayer(chords[s-1],c,set,startV,space,Z))){if(v.src==="you")use.used++;else use.corpus[v.src]=(use.corpus[v.src]||0)+1}
        else{let best=null,bc=Infinity;for(let k=0;k<n;k++)for(const b of[-12,0,12]){const x=voicing(c,set,k,startV.notes[0].m+b,space);
          const out=x.notes.reduce((t,y)=>t+Math.max(0,Z.soft[0]-y.m)+Math.max(0,y.m-Z.soft[1]),0),cc=cost(x,startV)*10+Math.abs(x.notes[0].m-startV.notes[0].m)+out*40;if(cc<bc){bc=cc;best=x}}v=best}
        if(startV&&cell.lead==="player")use.total++;
        startV=v}
      /* the segments of this chord and the voicing in each (movement), turning back at the edge of the hand's room */
      const segs=Math.ceil(harm*full/seg),vs=[];
      if(isMain){let cur=v,dir=move==="descend"?-1:1,cb=0;vs.push(cur);
        for(let i=1;i<segs;i++){if(move==="stay"){vs.push(cur);continue}
          if(move==="climbBack"){if(cb>=n-1){dir=-dir;cb=0}cb++}
          let nx=dir>0?stepUp(c,set,cur,space):stepDown(c,set,cur,space);
          const outside=x=>x.notes[0].m<Z.soft[0]-2||x.notes[x.notes.length-1].m>Z.soft[1]+2;
          if(outside(nx)&&move!=="climbBack"){dir=-dir;nx=dir>0?stepUp(c,set,cur,space):stepDown(c,set,cur,space)}
          cur=nx;vs.push(cur)}}
      /* the figure in each segment, the counter starting again in each */
      const lowRoot=(near)=>{const pc=c.root.pc;let r=nearPc(pc,near);while(r<Z.lo)r+=12;return r};
      const items=(V,rootAt)=>{const N=V.notes,len=N.length,one=x=>[x],mid=Math.floor(len/2);
        /* all octaves: from the lowest place the chord fits in the hand's room up as far as it goes */
        const arp=(oct,dir)=>{const base=(space==="octTop"?N.slice(0,-1):N);let sh=0,O;
          const top=base[base.length-1].m-base[0].m;
          if(oct==="All"){while(base[0].m+sh-12>=Z.lo)sh-=12;O=Math.max(1,Math.floor((Z.hi-base[0].m-sh-Math.max(0,top-12))/12))}
          else{O=+oct;while(base[0].m+sh+12*O>Z.hi&&base[0].m+sh-12>=Z.lo)sh-=12}
          const up=[];for(let o=0;o<O;o++)for(const x of base)up.push({...x,m:x.m+12*o+sh});up.push({...base[0],m:base[0].m+12*O+sh});
          const seq=dir==="Up"?up:dir==="Down"?[...up].reverse():[...up,...up.slice(1,-1).reverse()];return seq.map(one)};
        const f=figId;let list,rot=true;
        if(f==="block"||f==="rolled"){list=[N];rot=false}
        else if(f==="brUp")list=N.map(one);else if(f==="brDown")list=[...N].reverse().map(one);
        else if(f==="brUpDown")list=[...N,...N.slice(1,-1).reverse()].map(one);
        else if(f==="alberti")list=[0,len-1,mid,len-1].map(i=>[N[i]]);
        else if(/^arp/.test(f)){const m=f.match(/^arp(1|2|All)(UpDown|Up|Down)$/);list=arp(m[1],m[2])}
        else if(f==="split"){list=[[N[0]],N.slice(1)];rot=false}
        else if(f==="stride"){const b=lowRoot(N[0].m-12);list=[[{m:b,l:c.root.let}],N];rot=false}
        else if(f==="octave"){const r=lowRoot(rootAt);list=[[{m:r,l:c.root.let},{m:r+12,l:c.root.let}]];rot=false}
        else if(f==="rootFifth"){const r=lowRoot(rootAt),t5=c.tones.find(t=>t.l===4),fm=r+(t5?t5.s:7);list=[[{m:r,l:c.root.let}],[{m:fm,l:(c.root.let+4)%7}]];rot=false}
        else if(f==="passing"){/* every letter from the lowest note up an octave: chord tones as they are, the others from the key */
          const b=N[0],run=[];for(let i=0;i<=7;i++){const l=(b.l+i)%7,ct=c.tones.concat([c.nine]).find(t=>letOf(c,t)===l&&c.tones.includes(t));
            let pc=ct?pcOf(c,ct):(()=>{const j=((l-K.let)%7+7)%7;return deg(K,j,K.minor&&(c.r===4||c.r===6)).pc})();
            const prev=run.length?run[run.length-1].m:b.m-1;let m=prev+((pc-prev)%12+12)%12;if(m===prev)m+=12;if(i===0)m=b.m;run.push({m,l})}
          list=[...run,...run.slice(1,-1).reverse()].map(one)}
        /* the hand's own figures for the left hand under the right */
        else if(f==="root"){list=[[{m:lowRoot(rootAt),l:c.root.let}]];rot=false}
        else if(f==="broken"){const r=lowRoot(rootAt),t5=c.tones.find(t=>t.l===4),fm=r+(t5?t5.s:7);list=[[{m:r,l:c.root.let}],[{m:fm,l:(c.root.let+4)%7}],[{m:r+12,l:c.root.let}],[{m:fm,l:(c.root.let+4)%7}]];rot=false}
        else bad("Unknown figure "+f);
        /* the whole figure moves by octaves to stay inside the hand's room */
        {const all=list.flat().map(x=>x.m);let lo=Math.min(...all),hi=Math.max(...all),sh=0;
          while(hi+sh>Z.hi&&lo+sh-12>=Z.lo)sh-=12;while(lo+sh<Z.lo&&hi+sh+12<=Z.hi)sh+=12;if(sh)list=list.map(g=>g.map(x=>({...x,m:x.m+sh})))}
        if(rot&&cell.start!=="bottom"){const k=cell.start==="second"?1:2;if(list.length>k)list=[...list.slice(k),...list.slice(0,k)]}
        return list};
      /* the left hand under the right: a root near the last one, in the low part of the hand */
      let rootAt=Z.home-5;if(!isMain||["octave","rootFifth","root","broken"].includes(figId)){const r=nearPc(c.root.pc,lowPrev===null?Z.home-5:lowPrev);rootAt=Math.max(Z.lo+2,Math.min(Z.home+2,r));lowPrev=rootAt}
      let lhV=null;if(!isMain&&(figId==="block"||figId==="split")){const set3=c.tones.slice(0,Math.min(3,c.tones.length));lhV=voicing(c,set3,0,rootAt,"close")}
      const lists=isMain?vs.map(V=>items(V,rootAt)):[items(lhV||{notes:[{m:rootAt,l:c.root.let,t:c.tones[0]}]},rootAt)];
      inst++;
      for(let b=0;b<harm&&s*harm+b<measures;b++){const m=s*harm+b,bar=[];
        const cnt={};for(const e of rb){const t=b*full+e.at,si=Math.min(lists.length-1,Math.floor(t/seg+1e-9));
          if(e.rest){bar.push({at:e.at,len:e.len,rest:true});continue}
          const k=cnt[si]=(cnt[si]??-1)+1,L2=lists[si],notes=L2[k%L2.length],V=isMain?vs[si]:null;
          bar.push({at:e.at,len:e.len,notes:notes.map(x=>({m:x.m,l:x.l})),roll:figId==="rolled",i:inst,x:c.kind+"|"+(V?invOf(c,V):0),fill:!!e.fill})}
        bars[m]=bar}}
    /* one hand per staff: notes struck together within an octave, and everything inside the hand's room */
    for(const bar of bars)for(const e of bar){if(e.rest)continue;const ms=e.notes.map(x=>x.m);
      if(Math.max(...ms)-Math.min(...ms)>12)bad(figId==="block"||figId==="rolled"?"That voicing is wider than an octave, too wide for one hand as a block chord. Choose a broken figure or arpeggio for it.":"Notes played together are wider than an octave.");
      if(Math.min(...ms)<Z.lo-2||Math.max(...ms)>Z.hi+2)bad("The figure runs off the hand's part of the keyboard.")}
    return bars}

  /* ---- MIDI note and letter to the sheet's white-key number and sharp/flat ---- */
  function spell(m,l){const oct=Math.round((m-WH[l]-12)/12),alter=m-((oct+1)*12+WH[l]);return{d:oct*7+l,alt:alter}}

  /* ---- picking a cell from what's ticked ---- */
  const any=a=>a[Math.random()*a.length|0];
  function fitsCell(c){
    const four=["dia7","maj7","dom7","min7","hdim7","dim7","six","add9"].includes(c.chord);
    if((c.space==="shell"||c.space==="rootless")&&!SEVENTHISH.includes(c.chord))return false;
    if(c.inv==="3"&&(!four||c.space==="shell"))return false;
    if(c.move!=="stay"&&c.step==="half"&&c.time!=="4")return false;
    if(c.move!=="stay"&&c.step==="bar"&&c.harm!=="2")return false;
    if(c.space==="open"&&["block","rolled","stride"].includes(c.fig))return false;
    const fit=id=>{const r=PL.rhythm(id);return r&&PL.fitsTime(r,+c.time)};
    if(!fit(c.rhy))return false;if(c.hand==="both"&&!fit(c.lrhy))return false;
    return true}
  function draw(allowed){
    const pool=a=>{const v=(allowed&&allowed[a.id]&&allowed[a.id].length?allowed[a.id]:vals(a).map(x=>x[0])).filter(x=>vals(a).some(y=>y[0]===x));return v.length?v:vals(a).map(x=>x[0])};
    let c=null;for(let t=0;t<400;t++){const x={};for(const a of AXES)x[a.id]=any(pool(a));if(fitsCell(x)){c=x;break}}
    if(!c){const x={};for(const a of AXES)x[a.id]=pool(a)[0];return x}
    if(c.hand!=="both"){delete c.lfig;delete c.lrhy}
    return c}

  /* ---- the exercise ---- */
  function build(o){
    let cell=o.mx?{...o.mx}:null,tries=o.mx?1:40,why=null;
    for(let t=0;t<tries;t++){if(!o.mx)cell=draw(o.mxAllowed);
      try{return make(o,cell)}catch(e){if(!(e instanceof Bad))throw e;why=why||e.message}}
    throw Error(why?why+" (no ticked combination worked)":"No ticked combination worked.")}
  function make(o,cell){use={used:0,total:0,corpus:{}};
    const K=keyOf(cell.key),beats=+cell.time||4,measures=o.measures||8,harm=+cell.harm||1,degs=PROGS[cell.prog]||PROGS.one;
    const chords=[];for(let s=0;s*harm<measures;s++)chords.push(chordOn(K,o.mxDegs?o.mxDegs[s*harm]:degs[s%degs.length],cell.chord));
    const main=cell.hand==="L"?"L":"R";
    const hands={};hands[main]=playHand(cell,K,chords,beats,measures,main,cell.fig,cell.rhy,true);
    if(cell.hand==="both")hands.L=playHand(cell,K,chords,beats,measures,"L",cell.lfig,cell.lrhy,false);
    /* to the sheet's format: d = white-key number (C4 = 28), alt = its sharp or flat; p, r, i tag each note for scoring */
    const toBars=(bars,isMain)=>bars.map((bar,m)=>bar.map(e=>{if(e.rest)return{m,at:e.at,len:e.len,rest:true};
      const sp=e.notes.map(x=>spell(x.m,x.l)).sort((a,b)=>a.d-b.d);
      return{m,at:e.at,len:e.len,d:sp.map(x=>x.d),alt:sp.map(x=>x.alt),p:"mx:"+(isMain?cell.fig:"lh-"+cell.lfig),r:isMain?cell.rhy:cell.lrhy,i:e.i,v:"",x:e.x,roll:e.roll}}));
    const parts={1:hands.R?toBars(hands.R,main==="R"):null,2:hands.L?toBars(hands.L,main==="L"):null};
    const hand=cell.hand==="R"?"right":cell.hand==="L"?"left":"both";
    const opts={...o,cat:"matrix",family:"Pattern matrix",hand,key:K.sig,fifths:K.fifths,beats,measures,right:[28,42],left:[14,28],mx:cell,mxTag:tag(cell),swing:cell.feel==="swing",
      chords:chords.map(c=>c.r),keyName:K.name,linkUse:cell.lead==="player"?{...use,corpus:{...use.corpus}}:undefined};
    return{parts,opts}}


  /* ---- Quick sight reading (Carter, 2026-12-05): the accompaniment is a matrix cell chosen from the genre and difficulty.
     The piece's own chords (o.mxDegs, one per bar, with its cadences) replace the progression axis; chords connect as
     players connect them (your links, then the corpus, then the nearest inversion). lean: one exercise in three takes
     a combination from Matrix coverage's "Gaps to work on" when it fits what Quick can play. ---- */
  const QFIG={1:["block","brUp","brDown","split","octave","rootFifth"],2:["rolled","brUpDown","alberti","arp1Up","arp1Down","arp1UpDown","stride"],3:["arp2Up","arp2Down","arp2UpDown","arpAllUp","arpAllUpDown","passing"]};
  const QSTYLE={jazz:["block","stride","rootFifth","split","rolled"],blues:["stride","octave","rootFifth","block","split"],bossa:["block","rootFifth","split","rolled"],
    pop:["arp1Up","arp1UpDown","brUp","brUpDown","block","octave","arp2Up"],classical:["alberti","brUp","brUpDown","arp1Up","arp1UpDown","block","arp2UpDown"]};
  const BASSFIG=["octave","rootFifth","stride"];
  function quickAllowed(q,level){const d=level||q.diff||2,st=q.style||"",hand=q.hand,upTo=k=>[1,2,3].filter(x=>x<=d).flatMap(x=>k[x]);
    const jazzy=st==="jazz"||st==="bossa";
    const a={chord:jazzy?["dia7"]:d>=2&&st!=="classical"?["dia3","dia7"]:["dia3"],inv:["0","1","2","3"].slice(0,d+1),
      space:jazzy&&d>=2?["close","shell","rootless"]:["close","octTop","open"].slice(0,d),lead:["player"],
      fig:upTo(QFIG).filter(f=>hand==="L"||!BASSFIG.includes(f)),start:["bottom","second","third"].slice(0,d===3?3:1),
      move:d===1?["stay"]:d===2?["stay","climb","descend"]:["stay","climb","descend","climbBack"],step:q.beats===4?["beat","half"]:["beat"],harm:["1"],
      rhy:q.rhy&&q.rhy.length?q.rhy:undefined,time:[String(q.beats||4)],feel:[st==="jazz"||st==="blues"?"swing":"straight"],prog:[q.prog||"one"],key:[q.key||"C"],hand:[hand]};
    return a}
  function quick(q){const base=quickAllowed(q),pref=(QSTYLE[q.style]||[]).filter(f=>base.fig.includes(f));let why=null,gap=null;
    if(q.lean&&window.mxCoverage&&window.stats&&stats.data&&Math.random()<1/3){try{const wide=quickAllowed(q,3),g=mxCoverage.gaps(stats.data(),12).filter(x=>Object.entries(x.mx).every(([k,v])=>wide[k]&&wide[k].includes(String(v))));
      if(g.length)gap=g[Math.random()*Math.min(3,g.length)|0]}catch(e){}}
    for(let t=0;t<40;t++){const al={...base};
      if(gap&&t<20)for(const[k,v]of Object.entries(gap.mx))al[k]=[String(v)];
      else if(pref.length&&Math.random()<.6)al.fig=[any(pref)];else al.fig=[any(base.fig)];
      const cell=draw(al);if(!fitsCell(cell))continue;
      try{const x=make({...q.o,measures:q.measures,mxDegs:q.degs},cell);x.cell=cell;x.gap=gap&&t<20?gap:null;return x}catch(e){if(!(e instanceof Bad))throw e;why=why||e.message}}
    throw Error(why||"No matrix combination fit this exercise.")}
  /* a short description: the label groups tries with the same cell in Statistics */
  const RN=["I","II","III","IV","V","VI","VII"];
  function describe(o){const c=o.mx;if(!c)return"Pattern matrix";
    const K=keyOf(c.key),bits=[K.name,c.time+"/4",label("prog",c.prog),label("chord",c.chord),"start "+label("inv",c.inv),label("space",c.space),label("lead",c.lead),label("fig",c.fig)+(c.start!=="bottom"&&!["block","rolled","split","stride","octave","rootFifth"].includes(c.fig)?" from "+label("start",c.start):""),
      c.move==="stay"?"":label("move",c.move).replace(/ \(.*/,"")+" "+label("step",c.step),c.harm==="2"?"2 bars per chord":"","rhythm "+PL.rhythm(c.rhy).code,c.feel==="swing"?"swing":"",{R:"RH",L:"LH",both:"both hands"}[c.hand],
      c.hand==="both"?"LH "+label("lfig",c.lfig)+" in "+PL.rhythm(c.lrhy).code:""].filter(Boolean);
    return bits.join(" · ")}
  /* how a pattern id from a note's tag is named in Statistics → Patterns (level 0 = family) */
  const patName=(code,level)=>{const f=String(code).slice(3),lh=f.startsWith("lh-");return level<1?"Pattern matrix":"Pattern matrix › "+(lh?"left hand "+label("lfig",f.slice(3)):label("fig",f))};

  /* ---- the setup panel in Sight reading ---- */
  const STORE="srMatrix";
  const saved=()=>{try{return JSON.parse(localStorage.getItem(STORE))||null}catch(e){return null}};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  function html(){const s=saved()||{};
    return`<style>#sr-mxBox{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px;align-items:start}#sr-mxBox>p{grid-column:1/-1;margin:0}#sr-mxBox fieldset{margin:0}#sr-mxBox fieldset label{display:inline-block;margin:0 10px 0 0;line-height:1.8}#sr-mxBox legend button{font-size:12px;padding:1px 6px;margin-left:6px}#sr-mxBox fieldset small{display:block}</style>
    <div id="sr-mxBox" data-for="matrix"><p><small>Tick what to practice on each axis. One ticked value locks that axis; several (or none) let each exercise pick one, so Next gives a new combination. Each exercise remembers its combination, so later the app can map what you've covered.</small> <button type="button" id="sr-mxGap">🎯 Pick a gap for me</button> <small id="sr-mxGapMsg"></small></p>
    ${AXES.map(a=>{const on=s[a.id]||a.def;return`<fieldset data-mxaxis="${a.id}"${a.only?` data-mxonly="${a.only}"`:""}><legend>${esc(a.name)}<button type="button" data-mxall="${a.id}">all</button><button type="button" data-mxnone="${a.id}">none</button></legend>${vals(a).map(([v,t])=>`<label><input type="checkbox" name="sr-mx-${a.id}" value="${esc(v)}"${on.includes(v)?" checked":""}> ${a.rhythm?PL.rhythmSVG(PL.rhythm(v).code)+" ":""}${esc(t)}</label>`).join("")}${a.note?`<small>${esc(a.note)}</small>`:""}</fieldset>`}).join("")}</div>`}
  const allowed=()=>{const out={};for(const a of AXES)out[a.id]=[...document.querySelectorAll(`input[name="sr-mx-${a.id}"]`)].filter(e=>e.checked).map(e=>e.value);return out};
  const persist=()=>{try{localStorage.setItem(STORE,JSON.stringify(allowed()))}catch(e){}};
  function bind(root){root.addEventListener("click",e=>{if(e.target.closest("#sr-mxGap")){const msg=document.getElementById("sr-mxGapMsg"),g=window.mxCoverage&&window.stats&&stats.data?mxCoverage.gaps(stats.data(),8):[];
        /* a different gap each press */
        const x=g.length?g[(bind.gi=((bind.gi??-1)+1)%g.length)]:null;if(!x){if(msg)msg.textContent="No gaps found yet: sight read a few Pattern matrix exercises first.";return}
        lock(x.mx);if(msg)msg.textContent=x.kind+": "+x.title+". "+x.why;root.dispatchEvent(new Event("change",{bubbles:true}));return}
      const b=e.target.closest("button[data-mxall],button[data-mxnone]");if(!b)return;const id=b.dataset.mxall||b.dataset.mxnone;
      document.querySelectorAll(`input[name="sr-mx-${id}"]`).forEach(x=>x.checked=!!b.dataset.mxall);persist();root.dispatchEvent(new Event("change",{bubbles:true}))});
    root.addEventListener("change",e=>{if(e.target.name&&e.target.name.startsWith("sr-mx-"))persist()})}
  /* tick exactly one cell's values (for practicing one combination again) */
  function lock(cell){for(const a of AXES){if(cell[a.id]===undefined)continue;document.querySelectorAll(`input[name="sr-mx-${a.id}"]`).forEach(x=>x.checked=x.value===String(cell[a.id]))}persist()}
  /* how many combinations the ticks allow (before leaving out ones that don't fit together) */
  function count(){const al=allowed();let n=1;for(const a of AXES){if(a.only&&!(al.hand.length?al.hand:["R","L","both"]).includes(a.only))continue;n*=al[a.id].length||vals(a).length}return n}
  /* shows the left-hand axes only when both hands can come up */
  function refresh(){const al=allowed(),h=al.hand.length?al.hand:["R","L","both"];document.querySelectorAll("#sr-mxBox [data-mxonly]").forEach(f=>f.hidden=!h.includes(f.dataset.mxonly))}

  return{VERSION,AXES,KEYS,PROGS,quick,quickAllowed,tag,parse,label,draw,build,describe,patName,html,bind,allowed,lock,count,refresh,fitsCell,values:vals};
})();
window.patternMatrix=patternMatrix;
