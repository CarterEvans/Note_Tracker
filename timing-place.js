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
  /* The shield (Carter, 2026-12-06): one slip shouldn't wreck a note's average, a pattern should show.
     Per note, per exact BPM (a faster BPM never protects a slower one). "Clean" = that note within ON_TIME ms and not
     past the edge. Clean plays in a row earn a level; each level has a health. While a level holds, a slip only counts
     a share in the average (SHARE) and costs health (small/significant/way off); each clean play heals REGEN. Health
     at 0 = the slips were a pattern: they count fully and the level is gone. Each IDLE_DAYS without playing the note
     at that BPM costs IDLE_LOSS health; if that empties it, the level only drops by one. Health and levels are only
     the maths behind the average: the screen shows the average and a grey slip count.
     Every number is a starting value (doc "Note Tracker: values you can tweak"). */
  const SHIELD={ON_TIME:30,SMALL_X:2,
    LEVELS:[{run:3,health:3,share:1/2},{run:5,health:4,share:1/4},{run:10,health:5,share:1/8},{run:20,health:6,share:1/16}],
    DMG_SMALL:.5,DMG_SIG:1,DMG_WAY:2,REGEN:.5,IDLE_DAYS:7,IDLE_LOSS:1};
  const DAY=864e5;
  /* the log entry is [when, ms, past, share counted (1 when left out), held (a slip waiting to be called one-off or pattern)];
     the note's shield is [level, clean run, health, last played] */
  function shieldStep(sh,e,a){const S=SHIELD,L=S.LEVELS;let[lv,run,hp,last]=sh;
    if(lv&&last){hp-=S.IDLE_LOSS*(e[0]-last)/(S.IDLE_DAYS*DAY);while(lv&&hp<=0){lv--;hp=lv?L[lv-1].health:0;run=lv?Math.min(run,L[lv-1].run):0}}
    const ms=Math.abs(e[1]),clean=ms<=S.ON_TIME&&!e[2];
    if(clean){run++;e[3]=1;if(lv){hp=Math.min(L[lv-1].health,hp+S.REGEN);if(hp>=L[lv-1].health-.05)for(const x of a)x[4]=0}
      let nl=0;L.forEach((x,i)=>{if(run>=x.run)nl=i+1});if(nl>lv){lv=nl;hp=L[lv-1].health}}
    else{run=0;if(!lv)e[3]=1;else{e[3]=L[lv-1].share;e[4]=1;hp-=e[2]?S.DMG_WAY:ms>S.ON_TIME*S.SMALL_X?S.DMG_SIG:S.DMG_SMALL;
        if(hp<=0){for(const x of a)if(x[4]){x[3]=1;x[4]=0}e[3]=1;e[4]=0;lv=0;hp=0}}}
    return[lv,run,Math.round(hp*1000)/1000,e[0]]}
  /* one try's notes: [{n (timeline note), ms}] */
  function log(src,bpm,list,g,when){if(!src||!bpm||!list.length)return;const d=load(),msq=60000/bpm,t=when||Date.now();
    const s=d[src]||(d[src]={t,b:{}});s.t=t;const bk=bpmKey(bpm),b=s.b[bk]||(s.b[bk]={}),shs=(s.sh||(s.sh={}))[bk]||(s.sh[bk]={});
    for(const{n,ms}of list){const k=noteKey(n),a=b[k]||(b[k]=[]),e=[t,Math.round(ms),place(ms/msq,g).past?1:0,1,0];a.push(e);
      shs[k]=shieldStep(shs[k]||[0,0,0,0],e,a);if(a.length>PER_NOTE)a.splice(0,a.length-PER_NOTE)}
    /* sight exercises are many and one-off: keep the latest ones */
    const sights=Object.keys(d).filter(k=>k.startsWith("sight:")).sort((x,y)=>d[x].t-d[y].t);while(sights.length>MAX_SIGHT)delete d[sights.shift()];
    store(d)}
  /* BPMs logged for a source, with how many tries at each */
  function bpms(src){const s=load()[src];if(!s)return[];return Object.entries(s.b).map(([b,ns])=>({bpm:+b,tries:Math.max(0,...Object.values(ns).map(a=>a.length))})).sort((a,b)=>a.bpm-b.bpm)}
  /* per note at one BPM: average ms, tries, how many went past the edge */
  /* bpm "any" (Carter, 2026-12-08): every logged tempo of every src in the list pooled, each try counted in beats and
     shown in ms at the tries' average BPM (map.ref) */
  function averages(src,bpm){if(bpm==="any")return pooled(Array.isArray(src)?src:[src]);const s=load()[src],m=new Map();if(!s||!s.b[bpmKey(bpm)])return m;const shs=(s.sh||{})[bpmKey(bpm)]||{};
    for(const[k,a]of Object.entries(s.b[bpmKey(bpm)]))m.set(k,one(a,60000/bpm,shs[k]));return m}
  function pooled(srcs){const L=load(),by={};let tw=0,tb=0;
    for(const sr of srcs){const s=L[sr];if(!s||!s.b)continue;for(const[bk,notes]of Object.entries(s.b)){const b=+bk;if(!(b>0))continue;const q=60000/b;
      for(const[k,a]of Object.entries(notes)){(by[k]||(by[k]=[])).push(...a.map(x=>[x[0],x[1]/q,x[2],x[3]]));tw+=a.length;tb+=a.length*b}}}
    const ref=tw?Math.round(tb/tw):60,msq=60000/ref,m=new Map();
    for(const[k,a]of Object.entries(by))m.set(k,one(a.map(x=>[x[0],x[1]*msq,x[2],x[3]]),msq,null));m.ref=ref;return m}
  function one(a,msq,sh0){{const ms=a.map(x=>x[1]),w=a.map(x=>x[3]===undefined?1:x[3]),W=w.reduce((t,x)=>t+x,0)||1,
        off=ms.reduce((t,x,i)=>t+w[i]*x,0)/W,sd=Math.sqrt(ms.reduce((t,x,i)=>t+w[i]*(x-off)**2,0)/W),slips=w.filter(x=>x<1).length,
        past=a.filter(x=>x[2]&&!(x[3]<1)).length,sh=sh0||[0,0,0,0];
      return{off:Math.round(off),n:a.length,past,sd:Math.round(sd),slips,level:sh[0],run:sh[1],health:sh[2],
        early:ms.filter((x,i)=>x<-SHIELD.ON_TIME&&w[i]===1).length,late:ms.filter((x,i)=>x>SHIELD.ON_TIME&&w[i]===1).length,ok:ms.filter(x=>Math.abs(x)<=SHIELD.ON_TIME).length,
        desc:describe(ms,msq,past,w)}}}
  /* plain words for a note's timing (Carter, 2026-12-06): "about an eighth of a beat late on average, shaky" */
  const FR=[[1/16,"a sixteenth of a beat"],[1/8,"an eighth of a beat"],[1/4,"a quarter of a beat"],[1/3,"a third of a beat"],[1/2,"half a beat"],[3/4,"three quarters of a beat"],[1,"a whole beat"],[1.5,"a beat and a half"],[2,"two beats"]];
  function beats(ms,msq){const q=Math.abs(ms)/msq;let best=FR[0];for(const f of FR)if(Math.abs(Math.log(q/f[0]))<Math.abs(Math.log(q/best[0])))best=f;return(q>2.5?"more than two beats":"about "+best[1])}
  /* w: how much each try counts (slips under a shield count a share); a slip's early/late isn't a pattern yet */
  function describe(ms,msq,past,w){if(!ms.length)return"";w=w||ms.map(()=>1);const T=SHIELD.ON_TIME,W=w.reduce((t,x)=>t+x,0)||1,n=w.filter(x=>x===1).length,
      off=ms.reduce((t,x,i)=>t+w[i]*x,0)/W,sd=Math.sqrt(ms.reduce((t,x,i)=>t+w[i]*(x-off)**2,0)/W),
      early=ms.filter((x,i)=>x<-T&&w[i]===1).length,late=ms.filter((x,i)=>x>T&&w[i]===1).length,parts=[];
    parts.push(Math.abs(off)<=T?"on time on average":beats(off,msq)+" "+(off<0?"early":"late")+" on average ("+Math.abs(Math.round(off))+" ms)");
    if(n>=3){if(early&&late&&Math.min(early,late)>=Math.max(1,n/4))parts.push("inconsistent: sometimes early, sometimes late");
      else if(sd>50)parts.push("shaky (varies by about "+Math.round(sd)+" ms)");
      else if(Math.abs(off)>T&&(off<0?early:late)>=Math.ceil(n*.75))parts.push(off<0?"rushed nearly every time":"dragged nearly every time");
      else if(sd<20&&Math.abs(off)<=T)parts.push("steady")}
    if(past)parts.push("way off "+past+" time"+(past>1?"s":""));
    return parts.join(", ")}
  const slipText=a=>a&&a.slips?a.slips+" slip"+(a.slips>1?"s":""):"";
  /* the marks for setTiming: a line at every written note; with avg, a copy at the average */
  function marks(tl,bpm,g,avg){const msq=60000/bpm,seen=new Set(),out=[];
    for(const n of tl.notes){const k=noteKey(n);if(seen.has(k))continue;seen.add(k);const a=avg&&avg.get(k);
      out.push({m:n.m,rel:n.rel,staff:n.staff>1?2:1,midi:n.midi,sp:n.sp,desc:a?a.desc:"",slips:a?a.slips:0,off:a?a.off:null,q:a?a.off/msq:0,n:a?a.n:0,pastN:a?a.past:0,grid:g})}
    return out}
  /* live: put one played note's copy where it was played */
  function liveMark(view,n,ms,bpm){if(!view||!view.tm||!window.setTiming)return;const t=view.tm.find(x=>x.m===n.m&&Math.abs(x.rel-n.rel)<.01&&x.midi===n.midi);if(!t)return;
    t.off=Math.round(ms);t.q=ms/(60000/bpm);t.live=true;t.n=0;if(window.redrawTiming)redrawTiming(view,t);else setTiming(view,view.tm)}
  /* the notes whose timing needs work at one BPM, worst first, in plain words */
  function problemNotes(src,bpm,tl){const avg=averages(src,bpm),seen=new Set(),out=[],names="CDEFGAB",acc={"-2":"𝄫","-1":"♭","0":"","1":"♯","2":"𝄪"};
    for(const n of tl.notes){const k=noteKey(n);if(seen.has(k))continue;seen.add(k);const a=avg.get(k);if(!a||a.n<2)continue;
      const bad=Math.abs(a.off)+(a.sd>50?a.sd:0)+(a.past?100:0)+(a.early&&a.late&&Math.min(a.early,a.late)>=a.n/4?60:0);if(Math.abs(a.off)<=SHIELD.ON_TIME&&a.sd<=50&&!a.past&&bad<60)continue;
      const name=n.sp?n.sp.l+(acc[n.sp.a||0]||"")+n.sp.o:String(n.midi);out.push({m:n.m,hand:n.staff>1?"LH":"RH",name,bad,a,text:"Measure "+(n.m+1)+" "+(n.staff>1?"LH":"RH")+" "+name+": "+a.desc+" · "+a.n+" tries"+(a.slips?' <span class="tpSlip">· '+slipText(a)+"</span>":"")})}
    return out.sort((x,y)=>y.bad-x.bad)}
  /* the average view's panel: pick a logged BPM */
  function picker(src,bpm,onPick){const L=bpms(src);if(!L.length)return"<span>No timing logged for this yet. Play it with Feedback on.</span>";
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
  function ownPace(tl){let pts=[],last=null,prevB=null,stretch=null,lap=0,kOff=0;const finals=[],changes=[],pauses=[];
    /* looping a section (Carter, 2026-12-08): going from its last note back to its first carries on the same tempo, so a
       short loop (one measure of 3-4 chords) still gets its timing copies */
    const endAt=tl.notes.reduce((a,n)=>Math.max(a,n.at),0),startAt=tl.notes.reduce((a,n)=>Math.min(a,n.at),1e9),len=tl.length||0;
    const res=(f,p)=>p.t-(f.a+f.b*p.at);
    /* returns the updates to draw: [{notes, ms, msq, final}] */
    function add(step,t,k0){const out=[];let k=k0+kOff;
      if(last&&k0===0&&last.k>0&&len>0&&last.sat>=endAt-1e-6&&step.at<=startAt+1e-6&&t-last.t<=30000){lap+=len-startAt;kOff=last.k+1;k=kOff}
      const at=step.at+lap;
      if(last){const want=prevB?prevB*Math.max(0,at-last.at):0;
        const pause=k===last.k+1&&prevB&&t-last.t>Math.max(2*want,want+700);
        /* a pause (Carter, 2026-12-06): logged as a pause with its length, and kept out of the tempo (a fresh fit starts after it) */
        if(pause&&t-last.t<=30000)pauses.push({m:step.m,ms:Math.round(t-last.t-want)});
        if(k!==last.k+1||t-last.t>30000||pause){settle(out);pts=[];stretch=null}}
      if(last&&k!==last.k+1){lap=0;kOff=0;k=k0}
      const p={at:step.at+lap,sat:step.at,t,k,m:step.m,notes:step.notes,done:false};pts.push(p);last=p;
      const W=pts.slice(-WIN);if(W.length<MINPTS)return out;const f=robust(W);if(!f)return out;prevB=f.b;
      out.push({notes:p.notes,ms:res(f,p),msq:f.b,final:false});
      /* the point 3 back is now settled, judged with notes on both sides of it */
      const q=pts[pts.length-1-AFTER];if(q&&!q.done){const i=pts.indexOf(q),W2=pts.slice(Math.max(0,i-(WIN-AFTER-1)),i+AFTER+1),g=robust(W2)||f;q.done=true;
        /* judged against the notes before it and the notes after it as well: where the tempo turns (a slow-down starting),
           one side still fits it, so it reads as a tempo change, not a late note */
        const L=pts.slice(Math.max(0,i-(WIN-1)),i),Rt=pts.slice(i+1,i+AFTER+1),gl=L.length>=3?robust(L):null,gr=Rt.length>=3?robust(Rt):null;
        let ms=res(g,q),best=g;for(const h of[gl,gr])if(h&&Math.abs(res(h,q))<Math.abs(ms)){ms=res(h,q);best=h}finals.push({notes:q.notes,ms,msq:best.b,m:q.m,at:q.sat});out.push({notes:q.notes,ms,msq:best.b,final:true});
        /* tempo change: a stretch played in proportion (every point near the line) whose tempo moved from the last one */
        /* it is logged once the new tempo has settled (two stretches in a row within 2%), from where it started moving */
        if(W2.every(x=>Math.abs(res(g,x))<=OUT)){
          if(!stretch)stretch={b:g.b};
          else if(Math.abs(g.b/stretch.b-1)>=CHANGE){if(!stretch.pend)stretch.pend={m:q.m};
            if(stretch.lastB&&Math.abs(g.b/stretch.lastB-1)<.02){changes.push({m:stretch.pend.m,end:q.m,from:Math.round(60000/stretch.b),to:Math.round(60000/g.b)});stretch={b:g.b}}}
          else stretch.pend=null;
          if(stretch)stretch.lastB=g.b}}
      return out}
    /* the notes just before a pause or jump that hadn't had their 3 notes after: judged against the notes before them */
    function settle(out){const W=pts.slice(-WIN),f=W.length>=MINPTS?robust(W):null;if(!f)return;
      for(const q of pts)if(!q.done){q.done=true;const ms=res(f,q);finals.push({notes:q.notes,ms,msq:f.b,m:q.m,at:q.sat});out.push({notes:q.notes,ms,msq:f.b,final:true})}}
    /* where the music is: at your last note, gliding toward the next at your current tempo, never past the next note */
    function pos(){if(!last)return null;if(!prevB)return last.sat;const nx=tl.notes.find(n=>n.at>last.sat+1e-6),cap=nx?nx.at:last.sat;return Math.min(cap,last.sat+(performance.now()-last.t)/prevB)}
    /* the try's average tempo, rounded to 5 BPM (exact BPM can't repeat at your own pace) */
    function bpm(){const L=finals.map(x=>x.msq).sort((a,b)=>a-b);if(!L.length)return null;return Math.round(60000/L[L.length>>1]/5)*5}
    return{add,finish(){const out=[];settle(out);return out},pos,bpm,finals,changes,pauses,tl,get msq(){return prevB}}}
  /* your tempo in each measure of one try (median of its notes' local tempo) */
  function measureTempo(o){const by=new Map();for(const f of o.finals){if(!by.has(f.m))by.set(f.m,[]);by.get(f.m).push(60000/f.msq)}
    const out=new Map();for(const[m,a]of by){a.sort((x,y)=>x-y);out.set(m,a[a.length>>1])}return out}
  /* where you usually speed up or slow down (Carter, 2026-12-06): each measure's tempo against that try's average,
     recent tries counting most (each earlier try half). Returns [{m, pct, n}] */
  function usual(src){const s=load()[src];if(!s||!s.mt)return[];return Object.entries(s.mt).map(([m,a])=>{let w=0,sum=0;a.forEach((x,i)=>{const k=Math.pow(.5,a.length-1-i);w+=k;sum+=k*x[1]});
    return{m:+m,pct:Math.round((sum/w-1)*100),n:a.length}}).sort((a,b)=>a.m-b.m)}
  /* the tempo line for Results (Carter, 2026-12-06): your local tempo note by note across the try, your average dashed,
     each note a dot coloured by how early or late it was (green within 30 ms, blue early, orange late) */
  function tempoChart(o){const F=o.finals;if(F.length<4)return"";const b=o.bpm(),v=F.map(f=>60000/f.msq),lo=Math.min(b,...v)*.95,hi=Math.max(b,...v)*1.05,W=640,H=150,L=34,T=10,B=22;
    const x=i=>L+(W-L-8)*i/(F.length-1),y=t=>T+(H-T-B)*(1-(t-lo)/(hi-lo||1)),col=ms=>Math.abs(ms)<=30?"#2e9d4f":ms<0?"#2f6fd6":"#e07b16";
    let ticks="",lastM=null;F.forEach((f,i)=>{if(f.m!==lastM){lastM=f.m;ticks+=`<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H-B}" stroke="#e4e4e4"/><text x="${x(i)}" y="${H-6}" font-size="10" text-anchor="middle" fill="#777">${f.m+1}</text>`}});
    const pz=(o.pauses||[]).map(p=>{const i=F.findIndex(f=>f.m>=p.m);return i<0?"":`<text x="${x(i)}" y="${T+10}" font-size="10" text-anchor="middle" fill="#999">⏸</text>`}).join("");
    return`<div class="tempoChart"><b>Your tempo through this try</b> <small>(measure numbers along the bottom; dashed = your average, ${b} BPM)</small>
<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px">${ticks}<line x1="${L}" x2="${W-8}" y1="${y(b)}" y2="${y(b)}" stroke="#999" stroke-dasharray="4 3"/>
<text x="${L-4}" y="${y(hi/1.05)+4}" font-size="10" text-anchor="end" fill="#777">${Math.round(hi/1.05)}</text><text x="${L-4}" y="${y(lo/.95)+4}" font-size="10" text-anchor="end" fill="#777">${Math.round(lo/.95)}</text>
<polyline fill="none" stroke="#7c3aed" stroke-width="2" points="${F.map((f,i)=>x(i)+","+y(v[i])).join(" ")}"/>${F.map((f,i)=>`<circle cx="${x(i)}" cy="${y(v[i])}" r="3.2" fill="${col(f.ms)}"><title>m${f.m+1}: ${Math.round(v[i])} BPM, ${Math.round(f.ms)} ms ${f.ms<0?"early":"late"}</title></circle>`).join("")}${pz}</svg></div>`}
  function logOwn(src,o,g){const b=o.bpm();if(!b||!o.finals.length)return null;const list=[];for(const f of o.finals)for(const n of f.notes)list.push({n,ms:f.ms});log(src,b,list,g);
    {const d=load();if(d[src]){const mt=d[src].mt||(d[src].mt={}),avg=60000/o.finals.map(x=>x.msq).sort((a,b)=>a-b)[o.finals.length>>1];
      for(const[m,v]of measureTempo(o))mt[m]=[...(mt[m]||[]),[Date.now(),Math.round(v/avg*1000)/1000]].slice(-10);store(d)}}
    if(o.changes.length){const d=load();if(d[src]){d[src].chg=(d[src].chg||[]).concat(o.changes.map(c=>({...c,t:Date.now(),bpm:b}))).slice(-100);store(d)}}
    return b}
  return{SHIELD,shieldStep,slipText,smallest,grid,place,noteKey,log,bpms,averages,marks,liveMark,picker,load,KEY,ownPace,logOwn,fit,robust,measureTempo,usual,tempoChart,describe,problemNotes};
})();
window.timingPlace=timingPlace;
