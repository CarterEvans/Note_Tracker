/* Timing placement on the sheet (Carter, 2026-12-06), shared by Music practice and Sight reading.
   - Every measure has a grid of places a note's copy can sit: 1/8 of the smallest division in the piece (the shortest
     note, or the shortest gap between two notes). A played note's copy moves from its written place in proportion to
     how early or late it was, then snaps to the nearest grid place.
   - The copy stops at an edge: the piece's smallest division, at most half a beat, so it never slides over the
     neighbouring notes. A note further off sits at the edge with an arrow; its exact ms is still logged and marked
     "past the edge".
   - Only with a set BPM (metronome on). Without one the feature is off (later: see the timing plan).
   - Log: every timed note, exact ms off, keyed by source (piece or sight exercise) → exact BPM → note, so the app
     knows at which BPMs a note is still a problem. localStorage "pianoTimingLog".
   - Two buttons on each practice screen: live placement (copies appear as you play) and the average view (only when
     not playing; an information view of where each note lands on average at a chosen BPM). Never both at once. */
const timingPlace=(()=>{
  const KEY="pianoTimingLog",PER_NOTE=30,MAX_SIGHT=60;
  /* smallest division in the piece, in quarter notes: the shortest written note or the shortest gap between onsets */
  function smallest(tl){let s=Infinity;const by=new Map();
    for(const n of tl.notes){if(n.dur>.001)s=Math.min(s,n.dur);const k=n.staff||1;if(!by.has(k))by.set(k,[]);by.get(k).push(n.at)}
    for(const a of by.values()){a.sort((x,y)=>x-y);for(let i=1;i<a.length;i++){const g=a[i]-a[i-1];if(g>.001)s=Math.min(s,g)}}
    return isFinite(s)?s:1}
  /* grid step and edge, in quarter notes */
  function grid(tl){const s=smallest(tl),beatQ=tl.bars&&tl.bars[0]?4/tl.bars[0].type:1;return{step:s/8,edge:Math.min(s,beatQ/2),smallest:s}}
  /* where the copy goes: offset in quarters → snapped, clamped; past = beyond the edge */
  function place(q,g){if(!g)return{q,past:false};const past=Math.abs(q)>g.edge+1e-9;let v=Math.max(-g.edge,Math.min(g.edge,q));v=Math.round(v/g.step)*g.step;return{q:v,past}}
  const noteKey=n=>n.m+"|"+(n.staff>1||n.hand==="L"?"L":"R")+"|"+n.midi+"|"+Math.round((n.rel||0)*100);
  const bpmKey=b=>String(Math.round(b*10)/10);
  function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}}
  function store(d){try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){console.warn("timing log",e)}}
  /* one try's notes: [{n (timeline note), ms}] */
  function log(src,bpm,list,g){if(!src||!bpm||!list.length)return;const d=load(),msq=60000/bpm,t=Date.now();
    const s=d[src]||(d[src]={t,b:{}});s.t=t;const b=s.b[bpmKey(bpm)]||(s.b[bpmKey(bpm)]={});
    for(const{n,ms}of list){const k=noteKey(n),a=b[k]||(b[k]=[]);a.push([t,Math.round(ms),place(ms/msq,g).past?1:0]);if(a.length>PER_NOTE)a.splice(0,a.length-PER_NOTE)}
    /* sight exercises are many and one-off: keep the latest ones */
    const sights=Object.keys(d).filter(k=>k.startsWith("sight:")).sort((x,y)=>d[x].t-d[y].t);while(sights.length>MAX_SIGHT)delete d[sights.shift()];
    store(d)}
  /* BPMs logged for a source, with how many tries at each */
  function bpms(src){const s=load()[src];if(!s)return[];return Object.entries(s.b).map(([b,ns])=>({bpm:+b,tries:Math.max(0,...Object.values(ns).map(a=>a.length))})).sort((a,b)=>a.bpm-b.bpm)}
  /* per note at one BPM: average ms, tries, how many went past the edge */
  function averages(src,bpm){const s=load()[src],m=new Map();if(!s||!s.b[bpmKey(bpm)])return m;
    for(const[k,a]of Object.entries(s.b[bpmKey(bpm)]))m.set(k,{off:Math.round(a.reduce((t,x)=>t+x[1],0)/a.length),n:a.length,past:a.filter(x=>x[2]).length});return m}
  /* the marks for setTiming: a line at every written note; with avg, a copy at the average */
  function marks(tl,bpm,g,avg){const msq=60000/bpm,seen=new Set(),out=[];
    for(const n of tl.notes){const k=noteKey(n);if(seen.has(k))continue;seen.add(k);const a=avg&&avg.get(k);
      out.push({m:n.m,rel:n.rel,staff:n.staff>1?2:1,midi:n.midi,sp:n.sp,off:a?a.off:null,q:a?a.off/msq:0,n:a?a.n:0,pastN:a?a.past:0,grid:g})}
    return out}
  /* live: put one played note's copy where it was played */
  function liveMark(view,n,ms,bpm){if(!view||!view.tm||!window.setTiming)return;const t=view.tm.find(x=>x.m===n.m&&Math.abs(x.rel-n.rel)<.01&&x.midi===n.midi);if(!t)return;
    t.off=Math.round(ms);t.q=ms/(60000/bpm);t.live=true;t.n=0;setTiming(view,view.tm)}
  /* the average view's panel: pick a logged BPM */
  function picker(src,bpm,onPick){const L=bpms(src);if(!L.length)return"<span>No timing logged for this yet. Play it with the metronome and live placement on.</span>";
    const cur=L.some(x=>Math.abs(x.bpm-bpm)<.05)?bpm:L[L.length-1].bpm;
    return`<label>Average at <select class="tp-bpm">${L.map(x=>`<option value="${x.bpm}"${Math.abs(x.bpm-cur)<.05?" selected":""}>${x.bpm} BPM (${x.tries} tr${x.tries>1?"ies":"y"})</option>`).join("")}</select></label>`}
  /* ---- own pace (no metronome; Carter, 2026-12-06): your tempo from a line fitted through your notes ----
     Each step you start (a note or chord) is a point: where it is written (beats) against when you played it (ms). Over
     the last 8 points the best straight line's slope is your tempo (ms per beat) and each point's distance off the line
     is how early or late it was. Points more than 80 ms off are set aside and the line fitted again, so notes played off
     proportion are marked without bending the tempo. A point's verdict is final once 3 newer points exist (only they
     tell one late note from the start of a slow-down). A jump in the piece or a long pause starts a new fit. When the
     tempo of a stretch played in proportion differs from the stretch before by 5% or more, that is a tempo change. */
  const WIN=8,AFTER=3,OUT=80,MINPTS=4,CHANGE=.05;
  function fit(P){const n=P.length;if(n<2)return null;const mx=P.reduce((t,p)=>t+p.at,0)/n,my=P.reduce((t,p)=>t+p.t,0)/n;let sxx=0,sxy=0;
    for(const p of P){sxx+=(p.at-mx)**2;sxy+=(p.at-mx)*(p.t-my)}if(sxx<1e-9)return null;const b=sxy/sxx;return b>0?{b,a:my-b*mx}:null}
  /* fit, then set aside the note furthest off (when it is over 80 ms off, or well off compared with the rest) and fit again */
  function robust(P){let f=fit(P),Q=P;if(!f)return null;
    for(let pass=0;pass<2&&Q.length>3;pass++){const r=Q.map(p=>Math.abs(p.t-(f.a+f.b*p.at))),i=r.indexOf(Math.max(...r)),o=r.filter((_,j)=>j!==i).sort((a,b)=>a-b),med=o[o.length>>1]||0;
      if(!(r[i]>OUT||(r[i]>30&&r[i]>3*med+10)))break;Q=Q.filter((_,j)=>j!==i);const g=fit(Q);if(!g)break;f=g}
    return f}
  function ownPace(tl){let pts=[],last=null,prevB=null,stretch=null;const finals=[],changes=[],pauses=[];
    const res=(f,p)=>p.t-(f.a+f.b*p.at);
    /* returns the updates to draw: [{notes, ms, msq, final}] */
    function add(step,t,k){const out=[];
      if(last){const want=prevB?prevB*Math.max(0,step.at-last.at):0;
        const pause=k===last.k+1&&prevB&&t-last.t>Math.max(2*want,want+700);
        /* a pause (Carter, 2026-12-06): logged as a pause with its length, and kept out of the tempo (a fresh fit starts after it) */
        if(pause&&t-last.t<=30000)pauses.push({m:step.m,ms:Math.round(t-last.t-want)});
        if(k!==last.k+1||t-last.t>30000||pause){settle(out);pts=[];stretch=null}}
      const p={at:step.at,t,k,m:step.m,notes:step.notes,done:false};pts.push(p);last=p;
      const W=pts.slice(-WIN);if(W.length<MINPTS)return out;const f=robust(W);if(!f)return out;prevB=f.b;
      out.push({notes:p.notes,ms:res(f,p),msq:f.b,final:false});
      /* the point 3 back is now settled, judged with notes on both sides of it */
      const q=pts[pts.length-1-AFTER];if(q&&!q.done){const i=pts.indexOf(q),W2=pts.slice(Math.max(0,i-(WIN-AFTER-1)),i+AFTER+1),g=robust(W2)||f;q.done=true;
        /* judged against the notes before it and the notes after it as well: where the tempo turns (a slow-down starting),
           one side still fits it, so it reads as a tempo change, not a late note */
        const L=pts.slice(Math.max(0,i-(WIN-1)),i),Rt=pts.slice(i+1,i+AFTER+1),gl=L.length>=3?robust(L):null,gr=Rt.length>=3?robust(Rt):null;
        let ms=res(g,q),best=g;for(const h of[gl,gr])if(h&&Math.abs(res(h,q))<Math.abs(ms)){ms=res(h,q);best=h}finals.push({notes:q.notes,ms,msq:best.b,m:q.m});out.push({notes:q.notes,ms,msq:best.b,final:true});
        /* tempo change: a stretch played in proportion (every point near the line) whose tempo moved from the last one */
        /* it is logged once the new tempo has settled (two stretches in a row within 2%), from where it started moving */
        if(W2.every(x=>Math.abs(res(g,x))<=OUT)){
          if(!stretch)stretch={b:g.b};
          else if(Math.abs(g.b/stretch.b-1)>=CHANGE){if(!stretch.pend)stretch.pend={m:q.m};
            if(stretch.lastB&&Math.abs(g.b/stretch.lastB-1)<.02){changes.push({m:stretch.pend.m,from:Math.round(60000/stretch.b),to:Math.round(60000/g.b)});stretch={b:g.b}}}
          else stretch.pend=null;
          if(stretch)stretch.lastB=g.b}}
      return out}
    /* the notes just before a pause or jump that hadn't had their 3 notes after: judged against the notes before them */
    function settle(out){const W=pts.slice(-WIN),f=W.length>=MINPTS?robust(W):null;if(!f)return;
      for(const q of pts)if(!q.done){q.done=true;const ms=res(f,q);finals.push({notes:q.notes,ms,msq:f.b,m:q.m});out.push({notes:q.notes,ms,msq:f.b,final:true})}}
    /* where the music is: at your last note, gliding toward the next at your current tempo, never past the next note */
    function pos(){if(!last)return null;if(!prevB)return last.at;const nx=tl.notes.find(n=>n.at>last.at+1e-6),cap=nx?nx.at:last.at;return Math.min(cap,last.at+(performance.now()-last.t)/prevB)}
    /* the try's average tempo, rounded to 5 BPM (exact BPM can't repeat at your own pace) */
    function bpm(){const L=finals.map(x=>x.msq).sort((a,b)=>a-b);if(!L.length)return null;return Math.round(60000/L[L.length>>1]/5)*5}
    return{add,finish(){const out=[];settle(out);return out},pos,bpm,finals,changes,pauses,tl,get msq(){return prevB}}}
  function logOwn(src,o,g){const b=o.bpm();if(!b||!o.finals.length)return null;const list=[];for(const f of o.finals)for(const n of f.notes)list.push({n,ms:f.ms});log(src,b,list,g);
    if(o.changes.length){const d=load();if(d[src]){d[src].chg=(d[src].chg||[]).concat(o.changes.map(c=>({...c,t:Date.now(),bpm:b}))).slice(-100);store(d)}}
    return b}
  return{smallest,grid,place,noteKey,log,bpms,averages,marks,liveMark,picker,load,KEY,ownPace,logOwn,fit,robust};
})();
window.timingPlace=timingPlace;
