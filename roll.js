/* Rolled chords (Carter, 2026-12-15; replaces the 2026-12-09 "keys still held, 800 ms" rule).
   Rolls are found BEFORE the tempo, so a wrong tempo guess can't misjudge them. Both hands count together.
   1. Keys struck together (each < SAME ms after the last, SAME_SPAN ms in all) are one press, as everywhere else.
   2. Usual gap = the median of the longer half of all gaps between presses in the notes given (the whole piece). When
      the gaps fall into two clear sizes (CLUSTER x apart, MINHI+ long ones), it is the median of the long ones, so a
      piece where every chord is rolled still has a usual gap the size of the gaps BETWEEN chords.
   3. A run of presses is one rolled chord when:
      - it has MIN or more notes, and no key appears twice (a repeated key ends the roll)
      - from first press to last it spans under SURE x the usual gap, or under MAX x the usual gap AND the gaps
        between its presses are uneven (the longest more than UNEVEN x the shortest); steady spacing is rhythm (a broken
        chord or arpeggio), not a roll; past MAX x the usual gap it is never a roll
      - it is a real chord: the chord namer (tonal.js) names it (octaves and doubled notes are fine)
      - not every neighbouring pair of notes is a half or whole step (at least one gap of MINSKIP semitones or more),
        so turns and mordents (C D C B C) aren't rolls
      Keys don't need to stay held, and the pitches may go any way.
   rolled.mark(notes) sets n.roll on every note of a roll (one object per roll: {t first press, last press, n keys,
   dir "up"/"down"/"mixed", spread ms, usual ms}); other notes get n.roll=null. notes: [{t, midi, dur, left}] */
(function(){
  const ROLL={SAME:60,SAME_SPAN:150,MIN:3,SURE:.5,MAX:1,UNEVEN:1.3,MINSKIP:3,CLUSTER:3,MINHI:3};
  const PC=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
  const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
  /* the usual gap between presses: the longer half of the gaps (keys struck together don't count as a gap) */
  function usualGap(ns){const ts=[...new Set(ns.map(n=>n.t))].sort((a,b)=>a-b),gs=[];
    for(let i=1;i<ts.length;i++){const g=ts[i]-ts[i-1];if(g>=ROLL.SAME)gs.push(g)}
    if(!gs.length)return null;gs.sort((a,b)=>a-b);
    /* when the gaps fall into two clear sizes (gaps inside rolls vs gaps between chords, CLUSTER x apart or more),
       the usual gap is the larger size; this matters when most chords are rolled */
    const L=gs.map(Math.log);let best=null;
    for(let k=1;k<L.length;k++){const a=L.slice(0,k),b=L.slice(k),ma=a.reduce((x,y)=>x+y,0)/a.length,mb=b.reduce((x,y)=>x+y,0)/b.length,v=a.length*b.length*(mb-ma)**2;if(!best||v>best.v)best={v,k}}
    if(best&&best.k<=gs.length-ROLL.MINHI){const lo=median(gs.slice(0,best.k)),hi=median(gs.slice(best.k));if(hi>=ROLL.CLUSTER*lo)return hi}
    return median(gs.slice(gs.length>>1))}
  const named=ms=>{const T=window.TonalChord;if(!T||!T.detect)return true;const pcs=[...new Set(ms.map(m=>((m%12)+12)%12))];
    if(pcs.length<2)return false;const bass=((Math.min(...ms)%12)+12)%12,ord=[bass,...pcs.filter(p=>p!==bass)];
    try{return T.detect(ord.map(p=>PC[p])).length>0}catch(e){return false}};
  /* is this run of presses (each a group of keys struck together) one rolled chord? */
  function judge(gs,U){const ns=gs.flatMap(g=>g.ns),ms=ns.map(n=>n.midi);
    if(ns.length<ROLL.MIN||new Set(ms).size<ms.length)return null;
    const spread=gs[gs.length-1].t-gs[0].t;if(!(spread>0)||spread>ROLL.MAX*U)return null;
    if(spread>=ROLL.SURE*U){const gaps=gs.slice(1).map((g,i)=>g.t-gs[i].t);
      if(gaps.length<2||Math.max(...gaps)<=ROLL.UNEVEN*Math.max(1,Math.min(...gaps)))return null}
    const up=[...new Set(ms)].sort((a,b)=>a-b);if(!up.slice(1).some((m,i)=>m-up[i]>=ROLL.MINSKIP))return null;
    if(!named(ms))return null;
    const byT=[...ns].sort((a,b)=>a.t-b.t||a.midi-b.midi).map(n=>n.midi),dir=byT.every((m,i)=>!i||m>=byT[i-1])?"up":byT.every((m,i)=>!i||m<=byT[i-1])?"down":"mixed";
    return{t:gs[0].t,last:gs[gs.length-1].t,n:ns.length,dir,spread:Math.round(spread),usual:Math.round(U)}}
  function mark(notes){if(!notes||!notes.length)return notes;
    const ns=notes.filter(n=>n&&n.midi!=null&&isFinite(n.t)).sort((a,b)=>a.t-b.t||a.midi-b.midi);for(const n of ns)n.roll=null;
    /* written music (a library score) has its rolls written as arpeggio signs, not timed: fast written notes are never a roll (Carter, 2026-12-17) */
    if(ns.some(n=>n.written))return notes;
    const U=usualGap(ns);if(!U)return notes;
    const G=[];for(const n of ns){const g=G[G.length-1];if(g&&n.t-g.last<ROLL.SAME&&n.t-g.t<=ROLL.SAME_SPAN){g.ns.push(n);g.last=n.t}else G.push({t:n.t,last:n.t,ns:[n]})}
    for(let i=0;i<G.length;){let hit=null,j=i+1;
      /* the longest run starting here that is a roll (runs never span more than the usual gap) */
      while(j<G.length&&G[j].t-G[i].t<=ROLL.MAX*U)j++;
      for(let k=j-1;k>i&&!hit;k--){const r=judge(G.slice(i,k+1),U);if(r)hit={r,k}}
      if(hit){for(const g of G.slice(i,hit.k+1))for(const n of g.ns)n.roll=hit.r;i=hit.k+1}else i++}
    return notes}
  /* joins the note to the group being built when both are in the same roll */
  const same=(g,n)=>!!(n.roll&&g&&g.ns.some(o=>o.roll===n.roll));
  window.rolled={ROLL,mark,same,usualGap};
})();
