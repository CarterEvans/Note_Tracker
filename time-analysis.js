/* Time analysis of a finished piece: Carter's rules (2026-12-05, spec doc "Free play: what gets measured and recorded").
   Works on the raw playing only after the piece is over:
   - every key keeps its own press, release and velocity; keys of one hand within 60 ms of each other (40 until Carter raised it, 2026-12-09) (≤150 ms in all)
     are one rolled chord, timed from its first key press (the roll itself is kept: spread and the gaps between keys)
   - the beat is followed through the whole piece, so the tempo of every beat is logged (speeding up / slowing down)
   - downbeats come from velocity (louder presses repeating at a steady spacing), with chord changes as extra evidence;
     that gives the time signature (2, 3 or 4 beats), bar lines and any pickup
   - a note's written value runs from its press to the next press in the same hand; a chord is held from its first key
     press until its last key is let go or the next chord starts; a key held into the next chord is its own note
   - a rest is written only when the silence lasts at least a full beat with no key down and the pedal up; shorter
     silences are articulation (how much of its value each note was held, in %)
   - the pedal is recorded on its own; notes ringing together under it are checked: a chord that can be named is logged
     as harmony built with the pedal, anything else is flagged as a clash (melody blur, chord blur or cluster)
   timeRead.analyse(notes,ped,opt): notes [{t,midi,dur,v,left}] (ms), ped [[t,down]]; opt.chordTimes = where chords
   changed (ms), opt.bpm = a starting tempo guess. Returns plain data (kept with the passage) and timeRead.text(a). */
const timeRead=(()=>{
  const GAP=60,SPAN=150,PCN=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
  const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
  const mean=a=>a.length?a.reduce((t,x)=>t+x,0)/a.length:0;
  const sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))};
  const r1=x=>Math.round(x*10)/10;

  /* keys pressed together: one press for rhythm (by hand, or across both hands for the beat) */
  function groupsOf(ns){const out=[];for(const n of ns){const g=out[out.length-1];
      if(g&&(n.t-g.last<GAP&&n.t-g.t<SPAN||n.roll&&g.ns.some(o=>o.roll===n.roll))){g.ns.push(n);g.last=n.t}else out.push({t:n.t,last:n.t,ns:[n]})}
    for(const g of out){g.v=Math.max(...g.ns.map(n=>n.v||0));g.spread=g.last-g.t;g.rel=g.ns.some(n=>n.dur==null)?null:Math.max(...g.ns.map(n=>n.t+n.dur))}
    return out}

  /* the beat through the piece: start from a tempo guess, then follow the presses beat by beat */
  function beatsOf(on,P0,endT){const beats=[on[0]];let P=P0,last=on[0],j=0;
    while(last+P<=endT+P*.5&&beats.length<5000){const pred=last+P;
      while(j<on.length&&on[j]<pred-.3*P)j++;
      let best=null;for(let k=j;k<on.length&&on[k]<=pred+.3*P;k++)if(best===null||Math.abs(on[k]-pred)<Math.abs(best-pred))best=on[k];
      const b=best!==null?pred+.8*(best-pred):pred;
      if(best!==null)P=Math.max(P0*.5,Math.min(P0*2,P*.5+(b-last)*.5));
      beats.push(b);last=b}
    return beats}
  /* the time at a position in beats (the inverse of posOf) */
  function timeAt(beats,p){const n=beats.length;if(p<=0)return beats[0]+p*(beats[1]-beats[0]);if(p>=n-1)return beats[n-1]+(p-n+1)*(beats[n-1]-beats[n-2]);const k=Math.floor(p);return beats[k]+(p-k)*(beats[k+1]-beats[k])}
  /* a time in beats from the first beat (between beats by straight line; past the end at the last beat length) */
  function posOf(beats){const n=beats.length,lastP=n>1?beats[n-1]-beats[n-2]:500;
    return t=>{if(t<=beats[0])return(t-beats[0])/(n>1?beats[1]-beats[0]:lastP);if(t>=beats[n-1])return n-1+(t-beats[n-1])/lastP;
      let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(beats[m]<=t)lo=m;else hi=m}return lo+(t-beats[lo])/(beats[hi]-beats[lo])}}
  /* snap to sixteenths or eighth-note triplets, whichever is nearer */
  const GRID=[0,.25,1/3,.5,2/3,.75,1];
  const snap=x=>{const f=Math.floor(x),r=x-f;let b=0,bd=9;for(const g of GRID){const d=Math.abs(r-g)-(g*4%1===0?.01:0);if(d<bd){bd=d;b=g}}return f+b};
  const VAL=[[4,"w"],[3,"h."],[2,"h"],[1.5,"q."],[1,"q"],[.75,"e."],[2/3,"q3"],[.5,"e"],[1/3,"e3"],[.25,"s"]];
  const valName=v=>{let b=VAL[0],bd=9;for(const x of VAL){const d=Math.abs(x[0]-v);if(d<bd){bd=d;b=x}}return bd<=Math.max(.06,b[0]*.1)?b[1]:r1(v)+" beats"};

  /* chords that can be named (for notes ringing together under the pedal) */
  const T={"":[0,4,7],m:[0,3,7],dim:[0,3,6],"+":[0,4,8],sus4:[0,5,7],sus2:[0,2,7],"7":[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],"m7♭5":[0,3,6,10],dim7:[0,3,6,9],
    "6":[0,4,7,9],m6:[0,3,7,9],add9:[0,2,4,7],madd9:[0,2,3,7],"9":[0,2,4,7,10],maj9:[0,2,4,7,11],m9:[0,2,3,7,10],"6/9":[0,2,4,7,9],mMaj7:[0,3,7,11],"7sus4":[0,5,7,10],
    "7(no5)":[0,4,10],"maj7(no5)":[0,4,11],"m7(no5)":[0,3,10],"9(no5)":[0,2,4,10],"maj9(no5)":[0,2,4,11]};
  function nameOf(pcs,bass){const set=[...new Set(pcs)].sort((a,b)=>a-b);if(set.length<3)return null;let best=null;
    for(let r=0;r<12;r++)for(const[s,iv]of Object.entries(T)){if(iv.length!==set.length)continue;const want=iv.map(x=>(x+r)%12).sort((a,b)=>a-b);
      if(want.every((x,i)=>x===set[i])){const score=(r===bass?2:0)-(s.includes("(")?1:0)-s.length*.01;if(!best||score>best.score)best={name:PCN[r]+s,score}}}
    return best&&best.name}
  const isCluster=pcs=>{const s=[...new Set(pcs)].sort((a,b)=>a-b);for(let i=0;i<s.length;i++){const a=s[i],b=s[(i+1)%s.length],c=s[(i+2)%s.length];if(((c-a+12)%12)<=2&&s.length>=3)return true}return false};

  function analyse(input,ped=[],opt={}){
    const notes=input.filter(n=>n&&n.midi!=null&&isFinite(n.t)).map(n=>({t:n.t,midi:n.midi,dur:n.dur==null?null:n.dur,v:n.v||0,left:n.left?1:0})).sort((a,b)=>a.t-b.t||a.midi-b.midi);
    if(notes.length<3)return null;
    /* rolled chords are found first, without the tempo, and count as one press (Carter, 2026-12-15, roll.js) */
    if(window.rolled)rolled.mark(notes);
    const pd=[...(ped||[])].map(([t,d])=>[t,d?1:0]).sort((a,b)=>a[0]-b[0]);
    const pedalAt=t=>{let s=0;for(const[x,d]of pd){if(x>t)break;s=d}return s};
    const pedalUpAfter=t=>{for(const[x,d]of pd)if(x>=t&&!d)return x;return Infinity};
    const pedalUpDuring=(a,b)=>{if(!pedalAt(a))return true;for(const[x,d]of pd)if(x>a&&x<b&&!d)return true;return false};
    /* presses (both hands) for the beat */
    const all=groupsOf(notes),on=all.map(g=>g.t);
    const endT=Math.max(...notes.map(n=>n.t+(n.dur||0)));
    let P0=opt.bpm?60000/opt.bpm:null;
    if(!P0){const b=window.matrixTag&&matrixTag.detectBpm?matrixTag.detectBpm(on):null;P0=b?60000/b:Math.max(250,Math.min(1500,median(on.slice(1).map((t,i)=>t-on[i]).filter(g=>g>80))*2||600))}
    /* the metronome was on: its tempo and time signature as they are, beats on its grid (Carter, 2026-12-06) */
    const force=opt.meter||(opt.metro&&opt.beats?(opt.beats===6?"6/8":opt.beats):null);
    let beats;if(opt.metro&&opt.bpm&&opt.t0!=null){const Pm=60000/opt.bpm*(force==="6/8"?1.5:1);beats=[];for(let b=opt.t0;b<=endT+Pm;b+=Pm)if(b>on[0]-Pm/2)beats.push(b);/* from the beat nearest the first note: one a whole beat before it made bar 1 start a beat early (Carter, 2026-12-17, Bennie and the Jets) */if(beats.length<2)beats=beatsOf(on,P0,endT)}
    else beats=beatsOf(on,P0,endT);
    /* compound time (6/8): presses between beats fall on thirds rather than halves */
    const thirds=bs=>{const ps=posOf(bs);let t3=0,t2=0;for(const t of on){const f=ps(t)%1;if(Math.abs(f-1/3)<.07||Math.abs(f-2/3)<.07)t3++;else if(Math.abs(f-.5)<.07)t2++}return{t3,t2}};
    if(force==="6/8"&&!opt.metro){/* a fast beat is the eighth note: follow the dotted quarter instead */
      const P=median(beats.slice(1).map((b,i)=>b-beats[i]));if(P&&60000/P>140)beats=beatsOf(on,P*3,endT)}
    /* 6/8 picked by hand over a beat that is the quarter (no threes between beats): the dotted quarter is 1.5 of them */
    if(force==="6/8"&&!opt.metro){const c=thirds(beats);if(c.t3<Math.max(2,c.t2)){const nb=[];for(let p=0;p<=beats.length-1+1e-9;p+=1.5)nb.push(timeAt(beats,p));if(nb.length>=2)beats=nb}}
    let pos=posOf(beats);
    const tempoOf=()=>beats.slice(1).map((b,i)=>Math.round(60000/(b-beats[i])*10)/10);let tempo=tempoOf();
    /* downbeats: velocity on each beat (main), chord changes (extra evidence) */
    const vs=all.map(g=>g.v).filter(v=>v>0),vMed=median(vs),vSd=Math.max(4,sd(vs));
    const accent=beats.map((b,k)=>{const P=k+1<beats.length?beats[k+1]-b:beats[k]-beats[k-1]||P0;let best=null;
      for(const g of all){if(Math.abs(g.t-b)<=.15*P&&(!best||Math.abs(g.t-b)<Math.abs(best.t-b)))best=g}return best?(best.v?best.v-vMed:0):-vSd*.5});
    const chg=new Set();for(const t of opt.chordTimes||[]){const p=pos(t),k=Math.round(p);if(Math.abs(p-k)<.25&&k>=0)chg.add(k)}
    const hasVel=vs.length>=4&&sd(vs)>=2;let meter=4,phase=0,conf=0;const cand=[];
    for(const m of[2,3,4])for(let p=0;p<m;p++){const D=[],O=[];let cD=0,cO=0;
      accent.forEach((a,k)=>{if(k<p&&k>0&&false)return;if((k-p)%m===0&&k>=p){D.push(a);if(chg.has(k))cD++}else{O.push(a);if(chg.has(k))cO++}});
      if(D.length<2)continue;const chW=(D.length?cD/D.length:0)-(O.length?cO/O.length:0);
      const s=(hasVel?(mean(D)-mean(O))/vSd:0)+.5*chW;cand.push({m,p,s})}
    const fm=force==="6/8"?2:+force||0;if(fm)for(let i=cand.length-1;i>=0;i--)if(cand[i].m!==fm)cand.splice(i,1);
    if(fm&&!cand.length){meter=fm}
    if(cand.length){cand.sort((a,b)=>b.s-a.s);let best=cand[0];
      /* 4 over 2 when 4 explains the accents nearly as well (bars of 4 are the more common reading) */
      if(best.m===2){const f=cand.find(c=>c.m===4&&c.p%2===best.p&&c.s>=best.s*.85);if(f)best=f}
      if(fm){meter=fm;phase=opt.metro?0:best.s>.15?best.p:0;conf=fm?9:r1(best.s)}else if(best.s>.15){meter=best.m;phase=best.p;conf=r1(best.s)}}
    let sig=meter+"/4";
    /* 3/4 or 6/8 from the same six eighths: in 6/8 the 4th eighth (half way through the bar) is the second strong one,
       in 3/4 beats 2 and 3 are. Then the beat becomes the dotted quarter (1.5 of the followed beats). */
    if(!fm&&meter===3&&hasVel){const vAt=p=>{const t=timeAt(beats,p),P=(beats[1]-beats[0])||P0;let best=null;for(const g of all)if(Math.abs(g.t-t)<=.12*P&&(!best||Math.abs(g.t-t)<Math.abs(best.t-t)))best=g;return best?best.v:null};
      const mid=[],sides=[];for(let k=phase;k+3<=beats.length-1;k+=3){const m_=vAt(k+1.5),a2=vAt(k+1),a3=vAt(k+2);if(m_!=null&&a2!=null&&a3!=null){mid.push(m_);sides.push(a2,a3)}}
      if(mid.length>=3&&mean(mid)-mean(sides)>=.5*vSd){const nb=[];for(let p=phase%1.5;p<=beats.length-1+1e-9;p+=1.5)nb.push(timeAt(beats,p));
        if(nb.length>=2){beats=nb;pos=posOf(beats);tempo=tempoOf();meter=2;phase=0;sig="6/8";conf=r1(Math.max(conf,(mean(mid)-mean(sides))/vSd))}}}
    if(force==="6/8")sig="6/8";else if(!fm&&(meter===2||meter===4)){const c=thirds(beats);if(c.t3>=4&&c.t3>=1.5*c.t2){sig="6/8";if(meter===4){meter=2;phase%=2}}}
    const lastOn=on[on.length-1]+1,bars=[];for(let k=phase;k<beats.length&&beats[k]<=lastOn;k+=meter)bars.push(Math.round(beats[k]));
    const where=p=>{const k=p-phase,bar=Math.floor(k/meter);return{bar:bar+1,beat:r1(k-bar*meter+1)}};
    /* note values, rests and articulation, hand by hand */
    const out=[],rests=[],rolls=[],held=[];
    for(const hand of[0,1]){const hs=groupsOf(notes.filter(n=>n.left===hand));
      hs.forEach((g,i)=>{const next=hs[i+1],nextT=next?next.t:null,keys=g.ns.map(n=>n.midi);
        const lastRel=g.rel??(nextT??g.t+P0);
        /* held: until the last key is let go or the next chord starts; keys held past that are their own (tied) notes */
        const heldEnd=nextT!=null?Math.min(lastRel,nextT):lastRel,tied=nextT!=null?g.ns.filter(n=>n.dur!=null&&n.t+n.dur>nextT+GAP).map(n=>n.midi):[];
        for(const n of g.ns)if(tied.includes(n.midi))held.push({midi:n.midi,hand:hand?"L":"R",from:r1(pos(n.t)),to:r1(pos(n.t+n.dur))});
        const p0=snap(pos(g.t)),slot=nextT!=null?nextT-g.t:null;
        const silent=nextT!=null&&!tied.length&&pos(nextT)-pos(heldEnd)>=.95&&pedalUpDuring(heldEnd,nextT)&&!notes.some(n=>n.left===hand&&n.t<nextT&&n.t+(n.dur||0)>heldEnd&&!g.ns.includes(n)&&n.t<heldEnd);
        let val,rest=null;
        /* the last note: its own length, to the nearest written value */
        if(nextT==null){const raw=pos(lastRel)-pos(g.t);val=VAL.reduce((a,x)=>Math.abs(x[0]-raw)<Math.abs(a[0]-raw)?x:a)[0]}
        else if(silent){/* the rest starts on the first beat line after the note is let go and fills whole beats */
          const pn=snap(pos(nextT)),rs=Math.max(p0+.25,Math.ceil(pos(heldEnd)-.1));
          if(pn-rs>=.95){val=rs-p0;const rv=pn-rs;rest={val:r1(rv),name:valName(rv),at:r1(rs)};rests.push({hand:hand?"L":"R",...rest,...where(rs)})}else val=Math.max(.25,pn-p0)}
        else val=Math.max(.25,snap(pos(nextT))-p0);
        const pct=slot?Math.round(Math.min(1,(heldEnd-g.t)/slot)*100):null;
        if(g.ns.length>1&&g.spread>0){const ks=[...g.ns].sort((a,b)=>a.t-b.t);rolls.push({t:Math.round(g.t),hand:hand?"L":"R",keys:ks.map(n=>n.midi),spread:Math.round(g.spread),gaps:ks.slice(1).map((n,k)=>Math.round(n.t-ks[k].t))})}
        out.push({t:Math.round(g.t),hand:hand?"L":"R",keys,pos:r1(p0),...where(p0),val:r1(val),name:valName(val),held:pct,rest,tied,roll:g.ns.length>1?Math.round(g.spread):null,v:g.v})})}
    out.sort((a,b)=>a.t-b.t);
    /* the pedal: notes ringing together under it */
    const ring=n=>{const rel=n.dur==null?null:n.t+n.dur;if(rel==null)return null;return pedalAt(rel)?pedalUpAfter(rel):rel};
    const pedChords=[],clashes=[];let prevFinger=null;
    for(let i=0;i<all.length;i++){const g=all[i],t=g.t+(g.last-g.t);if(!pedalAt(t)){prevFinger=null;continue}
      const sounding=notes.filter(n=>n.t<=t+1&&(()=>{const e=ring(n);return e==null?n.t>=g.t:e>t})()),fingers=notes.filter(n=>n.t<=t+1&&(n.dur==null?n.t>=g.t:n.t+n.dur>t));
      const sp=[...new Set(sounding.map(n=>n.midi%12))],fp=[...new Set(fingers.map(n=>n.midi%12))];
      const fName=nameOf(fp,Math.min(...fingers.map(n=>n.midi))%12);
      if(sp.length>fp.length&&sp.length>=3){const bass=Math.min(...sounding.map(n=>n.midi))%12,nm=nameOf(sp,bass),until=i+1<all.length?Math.min(all[i+1].t,pedalUpAfter(t)):pedalUpAfter(t),len=isFinite(until)?until-g.t:null;
        const ev={t:Math.round(g.t),pos:r1(pos(g.t)),...where(snap(pos(g.t))),pcs:sp.map(p=>PCN[p]),ms:len==null?null:Math.round(len)};
        const lastOf=a=>a[a.length-1];
        if(nm){const l=lastOf(pedChords);if(l&&l.name===nm&&l.endT>=g.t-1){l.ms=ev.ms==null?l.ms:Math.round(g.t-l.t+(ev.ms||0));l.endT=until}else pedChords.push({...ev,name:nm,endT:until})}
        else{const kind=prevFinger&&fName&&prevFinger!==fName?"chord blur":isCluster(sp)?"cluster":"melody blur";const l=lastOf(clashes);
          if(l&&l.kind===kind&&l.endT>=g.t-1){l.ms=ev.ms==null?l.ms:Math.round(g.t-l.t+(ev.ms||0));l.endT=until;l.pcs=[...new Set([...l.pcs,...ev.pcs])]}else clashes.push({...ev,kind,endT:until,beats:null})}}
      if(fName)prevFinger=fName}
    for(const x of[...pedChords,...clashes]){if(isFinite(x.endT))x.beats=r1(pos(x.endT)-pos(x.t));delete x.endT}
    /* tempo by bar, for the summary (every beat's tempo is kept in tempo[]) */
    const barT=[];for(let k=phase;k+meter<beats.length;k+=meter)barT.push(Math.round(60000*meter/(beats[k+meter]-beats[k])));
    const changes=[];for(let i=1;i<barT.length;i++){const d=(barT[i]-barT[i-1])/barT[i-1];if(Math.abs(d)>=.05)changes.push({bar:i+1+(phase?1:0),from:barT[i-1],to:barT[i],pct:Math.round(d*100)})}
    return{v:1,beats:beats.map(Math.round),tempo,bpm:Math.round(median(tempo)||60000/P0),range:tempo.length?[Math.round(Math.min(...tempo)),Math.round(Math.max(...tempo))]:null,
      meter,sig,forced:!!fm,metro:!!opt.metro,pickup:phase,conf,bars,barTempo:barT,changes,notes:out,rests,rolls,held,pedal:{events:pd.map(([t,d])=>[Math.round(t),d]),chords:pedChords,clashes},
      articulation:(()=>{const h=out.map(x=>x.held).filter(x=>x!=null);return h.length?{avg:Math.round(mean(h)),staccato:h.filter(x=>x<=60).length,legato:h.filter(x=>x>=90).length,n:h.length}:null})()}}

  function text(a){if(!a)return"";const parts=[a.bpm+" BPM"+(a.range&&a.range[1]-a.range[0]>=4?" ("+a.range[0]+"–"+a.range[1]+")":""),(a.sig||a.meter+"/4")+(a.pickup?", pickup of "+a.pickup+" beat"+(a.pickup>1?"s":""):""),a.bars.length+" bar"+(a.bars.length===1?"":"s")];
    const ch=a.changes.filter(c=>Math.abs(c.pct)>=8).slice(0,3);if(ch.length)parts.push(ch.map(c=>(c.pct>0?"speeds up":"slows down")+" at bar "+c.bar+" ("+(c.pct>0?"+":"")+c.pct+"%)").join(", "));
    if(a.rests.length)parts.push(a.rests.length+" rest"+(a.rests.length>1?"s":""));
    if(a.articulation)parts.push("notes held "+a.articulation.avg+"% of their value on average");
    if(a.rolls.length){const s=a.rolls.map(r=>r.spread);parts.push(a.rolls.length+" rolled chord"+(a.rolls.length>1?"s":"")+" ("+Math.round(median(s))+" ms typical spread)")}
    const p=a.pedal;if(p.chords.length)parts.push("pedal builds "+p.chords.map(c=>c.name).slice(0,4).join(", "));if(p.clashes.length)parts.push(p.clashes.length+" pedal clash"+(p.clashes.length>1?"es":"")+" ("+[...new Set(p.clashes.map(c=>c.kind))].join(", ")+")");
    return parts.join(" · ")}
  /* sheet music for a finished piece (Carter, 2026-12-06): every press and release moved onto a steady beat with the
     followed beats (so speeding up or slowing down doesn't change the note values), the first full bar starting a bar
     line, ready for sheetRender(). notes as for analyse(), a = its result */
  function sheet(input,ped,a){if(!a||!a.beats||a.beats.length<2)return null;const pos=posOf(a.beats),c=a.sig==="6/8",Q=500,unit=c?Q*1.5:Q,m=a.meter,ph=a.pickup||0;
    const sh0=ph?m-ph:0,T=t=>Math.max(0,(pos(t)+sh0)*unit),ev=[];
    /* keys pressed together (both hands, the same 60 ms / 150 ms rule as the analysis) are written as one chord at the first
       key's press, so a rolled chord isn't split into sixteenths when the beat is quick (Carter, 2026-12-09) */
    const ok=input.filter(n=>n&&n.midi!=null).sort((x,y)=>x.t-y.t),at=new Map();if(window.rolled)rolled.mark(ok);for(const g of groupsOf(ok))for(const n of g.ns)at.set(n,g.t);
    /* a rolled chord is written as one chord with the arpeggio sign (the 5th value marks it) */
    for(const n of ok){const t=T(at.get(n)),off=n.dur!=null?n.t+n.dur:null;ev.push([t,1,n.midi,n.v||70,n.roll?1:0]);if(off!=null)ev.push([Math.max(t+1,T(off)),0,n.midi])}
    for(const[t,d]of ped||[])ev.push([T(t),2,d?1:0]);ev.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
    return{bpm:60000/Q,beats:c?6:m,den:c?8:4,ev,len:ev.length?ev[ev.length-1][0]+Q:Q,pickup:!!ph,T}}
  /* how sure the guess is, in words */
  const sure=a=>a.metro?"from the metronome":a.forced?"your choice":a.conf>=1?"fairly sure":a.conf>=.4?"a guess":"a rough guess";
  return{analyse,text,nameOf,groupsOf,snap,valName,sheet,sure};
})();
window.timeRead=timeRead;
