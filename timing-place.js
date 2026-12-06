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
      out.push({m:n.m,rel:n.rel,staff:n.staff>1?2:1,midi:n.midi,off:a?a.off:null,q:a?a.off/msq:0,n:a?a.n:0,pastN:a?a.past:0,grid:g})}
    return out}
  /* live: put one played note's copy where it was played */
  function liveMark(view,n,ms,bpm){if(!view||!view.tm||!window.setTiming)return;const t=view.tm.find(x=>x.m===n.m&&Math.abs(x.rel-n.rel)<.01&&x.midi===n.midi);if(!t)return;
    t.off=Math.round(ms);t.q=ms/(60000/bpm);t.live=true;t.n=0;setTiming(view,view.tm)}
  /* the average view's panel: pick a logged BPM */
  function picker(src,bpm,onPick){const L=bpms(src);if(!L.length)return"<span>No timing logged for this yet. Play it with the metronome and live placement on.</span>";
    const cur=L.some(x=>Math.abs(x.bpm-bpm)<.05)?bpm:L[L.length-1].bpm;
    return`<label>Average at <select class="tp-bpm">${L.map(x=>`<option value="${x.bpm}"${Math.abs(x.bpm-cur)<.05?" selected":""}>${x.bpm} BPM (${x.tries} tr${x.tries>1?"ies":"y"})</option>`).join("")}</select></label>`}
  return{smallest,grid,place,noteKey,log,bpms,averages,marks,liveMark,picker,load,KEY};
})();
window.timingPlace=timingPlace;
