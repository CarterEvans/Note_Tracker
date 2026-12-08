/* Learn mode: no metronome. Follows you through the chosen measures at your own pace,
   shows which measures are solid or rough, and advises what to practice next. */
const learn=(()=>{
  const KEY="pianoLearn",NEED=3,HOLD=30000;
  /* a move from one note (or chord) to the next is late when it takes 35% longer than your pace says and at least 120 ms more */
  const LATE_X=1.35,LATE_MS=120;
  const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}};
  const keep=l=>{try{localStorage.setItem(KEY,JSON.stringify(l.slice(-600)))}catch(e){}};
  const sameSection=(a,b)=>a.piece===b.piece&&a.hand===b.hand&&a.from===b.from&&a.to===b.to;
  /* clean runs in a row, newest first */
  function streak(list,s){let n=0;for(const a of list.filter(x=>sameSection(x,s)).reverse()){
    /* a run you started over without a mistake neither counts nor breaks the streak */
    if(!a.clean&&a.partial&&(a.measures||[]).every(x=>!x.wrong&&!x.skipped&&!x.back&&!x.hes&&!x.join))continue;if(!a.clean)break;n++}return n}
  function learned(list,piece){const out=new Map();for(const a of list)if(a.piece===piece&&streak(list,a)>=NEED)out.set(a.hand+"|"+a.from+"|"+a.to,{hand:a.hand,from:a.from,to:a.to});return[...out.values()].sort((a,b)=>a.from-b.from)}

  /* ---- following ---- */
  function steps(notes){const g=[];for(const n of [...notes].sort((a,b)=>a.at-b.at)){let s=g[g.length-1];if(!s||Math.abs(s.at-n.at)>.001)g.push(s={at:n.at,m:n.m,notes:[]});s.notes.push(n)}return g}
  /* an extra octave in the bass (Carter, 2026-12-04): a key one or two octaves from a left-hand note written at this (below middle C)
     step or the one before is a doubling, not a mistake, and is left out. other: the other hand's notes of the measure */
  const octaveOf=(m,near)=>m<60&&near.some(n=>n.staff>1&&n.midi!==m&&(n.midi-m)%12===0&&Math.abs(n.midi-m)<=24);
  function follower(notes,{wait=()=>true,now=()=>noteTime(),on=()=>{},done=()=>{}}={}){
    const st=steps(notes);let i,got,log,back,jump,rs=null,fwd=[];
    function reset(){i=0;got=new Map();jump=null;back={};fwd=[];log=st.map(()=>({time:null,first:null,wrong:[],missed:false,skipped:[],hands:{}}))}
    /* a step passed without some of its written notes: they are logged as skipped (Carter, 2026-12-06), not as wrong */
    function skip(j,g){const l=log[j];if(!l)return;l.missed=true;for(const n of st[j].notes)if(!(g&&g.has(n))&&!l.skipped.includes(n.midi))l.skipped.push(n.midi)}
    reset();
    const has=(k,m)=>st[k]&&st[k].notes.some(n=>n.midi===m);
    function accept(m,t){fwd=[];const s=st[i],l=log[i];for(const n of s.notes)if(n.midi===m){got.set(n,t);const h=n.staff>1?"L":"R";if(l.hands[h]===undefined)l.hands[h]=t;on("ok",n)}
      if(l.first===null){l.first=t;on("onset",{s,t,k:i})}if(s.notes.every(n=>got.has(n))){l.time=t;i++;got=new Map();on("step",st[i])}}
    const finish=complete=>{const r={steps:st,log,back,reached:i,complete};reset();done(r)};
    function moveOn(m,t){fwd.push({m,t});if(fwd.length>6)fwd.shift();
      const hit=ahead();if(!hit)return false;const old=i;for(const b of hit.use.slice(0,-1)){const w=log[old].wrong,x=w.lastIndexOf(b.m);if(x>=0)w.splice(x,1)}
      for(let j=old;j<hit.k;j++)skip(j,j===old?got:null);i=hit.k;got=new Map();const B=hit.use;fwd=[];on("ahead",{to:st[i],from:st[old],midis:B.map(b=>b.m)});
      for(const b of B){if(i>=st.length)break;if(!st[i].notes.some(n=>n.midi===b.m&&!got.has(n))){skip(i,got);i++;got=new Map();on("step",st[i]);if(!st[i])break}accept(b.m,b.t)}
      if(i>=st.length)finish(true);return true}
    /* the latest notes (newest last) read in order as steps k, k+1… a step may be partial before moving on */
    function ahead(){for(let n=Math.min(fwd.length,4);n>=2;n--){const B=fwd.slice(-n);
        for(let k=i+1;k<=i+2&&k<st.length;k++){let j=k,g=new Set(),ok=true,steps=1;
          for(const b of B){if(st[j]&&st[j].notes.some(x=>x.midi===b.m&&!g.has(x.midi))){g.add(b.m);continue}
            if(g.size&&st[j+1]&&st[j+1].notes.some(x=>x.midi===b.m)){j++;steps++;g=new Set([b.m]);continue}ok=false;break}
          if(ok)return{k,use:B}}}
      return null}
    return{steps:st,reset,
      current:()=>st[i],
      note(m){const t=now();let s=st[i];if(!s)return;
        /* starting over (Carter, 2026-12-04): the last note was the section's first note. If this one carries on from the
           start, you began again: the run so far is kept as far as you got and a new one starts, nothing counted wrong */
        if(rs){const R=rs;rs=null;
          if((st[0].notes.some(n=>n.midi===m&&n.midi!==R.m)||has(1,m))){finish(false);accept(R.m,R.t);s=st[i];if(!s)return}
          else{log[i].wrong.push(R.m);on("wrong",{midi:R.m,m:s.m,at:s.notes[0].rel})}}
        /* second note of an earlier spot: you went back to try again */
        if(jump&&(has(jump.to,m)&&!jump.whole||jump.whole&&has(jump.to+1,m))){const k=jump.whole?jump.to+1:jump.to,left=st[i].m;back[left]=(back[left]||0)+1;
          for(const e of jump.marks)e.splice(e.indexOf(jump.note),1);i=k;got=new Map();on("back",st[k],left);if(jump.whole)log[jump.to].time=jump.t;else got.set(st[k].notes.find(n=>n.midi===jump.note),jump.t);jump=null;accept(m,t);if(i>=st.length)finish(true);return}
        if(s.notes.some(n=>n.midi===m&&!got.has(n))){jump=null;accept(m,t);if(i>=st.length)finish(true);return}
        if(s.notes.some(n=>n.midi===m)){moveOn(m,t);return}
        if(octaveOf(m,[...s.notes,...(st[i-1]?st[i-1].notes:[])]))return;
        if(i>1&&has(0,m)){rs={m,t};return}
        /* you moved on without every written note (Carter, 2026-12-06: playing your own version of a song, a chord with a
           note left out or changed, kept the app waiting and every later chord counted wrong). When the notes played since
           it got stuck read as the next steps (at least 2 of them, in order, chords allowed to be partial), it moves there:
           the notes left out are marked missed and those 2 notes are not wrong. A single stray note never moves it. */
        if(moveOn(m,t))return;
        const l=log[i];l.wrong.push(m);on("wrong",{midi:m,m:s.m,at:s.notes[0].rel});
        jump=null;for(let k=i;k>=0;k--)if((k===0||st[k-1].m!==st[k].m)&&k<i&&has(k,m)){jump={to:k,note:m,t,whole:st[k].notes.length===1,marks:[l.wrong]};break}
        if(!wait()){let k=-1;for(let j=i+1;j<=i+3;j++)if(has(j,m)){k=j;break}
          if(k>0){l.wrong.pop();for(let j=i;j<k;j++)skip(j,j===i?got:null);i=k;got=new Map();accept(m,t)}else{skip(i,got);i++;got=new Map();on("step",st[i])}
          if(i>=st.length)finish(true)}},
      stop(){rs=null;if(i>0||log.some(l=>l.wrong.length||l.first!==null))finish(false);else{reset();done(null)}}
    };
  }


  /* ---- problem spotter (Carter, 2026-12-04): play anywhere in the piece without saying where. It finds the spot from
     the last few notes you played, follows you from there, and logs wrong notes, skipped notes, pauses and uneven timing
     per measure. Jump somewhere else and it loses you for a few notes, then finds you again; the wrong notes it heard
     while you moved don't count against the measure you left. ---- */
  const LOCK=4,LOOK=6,LOSE=3;
  /* notes: the practiced hand's notes of the whole piece (buildTimeline); other: the other hand's, which are ignored */
  function spotter(notes,{other=[],now=()=>noteTime(),on=()=>{}}={}){
    const st=steps(notes),where=new Map();st.forEach((s,k)=>s.notes.forEach(n=>{if(!where.has(n.midi))where.set(n.midi,[]);const w=where.get(n.midi);if(w[w.length-1]!==k)w.push(k)}));
    const otherIn=new Map();for(const n of other){if(!otherIn.has(n.m))otherIn.set(n.m,new Set());otherIn.get(n.m).add(n.midi)}
    /* the other hand's notes sounding around a step (within a beat), for its bass octaves */
    const otherNear=s=>other.filter(n=>Math.abs(n.at-s.at)<=1);
    const has=(k,m)=>!!st[k]&&st[k].notes.some(n=>n.midi===m),isOther=(mm,m)=>[mm-1,mm,mm+1].some(x=>otherIn.has(x)&&otherIn.get(x).has(m));
    const T={},TR={},tally=m=>T[m]||(T[m]={plays:0,wrong:0,missed:0,pause:0,pauseMs:[],uneven:0,heldPed:0,notes:0,passes:[]});
    /* a mistake counts in the session's totals and in this time through the measure (passes: one entry each time you
       come into it, kept so recent times through can count for more) */
    const bump=(m,f,d=1)=>{const x=tally(m);x[f]+=d;if(!x.passes.length)x.passes.push({wrong:0,missed:0,pause:0,uneven:0});const p=x.passes[x.passes.length-1];if(f in p)p[f]=Math.max(0,p[f]+d)};
    /* the sustain pedal only changes how notes sound: they are still judged by when each key goes down. A measure played
       with the pedal down from start to finish (never lifted) is counted, as that blurs the harmony (Carter, 2026-12-04) */
    let ped=false,pedAll=false;
    let pos=-1,got=new Set(),recent=[],bad=[],lastM=-1,prev=null,ratios=[],uneven=false,lost=null,lastPos=-1,pend=null,rest=null,heard=0,loop=null,entN=null;
    /* the start of the section being looped (the piece start otherwise): playing it again is starting over, not a mistake */
    const home=()=>loop?loop.a:0;
    /* the last eight notes while following: the measure of each wrong one, null for a right one. a run of wrong ones may mean you jumped */
    const hist=x=>{bad.push(x);if(bad.length>8)bad.shift()};
    /* how many of the latest notes line up with the score when the newest is in step k, read backwards (a skipped note or two is allowed) */
    /* keys struck more than 90 ms after the one before belong to a new chord: the same chord written twice in a row
       (Carter, 2026-12-04) is then read as two chords, not one */
    const CHORD_GAP=90;let fitAtK=0;
    function fit(k){let j=k,used=0,n=0,skip=0;fitAtK=0;
      for(let r=recent.length-1;r>=Math.max(0,recent.length-LOOK);r--){const m=recent[r].m,apart=r+1<recent.length&&recent[r+1].t-recent[r].t>CHORD_GAP;
        if(has(j,m)&&used<st[j].notes.length&&!(apart&&used&&j>0&&has(j-1,m))){n++;used++;if(j===k)fitAtK++;continue}
        for(let b=1;b<=2&&j-b>=0;b++)if(has(j-b,m)){j-=b;used=1;n++;skip+=b-1;break}}
      /* notes that line up, with skipped steps as a tie-break (the closest match wins) */
      return n*10-skip}
    function enter(k){const m=st[k].m;if(m!==lastM){if(lastM>=0&&pedAll&&ped)tally(lastM).heldPed++;tally(m).plays++;tally(m).passes.push({wrong:0,missed:0,pause:0,uneven:0});entN={m,n:tally(m).notes};lastM=m;uneven=false;pedAll=ped}}
    /* looping a section (Carter, 2026-12-04: looping measure 1 logged false mistakes in measure 2): after its last step
       the section starts again, rather than the music written after it */
    function advance(){if(loop&&pos===loop.z){pos=loop.a;got=new Set();lastPos=pos;prev=null;lastM=-1;enter(pos);on("step",st[pos]);return}
      pos++;got=new Set();lastPos=pos;if(pos>=st.length){pos=-1;lastM=-1;prev=null;on("end")}else{enter(pos);on("step",st[pos])}}
    /* the first key of step k went down at t: compare the time since the step before with your own pace */
    function started(k,t){on("onset",{s:st[k],t,k});
      if(prev&&prev.k===k-1){const d=st[k].at-st[k-1].at,dt=t-prev.t;
        if(d>0&&dt<HOLD){const pace=median(ratios.slice(-20)),want=pace*d,km=st[k].m,slow=ratios.length>=4&&dt>Math.max(2*want,want+700);
          if(ratios.length>=4){if(slow){bump(km,"pause");tally(km).pauseMs.push(Math.round(dt-want))}else if(!uneven&&Math.abs(dt/want-1)>.5){bump(km,"uneven");uneven=true}
            /* the exact note-to-note move (Carter, 2026-12-04): this step's first key came late against your own steady pace */
            const late=dt>want*LATE_X&&dt-want>=LATE_MS,r=TR[k]||(TR[k]={n:0,late:0,ms:0,h:[]});r.n++;if(late){r.late++;r.ms+=dt-want}r.h.push([late?1:0,Math.round(dt-want)])}
          if(!slow){ratios.push(dt/d);if(ratios.length>40)ratios.shift()}}}
      prev={k,t}}
    function locate(){
      /* starting from the top: the piece's opening chord, played first and on its own, is enough to find you there
         (a piece opening with two chords in a row would otherwise only be found on the second one) */
      const s0=st[0],top=lastPos<0&&s0.notes.length>=2&&recent.length===s0.notes.length&&new Set(recent.map(r=>r.m)).size===s0.notes.length&&recent.every(r=>has(0,r.m));
      let best=[0],bs=0;
      if(!top){if(recent.length<LOCK)return false;const c=where.get(recent[recent.length-1].m)||[];best=[];
        for(const k of c){const v=fit(k);if(v>bs){bs=v;best=[k]}else if(v===bs)best.push(k)}
        if(bs<LOCK*10-2)return false}
      /* a passage written more than once: the copy that carries on from where you just were, else the first */
      const k=top?0:best.find(x=>lastPos>=0&&x>=lastPos-1&&x<=lastPos+8)??best[0];
      /* wrong notes heard just before you were lost were you moving somewhere else, unless you came back to the same place */
      if(lost&&!(k>=lost.pos-1&&k<=lost.pos+4))for(const b of lost.bad)bump(b,"wrong",-1);lost=null;
      pos=k;got=new Set();prev=null;bad=[];enter(k);
      /* only the keys that line up with step k itself count as played there (not the chord before it) */
      fit(k);for(let r=recent.length-1;r>=0&&recent.length-r<=fitAtK;r--){const n=st[k].notes.find(n=>n.midi===recent[r].m&&!got.has(n));if(n)got.add(n)}
      /* the notes that found you were played at those steps: their onsets count for timing too (Carter, 2026-12-06: the
         first notes weren't registered), the steps before k as read back through the notes heard, then k itself */
      {const ons=[];let r=recent.length-fitAtK;if(r>=0&&r<recent.length)ons.push({s:st[k],t:recent[r].t,k});r--;
        for(let j=k-1;j>=0&&r>=0&&ons.length<LOOK;j--){let t0=null;while(r>=0&&has(j,recent[r].m)){t0=recent[r].t;r--}if(t0===null)break;ons.push({s:st[j],t:t0,k:j})}
        for(const o of ons.reverse())on("onset",o)}
      prev={k,t:recent[recent.length-1].t};on("found",st[k]);for(const n of got)on("ok",n);
      if(st[k].notes.every(n=>got.has(n)))advance();return true}
    return{steps:st,tally:()=>T,trans:()=>TR,at:()=>pos<0?null:st[pos],heard:()=>heard,
      pedal(d){ped=!!d;if(!d)pedAll=false},
      /* start following from the first step of measure m (0-based), for when it's known where you'll start */
      seek(m,to){const k=st.findIndex(x=>x.m>=m);if(k<0)return;let z=-1;if(to!=null)for(let j=k;j<st.length&&st[j].m<=to;j++)z=j;loop=z>=k&&!(k===0&&z===st.length-1)?{a:k,z}:null;pos=k;got=new Set();prev=null;bad=[];lastM=-1;pend=rest=null;enter(k);lastPos=k},
      note(m){const t=now();heard++;if(pos>=0)tally(st[pos].m).notes++;
        if(pos>=0&&!has(pos,m)&&isOther(st[pos].m,m))return;
        if(pos>=0&&!has(pos,m)&&(octaveOf(m,[...st[pos].notes,...(st[pos-1]?st[pos-1].notes:[])])||octaveOf(m,otherNear(st[pos]))))return;
        /* while looking for you, a key the practiced hand never plays (the other hand joining in) is left out of the search */
        if(pos<0&&!where.has(m))return;
        recent.push({m,t});if(recent.length>12)recent.shift();
        if(pos<0){locate();return}
        /* the last note was one written a step or two ahead. If this one carries on from there, you skipped ahead; if it
           belongs where you are (a stutter: wrong note, then the right one) or anywhere else, the last one was a wrong note.
           Nothing moves until this note decides it (Carter, 2026-12-04) */
        if(pend){const P=pend,s0=st[pos];pend=null;
          const here=s0.notes.some(n=>n.midi===m&&!got.has(n)),cont=st[P.j].notes.some(n=>n.midi===m&&n.midi!==P.m)||has(P.j+1,m)||has(P.j+2,m);
          if(cont&&!here){for(let i=pos;i<P.j;i++){bump(st[i].m,"missed",1);on("missed",st[i])}
            pos=P.j;got=new Set();prev=null;hist(null);enter(P.j);started(P.j,P.t);const n=st[P.j].notes.find(n=>n.midi===P.m);got.add(n);on("step",st[P.j]);on("ok",n);if(st[P.j].notes.every(n=>got.has(n)))advance()}
          else{bump(s0.m,"wrong",1);hist(s0.m);on("wrong",{midi:P.m,m:s0.m,at:s0.notes[0].rel})}}
        if(pos<0){locate();return}
        /* starting over from the top (Carter, 2026-12-04): the last note was the piece's first; if this one carries on from
           there, you're back at the beginning, and neither note counts as wrong */
        if(rest){const R=rest;rest=null;
          const A=home();if((st[A].notes.some(n=>n.midi===m&&n.midi!==R.m)||has(A+1,m))){
            pos=A;got=new Set();bad=[];lastM=-1;enter(A);const n=st[A].notes.find(n=>n.midi===R.m);got.add(n);prev={k:A,t:R.t};on("found",st[A]);on("ok",n);if(st[A].notes.every(n=>got.has(n)))advance();if(pos<0)return}
          else{bump(st[pos].m,"wrong",1);hist(st[pos].m);on("wrong",{midi:R.m,m:st[pos].m,at:st[pos].notes[0].rel})}}
        const s=st[pos],free=s.notes.find(n=>n.midi===m&&!got.has(n));
        if(free){if(!got.size)started(pos,t);got.add(free);hist(null);on("ok",free);if(s.notes.every(n=>got.has(n)))advance();return}
        /* the same key again, struck as a new chord (Carter, 2026-12-08: in a song of repeated chords, a chord played with a
           note left out kept the app on it, and every later chord went unmarked): that chord is done without the note left
           out, and this key starts the next one */
        if(has(pos,m)){const pk=recent[recent.length-2];if(!(got.size&&pk&&t-pk.t>CHORD_GAP&&has(pos+1,m)))return;
          bump(s.m,"missed",1);on("missed",s);advance();if(pos<0)return;const s2=st[pos],f2=s2.notes.find(n=>n.midi===m&&!got.has(n));
          if(f2){started(pos,t);got.add(f2);hist(null);on("ok",f2);if(s2.notes.every(n=>got.has(n)))advance()}return}
        if(pos>home()+2&&has(home(),m)){rest={m,t};return}
        /* a note written a step or two ahead: wait for the next note to tell a skip from a wrong note */
        for(let j=pos+1;j<=pos+2&&j<st.length;j++)if(has(j,m)){pend={j,m,t};return}
        /* the same notes are written somewhere else too (a repeated section) and this note carries on from there (the last six notes all line up there, none skipped): move over */
        for(const k of where.get(m)||[])if((k<pos-1||k>pos+2)&&recent.length>=LOOK&&fit(k)>=LOOK*10){for(const b of bad)if(b!==null)bump(b,"wrong",-1);pos=k;got=new Set();prev=null;bad=[];enter(k);const n=st[k].notes.find(n=>n.midi===m);got.add(n);on("found",st[k]);on("ok",n);if(st[k].notes.every(n=>got.has(n)))advance();return}
        bump(s.m,"wrong",1);hist(s.m);on("wrong",{midi:m,m:s.m,at:s.notes[0].rel});
        /* a wrong note or a stutter (wrong, then right) keeps you where you are. Only four or more wrong notes in a row that
           line up somewhere else in the piece mean you jumped there (Carter, 2026-12-04) */
        let streak=0;for(let i=bad.length-1;i>=0&&bad[i]!==null;i--)streak++;
        if(streak>=LOCK){let bs=0;for(const k of where.get(m)||[])if(k<pos-1||k>pos+2)bs=Math.max(bs,fit(k));
          if(bs>=LOCK*10-2){lost={pos,bad:bad.filter(x=>x!==null)};pos=-1;lastM=-1;prev=null;bad=[];on("lost");locate()}}},
      /* a measure only just reached (the loop start again, or the next measure) with no note played in it isn't a time through */
      stop(){if(entN){const x=T[entN.m];if(x&&x.notes===entN.n){x.plays--;x.passes.pop();if(!x.plays&&!x.wrong&&!x.missed)delete T[entN.m]}}entN=null;return T}};
  }
  /* saved totals per piece and hand, in this browser (localStorage "pianoSpots", in backups with the rest) */
  const SPOT_KEY="pianoSpots",spotAll=()=>{try{return JSON.parse(localStorage.getItem(SPOT_KEY))||{}}catch(e){return{}}},spotKey=(piece,hand)=>piece+"|"+hand;
  function spotSave(piece,hand,T,TR,st){const all=spotAll(),k=spotKey(piece,hand),d=all[k]||(all[k]={m:{},sessions:0});d.sessions++;d.at=Date.now();
    /* note-to-note moves, by the step they arrive at: [when, late 1/0, ms over your pace], the last 20 times */
    if(TR&&st){d.t=d.t||{};const nm=s=>s.notes.map(n=>noteName(n.midi)).join("+");
      for(const[j,r]of Object.entries(TR)){const a=st[j-1],b=st[j];if(!a||!b)continue;const o=d.t[j]||(d.t[j]={n:0,late:0,ms:0});
        o.m=b.m;o.fm=a.m;o.from=nm(a);o.to=nm(b);o.n+=r.n;o.late+=r.late;o.ms+=Math.round(r.ms);o.h=[...(o.h||[]),...r.h.map(x=>[Date.now(),...x])].slice(-20)}}
    for(const[m,x]of Object.entries(T)){if(!x.plays&&!x.wrong)continue;const o=d.m[m]||(d.m[m]={plays:0,wrong:0,missed:0,pause:0,uneven:0});
      for(const f of["plays","wrong","missed","pause","uneven","heldPed"])o[f]=(o[f]||0)+Math.max(0,x[f]||0);o.last=Date.now();if(x.pauseMs.length)o.pm=[...(o.pm||[]),...x.pauseMs].slice(-20);
      /* every time through, newest last: [when, wrong, skipped, pauses, uneven] (the last 30 are kept) */
      o.h=[...(o.h||[]),...x.passes.map(p=>[Date.now(),p.wrong,p.missed,p.pause,p.uneven])].slice(-30)}
    try{localStorage.setItem(SPOT_KEY,JSON.stringify(all))}catch(e){}return d}
  /* how much trouble each measure gives now (Carter, 2026-12-04: first attempts at a song shouldn't weigh as much as how
     you play it now). Each time through the measure is scored by its mistakes (uneven timing counts half) and the
     times through are averaged with the newest counting most: each step back in time counts half as much as the one
     after it (HALF = 1: the time before last counts half, the one before that a quarter…). So the last few times through decide, and early learning fades out.
     - red: about one mistake or more per time through, lately
     - yellow: some mistakes lately
     - off the list: the last two times through were clean, whatever came before
     Measures saved before this change have only totals; they count as one time through with their average. */
  const HALF=1;
  /* the note-to-note moves to work on: each time counts half as much as the one after it, off the list after two on time in a row */
  function lateMoves(d){if(!d||!d.t)return[];return Object.entries(d.t).map(([j,o])=>{const h=o.h||[];let w=0,lw=0,c=1;
      for(let i=h.length-1;i>=0;i--){w+=c;lw+=c*h[i][1];c/=2}const recent=h.slice(-6),late=recent.filter(x=>x[1]),ok2=h.length>=2&&!h[h.length-1][1]&&!h[h.length-2][1];
      return{j:+j,m:o.m,fm:o.fm,from:o.from,to:o.to,rate:w?lw/w:0,lateN:late.length,of:recent.length,ms:late.length?Math.round(late.reduce((a,x)=>a+x[2],0)/late.length):0,ok2}})
    .filter(x=>!x.ok2&&x.lateN>=2&&x.rate>=.3).sort((a,b)=>b.rate-a.rate||b.ms-a.ms)}
  function problems(d){if(!d)return[];return Object.entries(d.m).map(([m,x])=>{
    const h=x.h&&x.h.length?x.h:[[x.last||0,x.wrong/Math.max(1,x.plays),x.missed/Math.max(1,x.plays),x.pause/Math.max(1,x.plays),x.uneven/Math.max(1,x.plays)]];
    const score=p=>p[1]+p[2]+p[3]+p[4]*.5;let sw=0,sb=0;h.forEach((p,i)=>{const w=Math.pow(.5,(h.length-1-i)/HALF);sw+=w;sb+=w*score(p)});
    const rate=sw?sb/sw:0,clean=h.length>=2&&h.slice(-2).every(p=>!score(p)),recent=h.slice(-5),bad=recent.reduce((a,p)=>a+score(p),0);
    return{...x,m:+m,bad,rate,recentPasses:recent.length,colour:clean||rate<.15?"green":rate>=.75&&h.length>=2?"red":"yellow",
      wrong:recent.reduce((a,p)=>a+p[1],0),missed:recent.reduce((a,p)=>a+p[2],0),pause:recent.reduce((a,p)=>a+p[3],0),uneven:recent.reduce((a,p)=>a+p[4],0),plays:recent.length}})}

  /* ---- judging one run ---- */
  function judge(r){
    const {steps:st,log}=r,units=[],gaps=[];
    for(let k=1;k<st.length;k++){const a=log[k-1].time,b=log[k].first,d=st[k].at-st[k-1].at;if(a!==null&&b!==null&&d>0){const dt=b-a;if(dt<HOLD){units.push(dt/d);gaps.push({k,dt,d})}}}
    /* a pause (Carter, 2026-12-06) is logged as a pause and its length kept out of your pace */
    const isPause=(g,p)=>g.dt>Math.max(2*p*g.d,p*g.d+700),p0=median(units),pace=median(gaps.filter(g=>!isPause(g,p0)).map(g=>g.dt/g.d))||p0,M=new Map(),of=m=>M.get(m)||M.set(m,{m,steps:0,wrong:0,skipped:0,skippedNotes:[],played:[],hands:{R:0,L:0},hes:0,join:0,back:0,dev:[],apart:[],pauseMs:[]}).get(m);
    st.forEach((s,k)=>{const l=log[k];if(l.first===null&&!l.wrong.length&&!l.missed)return;const x=of(s.m);x.steps++;const sk=(l.skipped||[]).length||(l.missed?1:0),bad=l.wrong.length;x.wrong+=bad;x.skipped+=sk;x.skippedNotes.push(...(l.skipped||[]));x.played.push(...l.wrong);
      if(bad)for(const h of new Set(s.notes.map(n=>n.staff>1?"L":"R")))x.hands[h]+=bad;
      if(l.hands.R!==undefined&&l.hands.L!==undefined)x.apart.push(Math.abs(l.hands.R-l.hands.L))});
    for(const g of gaps){const s=st[g.k],x=of(s.m),want=pace*g.d;
      if(isPause(g,pace)){if(st[g.k-1].m!==s.m)x.join++;else x.hes++;x.pauseMs.push(Math.round(g.dt-want))}else x.dev.push(Math.abs(g.dt/want-1))}
    for(const[m,c]of Object.entries(r.back))of(+m).back+=c;
    const measures=[...M.values()].sort((a,b)=>a.m-b.m).map(x=>{const uneven=x.dev.length>=3&&avg(x.dev)>.35,apart=x.apart.length>=2&&avg(x.apart)>150,bad=x.wrong+x.back>=2||x.hes>=2;
      return{m:x.m,wrong:x.wrong,skipped:x.skipped,skippedNotes:x.skippedNotes,played:x.played,hands:x.hands,hes:x.hes,join:x.join,back:x.back,pauseMs:x.pauseMs,uneven,apart,colour:bad?"red":x.wrong||x.skipped||x.back||x.hes||x.join||uneven||apart?"yellow":"green"}});
    const clean=r.complete&&measures.every(x=>!x.wrong&&!x.skipped&&!x.back&&!x.hes&&!x.join);
    const times=log.map(l=>l.first).filter(v=>v!==null);let seconds=0;for(let k=1;k<times.length;k++){const d=times[k]-times[k-1];if(d<HOLD)seconds+=d/1000}
    return{measures,clean,pace:Math.round(pace),partial:!r.complete,seconds:Math.round(seconds)};
  }

  /* ---- advice ---- */
  const NAMES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],noteName=m=>NAMES[m%12]+(Math.floor(m/12)-1);
  function advise(run,s,list){
    const out=[],add=(why,hand,from,to,hear)=>out.push({why,hand,from,to,hear}),run_=run.measures,n=streak(list,s);
    if(n>=NEED){add("Learned: "+n+" clean run-throughs in a row. You're ready to refine it with the metronome.",s.hand,s.from,s.to);
      const next=learned(list,s.piece).find(x=>x.hand===s.hand&&(x.to===s.from-1||x.from===s.to+1));
      if(next)add("Measures "+next.from+"–"+next.to+" are learned too. Practice them together.",s.hand,Math.min(next.from,s.from),Math.max(next.to,s.to));return out}
    const weight=x=>3*x.wrong+(x.skipped||0)+3*x.back+2*x.hes+2*x.join+(x.uneven?1:0)+(x.apart?1:0),worst=[...run_].filter(x=>weight(x)>0).sort((a,b)=>weight(b)-weight(a));
    for(const x of worst.slice(0,3)){const no=x.m+1;
      if(x.wrong||x.back){const common=x.played.sort((a,b)=>x.played.filter(v=>v===b).length-x.played.filter(v=>v===a).length)[0],{R,L}=x.hands,one=s.hand==="both"&&(R>=2*L+1||L>=2*R+1)?(R>L?"right":"left"):null;
        add("Measure "+no+": "+(x.wrong?x.wrong+" wrong note"+(x.wrong>1?"s":"")+(common!==undefined?" (you played "+noteName(common)+")":""):"you went back to retry")+". "+(one?"The "+one+" hand is causing it, so loop that hand alone.":"Loop just this measure until it feels easy, then add its neighbours."),one||s.hand,no,no)}
      else if(x.join)add("The join into measure "+no+" stalls. Loop from just before it to just after.",s.hand,Math.max(s.from,no-1),no);
      else if(x.hes)add("Measure "+no+": you pause inside it. Loop it slowly and look one note ahead.",s.hand,no,no);
      else if(x.apart)add("Measure "+no+": your hands aren't landing together. Play it slowly and press both at once.",s.hand,no,no);
      else add("Measure "+no+": the notes are right but the rhythm is uneven. Hear it, then play it again.",s.hand,no,no,true)}
    if(s.hand==="both"&&worst.filter(x=>x.colour==="red").length>=Math.max(2,run_.length/2)){add("Much of this section is rough with both hands. Learn the right hand alone first.","right",s.from,s.to);add("Then the left hand alone.","left",s.from,s.to)}
    else if(worst.length&&run_.length>4&&s.to-s.from>3)add("This is a long section. A shorter piece of it will settle faster.",s.hand,worst[0].m+1,Math.min(s.to,worst[0].m+2));
    if(!worst.length)add(run.partial?"Clean as far as you got. Play to the end for it to count.":"Clean run. "+(NEED-n)+" more in a row and it's learned.",s.hand,s.from,s.to);
    return out;
  }

  /* ---- the session on the practice screen ---- */
  const COL={green:"#2fbf71",yellow:"#e0b13c",red:"#e5484d"};
  let ctx=null,f=null,runs=0,painted=[],last=null;
  /* live feedback off (Carter, 2026-12-04): no colours at all on the sheet while you play */
  const liveOn=()=>!ctx||!ctx.live||ctx.live();
  function paintMeasures(view,measures){
    if(!view||!view.box)return;if(measures.length&&!liveOn())measures=[];view.box.querySelectorAll(".lm").forEach(e=>e.remove());view.box.querySelectorAll(".pm").forEach(e=>e.style.boxShadow="");
    for(const x of measures){view.box.querySelectorAll(".pm[data-m='"+x.m+"']").forEach(e=>e.style.boxShadow="inset 0 0 0 4px "+COL[x.colour]);
      if(view.osmd){const r=measureBox(view,x.m);if(r){const d=document.createElement("div");d.className="lm";for(const k in r)d.style[k]=r[k]+"px";d.style.cssText+=";position:absolute;pointer-events:none;opacity:.25;background:"+COL[x.colour];view.holder.appendChild(d)}}}
  }
  function clearNotes(){for(const n of painted)colorNote(ctx.view,n,null);painted=[];clearGhosts(ctx.view)}
  /* a small jump back (Carter, 2026-12-04): keep the marks before the spot you went back to, clear from it onward */
  function clearFrom(x){const m=x.m,rel=x.notes[0].rel,after=n=>n.m>m||n.m===m&&n.rel>=rel-.001,v=ctx.view;
    for(const n of painted)if(after(n))colorNote(v,n,null);painted=painted.filter(n=>!after(n));
    if(v&&v.ghosts){const keep=v.ghosts.filter(g=>!after(g));wipeGhosts(v);v.ghosts.length=0;for(const g of keep){v.ghosts.push(g);drawGhost(v,g)}}}
  const SMALL=2;
  const point=s=>{if(!s){return}markMeasure(ctx.view,s.m);if(liveOn())for(const n of s.notes){colorNote(ctx.view,n,"#2f7de1");painted.push(n)}ctx.beat("Measure "+(s.m+1)+": play "+s.notes.map(n=>noteName(n.midi)).join(" + "))};
  function hear(hand,from,to,pace){if(!ctx)return;stopListen();const tl=buildTimeline(ctx.score,{from:from-1,to:to-1,hand});
    listen(tl,{msq:pace||60000/(tl.base*.6),view:ctx.view,noPedal:true,detach:true})}

  /* ---- listening: plays a section so you can hear it and play along if you like. Nothing is graded. ---- */
  let listening=null,litKeys=new Set();
  function stopListen(){if(listening){const l=listening;listening=null;l.stop()}}
  /* computer sound for when the piano isn't connected (or you'd rather hear it in a headset): piano.js */
  const synth=ac=>pianoSound.voice(ac);
  /* tl from buildTimeline. sound: "piano", "computer" or "auto" (piano when connected). loop: () => true to go round again. */
  function listen(tl,{msq,view,sound="auto",volume=70,loop=()=>false,onPass,onEnd,noPedal=false,detach=false,shape=false,swing=false}={}){
    const AHEAD=120,L=tl.length,out=sound==="computer"?null:midiOut();
    if(sound==="piano"&&!out){onEnd&&onEnd("no-piano");return null}
    let ac=null,syn=null;if(!out){try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume();syn=synth(ac)}catch(e){onEnd&&onEnd("no-sound");return null}}
    /* positions are kept in beats, so the speed can change mid-way and carry on from the same spot */
    /* noPedal: lift the sustain (and sostenuto) pedal on the piano so every note stops when it should */
    const lift=()=>{if(out&&noPedal)try{out.send([176,64,0]);out.send([176,66,0])}catch(e){}};lift();
    let t0=performance.now()+150;let notes=tl.notes.filter(n=>!n.tieStop);
    /* swing (jazz, blues): the second eighth of each beat comes late, two thirds of the way through the beat.
       Only when the music moves in plain eighths; sixteenths and triplets are left straight. */
    const frac=x=>x-Math.floor(x+1e-6),plain=x=>{const f=frac(x);return f<1e-3||Math.abs(f-.5)<1e-3};
    if(swing&&notes.every(n=>plain(n.at)&&plain(n.at+n.dur))){const sw=x=>{const b=Math.floor(x+1e-6);return Math.abs(x-b-.5)<1e-3?b+2/3:x};
      notes=notes.map(n=>{const at=sw(n.at);return{...n,at,dur:sw(n.at+n.dur)-at}})}
    /* detach: every note is struck on its own. The same key in both hands at once plays once, a note ends before the
       next strike of the same key, and a short gap is left so repeated notes are heard as separate notes */
    if(detach){const seen=new Set();notes=notes.filter(n=>{const k=n.midi+"@"+n.at.toFixed(3);if(seen.has(k))return false;seen.add(k);return true})
      .map((n,i,a)=>{let end=n.at+n.dur;for(let j=i+1;j<a.length;j++)if(a[j].midi===n.midi&&a[j].at>n.at+.001){end=Math.min(end,a[j].at);break}return{...n,dur:end-n.at}})}
    /* scheduling runs a little ahead of what is shown, so each keeps its own pass number */
    /* on the computer, wait (up to 4 s) for the piano recordings these notes need, so it doesn't start on the stand-in tone */
    if(syn&&!pianoSound.ready(notes.map(n=>n.midi))){t0=Infinity;Promise.race([pianoSound.prepare(notes.map(n=>n.midi)),new Promise(r=>setTimeout(r,4000))]).then(()=>{if(t0===Infinity)t0=performance.now()+150})}
    let sp=0,si=0,vp=0,vi=0,measure=-1,over=false,stopAfter=Infinity;const lit=[],sent=new Set();
    /* each note is lit on the sheet and the on-screen keyboard for exactly as long as it sounds */
    const soundMs=n=>{const d=n.dur*msq;return detach?Math.max(30,d-Math.min(90,Math.max(35,d*.15))):Math.max(30,d-15)};
    const keys=()=>{litKeys=new Set(lit.map(x=>x.n.midi));try{paint([...held.keys()])}catch(e){}};
    const unlight=()=>{for(const x of lit.splice(0))if(view)colorNote(view,x.n,null);keys()};
    const timer=setInterval(()=>{const now=performance.now(),b=(now-t0)/msq;
      /* hand the next notes over a little ahead, stamped with when they should sound */
      while(true){
        if(si>=notes.length){if(stopAfter<Infinity)break;if(!loop()){stopAfter=sp;break}sp++;si=0;continue}
        const n=notes[si],at=t0+(sp*L+n.at)*msq;if(at>now+AHEAD)break;
        /* shape: the melody (right hand) a little louder than the accompaniment, and the first beat of each bar leaned on */
        const vel=shape?Math.max(1,Math.min(127,volume+(n.staff===1?6:-10)+(n.rel<.001?8:Math.abs(n.rel-Math.round(n.rel))<.001?2:-3))):volume;
        const dur=detach?Math.max(30,n.dur*msq-Math.min(90,Math.max(35,n.dur*msq*.15))):Math.max(30,n.dur*msq-15);
        if(out){try{out.send([144,n.midi,vel],at);out.send([128,n.midi,0],at+dur);sent.add(n.midi)}catch(e){}}
        else syn.on(n.midi,audioAt(ac,at),dur/1000,vel);si++}
      /* the sheet follows what you hear */
      let changed=false;
      for(let j=lit.length-1;j>=0;j--)if(lit[j].end<=b){if(view)colorNote(view,lit[j].n,null);lit.splice(j,1);changed=true}
      while(true){if(vi>=notes.length){if(vp>=stopAfter||b<(vp+1)*L)break;vp++;vi=0;onPass&&onPass(vp);continue}
        const n=notes[vi];if(vp*L+n.at>b)break;vi++;
        const end=vp*L+n.at+soundMs(n)/msq;if(end<=b)continue;
        if(view){if(n.m!==measure){measure=n.m;markMeasure(view,n.m)}colorNote(view,n,"#2f7de1")}
        lit.push({n,end});changed=true}
      if(changed)keys();
      if(b>(stopAfter+1)*L+300/msq)finish()},25);
    function finish(){if(over)return;over=true;clearInterval(timer);unlight();
      if(out)try{const later=performance.now()+AHEAD+20;for(const m of sent){out.send([128,m,0]);out.send([128,m,0],later)}}catch(e){}lift();
      if(syn)syn.stop();if(ac)setTimeout(()=>ac.close(),400);if(listening&&listening.stop===finish)listening=null;onEnd&&onEnd()}
    const h={stop:finish,
      /* where the playback is now in this time through, in beats (for falling notes) */
      pos(){const b=(performance.now()-t0)/msq;return isFinite(b)?b-vp*L:null},setSpeed(m){if(t0===Infinity){msq=m;return}const now=performance.now(),b=Math.max(0,(now-t0)/msq);msq=m;t0=now-b*msq},get pass(){return vp},usesPiano:!!out};stopListen();listening=h;return h;
  }
  /* how long the pauses were: " (1.2 s)" or " (1.2 s, 3.0 s)" */
  const secs=x=>x.pauseMs&&x.pauseMs.length?" ("+x.pauseMs.map(v=>(v/1000).toFixed(1)+" s").join(", ")+")":"";
  function report(){
    if(!last){ctx.panel("<p>No playing was detected, so nothing was saved.</p>");return}
    const{run,s,base}=last,list=load(),tips=advise(run,s,list),n=streak(list,s);
    const why=x=>[x.wrong&&x.wrong+" wrong",x.skipped&&x.skipped+" skipped"+(x.skippedNotes&&x.skippedNotes.length?" ("+[...new Set(x.skippedNotes)].map(noteName).join(" ")+")":""),x.back&&"went back",x.hes&&"paused"+secs(x),x.join&&"stalled coming in"+(x.hes?"":secs(x)),x.uneven&&"uneven rhythm",x.apart&&"hands apart"].filter(Boolean).join(", ")||"solid";
    const speed=run.pace?Math.max(25,Math.min(120,Math.round(60000/run.pace/base*20)*5)):50;
    const box=ctx.panel("<h3>Measures "+s.from+"–"+s.to+", "+(s.hand==="both"?"both hands":s.hand+" hand")+"</h3><p><b>"+Math.min(n,NEED)+" of "+NEED+"</b> clean run-throughs in a row"+(run.pace?" · your pace: about "+Math.round(60000/run.pace)+" BPM":"")+"</p>"+
      "<div>"+run.measures.map(x=>"<div><span style='display:inline-block;width:12px;height:12px;border-radius:3px;background:"+COL[x.colour]+"'></span> Measure "+(x.m+1)+": "+why(x)+"</div>").join("")+"</div><h4>What to do next</h4>"+
      tips.map((t,i)=>"<div class='card'>"+t.why+"<br><button data-set='"+i+"'>Set it up ›</button>"+(t.hear?"<button data-hear='"+i+"'>🔊 Hear it</button>":"")+"</div>").join("")+
      (n>=NEED?"<button data-refine='1' class='big'>Refine with metronome at "+speed+"% ›</button>":"")+"<p><button data-forget='1'>🗑 Delete learn history for this section</button></p>");
    box.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>{const t=tips[+b.dataset.set];ctx.setSection(t.hand,t.from,t.to)});
    box.querySelectorAll("[data-hear]").forEach(b=>b.onclick=()=>{const t=tips[+b.dataset.hear];hear(t.hand,t.from,t.to,run.pace)});
    const r=box.querySelector("[data-refine]");if(r)r.onclick=()=>ctx.refine(s.hand,s.from,s.to,speed);
    box.querySelector("[data-forget]").onclick=()=>{if(!confirm("Delete the learn history for this section? Download a backup first if you want to keep it."))return;keep(load().filter(a=>!sameSection(a,s)));last=null;ctx.panel("<p>Deleted.</p>")};
  }
  /* the piano plays along at your own pace (Carter, 2026-12-04): when you reach a step, the other hand's notes written at
     the same moment sound with it. c.accomp: those notes ({at, midi, dur}); c.msq: ms per beat for how long they last */
  let accAt=null,accAc=null;
  function accompany(x){if(!ctx||!ctx.accomp||!ctx.accomp.length||x.at===undefined||accAt===x.at)return;accAt=x.at;
    const list=ctx.accomp.filter(n=>Math.abs(n.at-x.at)<.001);if(!list.length)return;const msq=ctx.msq||600,out=midiOut();
    if(out){try{const now=performance.now();for(const n of list){out.send([144,n.midi,60]);out.send([128,n.midi,0],now+Math.max(120,n.dur*msq*.9))}}catch(e){}return}
    try{if(!accAc){const ac=new (window.AudioContext||window.webkitAudioContext)();accAc={ac,syn:pianoSound.voice(ac)}}accAc.ac.resume();for(const n of list)accAc.syn.on(n.midi,accAc.ac.currentTime+.01,Math.max(.12,n.dur*msq/1000*.9),60)}catch(e){}}
  let wipeNext=false;
  function begin(c){
    ctx=c;runs=0;last=null;wipeNext=false;
    const tl=buildTimeline(c.score,{from:c.from-1,to:c.to-1,hand:c.hand,fromAt:c.fromAt,toAt:c.toAt});
    if(!tl.notes.length){c.msg("There are no notes for that hand in those measures.");return false}
    const s={piece:c.piece.id,name:c.piece.name,hand:c.hand,from:c.from,to:c.to};
    f=follower(tl.notes,{wait:c.wait,
      on:(kind,x,from)=>{if(kind==="onset"){if(ctx.onset)ctx.onset(x);return}const live=!ctx.live||ctx.live();if(kind==="ok"){if(wipeNext){wipeNext=false;clearNotes()}accompany(x);if(live){colorNote(ctx.view,x,"#1a9c58");painted.push(x)}}else if(kind==="wrong"){if(live){ghost(ctx.view,{...x,rel:x.at},s.hand);ctx.msg("✗ "+noteName(x.midi))}}
        /* went back to an earlier spot: clear the marks so only the new try shows (Carter, 2026-12-04) */
        /* moved on past notes you left out: take back the wrong-note marks of the notes that turned out right */
        else if(kind==="ahead"){if(ctx.view&&ctx.view.ghosts){ctx.view.ghosts=ctx.view.ghosts.filter(g=>!(x.midis.includes(g.midi)&&(g.m===x.from.m||g.m===x.to.m)));redrawGhosts(ctx.view)}point(x.to)}
        else if(kind==="back"){paintMeasures(ctx.view,[]);if(from-x.m<=SMALL)clearFrom(x);else clearNotes();ctx.msg("Going again from measure "+(x.m+1)+".")}else{ctx.msg("");point(x)}},
      done:r=>{if(!r)return;const run=judge(r),list=load();list.push({date:Date.now(),...s,...run});keep(list);runs++;last={run,s,base:tl.base};
        /* started over part way: wipe the old run's marks so the sheet shows only the new try (Carter, 2026-12-04) */
        if(ctx.runEnd)ctx.runEnd();if(!r.complete){wipeNext=false;paintMeasures(ctx.view,[]);clearNotes();ctx.msg("Starting over.");return}
        paintMeasures(ctx.view,run.measures);
        if(r.complete){const n=streak(list,s);ctx.msg(run.clean?"✓ Clean run: "+Math.min(n,NEED)+" of "+NEED:"Run finished. Press Stop for advice, or go again.");
          /* learned: cheer, but keep looping the section until you press Stop (Carter, 2026-12-04: the loop used to end here) */
          if(n===NEED){if(window.stats)stats.cheer("Measures "+s.from+"–"+s.to+" learned: "+NEED+" clean runs in a row.");ctx.msg("✓ Learned: "+NEED+" clean runs in a row. Keep looping, or press Stop for what to do next.")}
          /* looping (Carter, 2026-12-08): the green stays when you finish and clears when you play the first note of the
             next time round (it used to clear the moment the last chord was played) */
          wipeNext=true;point(f.current())}}});
    paintMeasures(c.view,[]);clearNotes();c.msg("Play at your own pace."+(liveOn()?" Colours appear after each run-through.":""));point(f.current());return true;
  }

  /* ---- the problem spotter on the practice screen ---- */
  let sp=null,spot=null,spotM=-1;
  function spotBegin(c){
    ctx=c;last=null;const tl=buildTimeline(c.score,{hand:c.hand});
    if(!tl.notes.length){c.msg("There are no notes for that hand in this piece.");return false}
    spot={piece:c.piece.id,name:c.piece.name,hand:c.hand};spotM=-1;
    const show=x=>{if(!x)return;if(x.m!==spotM){clearNotes();spotM=x.m}point(x)};
    sp=spotter(tl.notes,{other:tl.other,on:(kind,x)=>{
      if(kind==="onset"){if(ctx.onset)ctx.onset(x);return}
      const live=!ctx.live||ctx.live();
      if(kind==="ok"){accompany(x);if(live){colorNote(ctx.view,x,"#1a9c58");painted.push(x)}}
      else if(kind==="wrong"){if(!live)return;ghost(ctx.view,{...x,rel:x.at},c.hand);ctx.msg("✗ "+noteName(x.midi)+" (measure "+(x.m+1)+")")}
      else if(kind==="found"){if(x.m===spotM)clearFrom(x);else{clearNotes();spotM=-1}ctx.msg("Found you: measure "+(x.m+1)+".");show(x)}
      else if(kind==="step")show(x);
      else if(kind==="lost"){clearNotes();ctx.msg("");ctx.beat("Listening for where you are…")}
      else if(kind==="end"){clearNotes();ctx.beat("That's the end of the piece. Play anywhere to carry on.")}}});
    paintMeasures(c.view,problems(spotAll()[spotKey(spot.piece,spot.hand)]));clearNotes();
    c.msg("Play anywhere in the piece and jump around as you like. After a few notes it finds where you are.");c.beat("Listening for where you are…");return true;
  }
  function spotStop(){
    const heard=sp.heard(),TR=sp.trans(),ST=sp.steps,T=sp.stop();sp=null;clearNotes();ctx.beat("");
    const played=Object.values(T).some(x=>x.plays),d=played?spotSave(spot.piece,spot.hand,T,TR,ST):spotAll()[spotKey(spot.piece,spot.hand)];
    spotReport(T,d,played,heard)}
  let lateList=[];
  function spotReport(T,d,played,heard=0){
    const s=spot,P=problems(d),list=P.filter(x=>x.colour!=="green").sort((a,b)=>b.rate-a.rate||b.bad-a.bad).slice(0,8);paintMeasures(ctx.view,P);
    const sum=f=>Object.values(T||{}).reduce((a,x)=>a+Math.max(0,x[f]||0),0),pl=n=>n===1?"":"s";
    const why=x=>[x.wrong&&x.wrong+" wrong note"+pl(x.wrong),x.missed&&x.missed+" skipped",x.pause&&x.pause+" pause"+pl(x.pause)+(x.pm&&x.pm.length?" (longest "+(Math.max(...x.pm.slice(-5))/1000).toFixed(1)+" s)":""),x.uneven&&x.uneven+"× uneven"].filter(Boolean).join(", ");
    const saved=m=>window.patternLib&&patternLib.mine.list().notes.some(p=>p.src&&p.src.piece===s.piece&&p.src.m===m);
    const box=ctx.panel("<h3>Problem spots: "+esc(s.name||"")+", "+(s.hand==="both"?"both hands":s.hand+" hand")+"</h3>"+
      (T===null?"":played?"<p>This time: "+heard+" notes heard, "+Object.values(T).filter(x=>x.plays).length+" measures played, "+sum("wrong")+" wrong note"+pl(sum("wrong"))+", "+sum("missed")+" skipped, "+sum("pause")+" pauses.</p>":"<p>"+(heard?heard+" notes heard, but they didn't match anywhere in the piece for this hand"+(spot.hand==="both"?"":" (check “I'm practicing” is set to the hand being played)")+".":"No playing was detected this time.")+"</p>")+
      (()=>{if(!T)return"";const pm=Object.entries(T||{}).filter(([m,x])=>x.heldPed).map(([m])=>+m+1);return pm.length?"<p>🦶 The sustain pedal stayed down through all of measure"+(pm.length>1?"s ":" ")+pm.join(", ")+". Notes still count when the pedal is down, but holding it across chord changes blurs them: lift and press again as each chord changes.</p>":""})()+
      (list.length?"<p>Measures that give you trouble now (your latest times through count most, early attempts fade out; a measure leaves the list after two clean times through):</p>"+list.map((x,i)=>"<div class='card'><span style='display:inline-block;width:12px;height:12px;border-radius:3px;background:"+COL[x.colour]+"'></span> <b>Measure "+(x.m+1)+"</b>: "+why(x)+" in the last "+x.plays+" time"+pl(x.plays)+" through<br>"+
        "<button data-loop='"+i+"'>Loop it in Learn mode ›</button><button data-hear='"+i+"'>🔊 Hear it</button>"+(saved(x.m)?" <small>✓ saved as a pattern</small>":"<button data-pat='"+i+"'>＋ Save as a pattern to practice</button>")+"<div class='spmsg'></div></div>").join("")
        :"<p>No problem spots yet. Measures you get wrong more than once show up here.</p>")+
      (()=>{const L=lateMoves(d).slice(0,6);if(!L.length)return"";lateList=L;
        return"<p>⏱ Moves from one note to the next that come in late (against your own steady pace; the latest times count most, a move leaves the list after two on time):</p>"+
          L.map((x,i)=>"<div class='card'><b>Measure "+(x.m+1)+"</b>: "+(x.fm!==x.m?"from measure "+(x.fm+1)+" ":"")+esc(x.from)+" → "+esc(x.to)+" came late "+x.lateN+" of the last "+x.of+" times, about "+x.ms+" ms late<br><button data-lloop='"+i+"'>Loop it ›</button><button data-lhear='"+i+"'>🔊 Hear it</button></div>").join("")})()+
      (d?"<p><button data-forget='1'>🗑 Clear problem spot history for this piece</button></p>":""));
    box.querySelectorAll("[data-loop]").forEach(b=>b.onclick=()=>{const x=list[+b.dataset.loop];ctx.setSection(s.hand,x.m+1,x.m+1)});
    box.querySelectorAll("[data-lloop]").forEach(b=>b.onclick=()=>{const x=lateList[+b.dataset.lloop];ctx.setSection(s.hand,x.fm+1,x.m+1)});
    box.querySelectorAll("[data-lhear]").forEach(b=>b.onclick=()=>{const x=lateList[+b.dataset.lhear];hear(s.hand,x.fm+1,x.m+1)});
    box.querySelectorAll("[data-hear]").forEach(b=>b.onclick=()=>{const x=list[+b.dataset.hear];hear(s.hand,x.m+1,x.m+1)});
    box.querySelectorAll("[data-pat]").forEach(b=>b.onclick=()=>{const x=list[+b.dataset.pat],out=b.parentElement.querySelector(".spmsg");
      if(!window.myPatterns||!myPatterns.fromMeasure){out.textContent="The pattern page isn't loaded.";return}
      const r=myPatterns.fromMeasure(ctx.score,x.m,{hand:s.hand,piece:{id:s.piece,name:s.name}});
      if(r.error){out.textContent=r.error;return}b.remove();
      out.innerHTML="Saved "+r.saved.map(p=>"“"+esc(p.path[p.path.length-1])+"” ("+p.hand+" hand, <code>"+esc(p.code)+"</code>)").join(" and ")+" as needing practice. Find "+(r.saved.length>1?"them":"it")+" in Carter created patterns, What to practice and Sight reading."});
    const fg=box.querySelector("[data-forget]");if(fg)fg.onclick=()=>{if(!confirm("Clear the problem spot history for this piece and hand?"))return;const all=spotAll();delete all[spotKey(s.piece,s.hand)];try{localStorage.setItem(SPOT_KEY,JSON.stringify(all))}catch(e){}paintMeasures(ctx.view,[]);ctx.panel("<p>Cleared.</p>")};
  }
  const esc=t=>String(t).replace(/[<&>"']/g,c=>"&#"+c.charCodeAt(0)+";");
  /* ---- problem spots in the background: a spotter over the whole piece listens to whatever you practice (metronome on or
     off) and its log is saved when you stop. Shown with spots(). ---- */
  let bg=null;
  function bgStart(o){if(!o)return;if(bg&&bg.piece===o.piece.id&&bg.hand===o.hand)return;bgStop();
    const tl=buildTimeline(o.score,{hand:o.hand});if(!tl.notes.length)return;bg={piece:o.piece.id,name:o.piece.name,hand:o.hand,s:spotter(tl.notes,{other:tl.other})}}
  function bgStop(){if(!bg)return;const b=bg;bg=null;const TR=b.s.trans(),T=b.s.stop();if(Object.values(T).some(x=>x.plays))spotSave(b.piece,b.hand,T,TR,b.s.steps)}
  function spots(c){ctx=c;spot={piece:c.piece.id,name:c.piece.name,hand:c.hand};spotReport(null,spotAll()[spotKey(spot.piece,spot.hand)],false)}
  function stop(){stopListen();if(sp){spotStop();return}if(!f)return;const g=f;g.stop();f=null;clearNotes();ctx.beat("");if(!runs)last=null;report()}
  function clear(){stopListen();f=null;sp=null;if(ctx&&ctx.view){clearNotes();paintMeasures(ctx.view,[])}last=null}
  function summary(piece){const l=learned(load(),piece);return l.length?"Learned: "+l.map(x=>"measures "+x.from+"–"+x.to+" ("+x.hand+")").join(", "):""}
  return{begin,stop,clear,report,listen,stopListen,listening:()=>!!listening,lit:()=>listening?[...litKeys]:[],setListenSpeed:m=>{if(listening)listening.setSpeed(m)},note(m){if(sp)sp.note(m);else if(f)f.note(m)},pedal(d){if(sp)sp.pedal(d)},bgStart,bgStop,bgNote(m){if(bg)bg.s.note(m)},bgSeek(m,to){if(bg)bg.s.seek(m,to)},bgPedal(d){if(bg)bg.s.pedal(d)},spots,active:()=>!!(f||sp),spot:spotBegin,spotter,problems,lateMoves,
    /* the step you're due to play next (for falling notes): {at, m} in the running timeline */
    listenPos:()=>listening&&listening.pos?listening.pos():null,
    where:()=>{const s=sp?sp.at():f?f.current():null;return s?{at:s.at,m:s.m}:null},summary,follower,judge,advise,streak,load};
})();
window.learn=learn;
