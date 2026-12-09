/* Rolled chords (Carter, 2026-12-09): keys in one hand, each pressed while the keys before it are still held down (the
   key itself, not the sustain pedal), all going one way (up or down), each within ROLL.GAP ms of the last, are ONE event
   marked rolled, like keys struck together (which stays at 60 ms each, 150 ms in all).
   Claude's addition: the keys before must still be held OVER ms past the new press, so a legato line whose fingers
   overlap a little (C D E with each key let go just after the next) is not a roll; and a roll is keys pressed one at a
   time (a melody note over a chord the same hand holds, C E G then D on top, is not a roll).
   rolled.mark(notes) sets n.roll on every note of a roll (the same object for the whole roll: {t first press, last
   press, n keys, dir "up"/"down"}); notes in no roll get n.roll=null. notes: [{t, midi, dur (null = not let go yet: never part of a roll), left}] */
(function(){
  const ROLL={GAP:800,OVER:120,SAME:60,SAME_SPAN:150};
  function mark(notes){if(!notes||!notes.length)return notes;
    for(const hand of[0,1]){const ns=notes.filter(n=>n&&n.midi!=null&&(n.left?1:0)===hand).sort((a,b)=>a.t-b.t||a.midi-b.midi);
      /* keys struck together first (the usual 60 / 150 ms rule) */
      const G=[];for(const n of ns){n.roll=null;const g=G[G.length-1];if(g&&n.t-g.last<=ROLL.SAME&&n.t-g.t<=ROLL.SAME_SPAN){g.ns.push(n);g.last=n.t}else G.push({t:n.t,last:n.t,ns:[n]})}
      const end=n=>n.dur==null?-Infinity:n.t+n.dur;/* a key with no release yet can't be judged: no roll */
      let R=null;const close=()=>{if(R&&R.gs.length>=2){const all=R.gs.flatMap(g=>g.ns),r={t:R.gs[0].t,last:R.gs[R.gs.length-1].t,n:all.length,dir:R.dir>0?"up":"down"};for(const n of all)n.roll=r}R=null};
      for(const g of G){
        if(R){const all=R.gs.flatMap(x=>x.ns),lo=Math.min(...all.map(n=>n.midi)),hi=Math.max(...all.map(n=>n.midi)),glo=Math.min(...g.ns.map(n=>n.midi)),ghi=Math.max(...g.ns.map(n=>n.midi));
          const dir=glo>hi?1:ghi<lo?-1:0,ok=g.t-R.gs[R.gs.length-1].t<=ROLL.GAP&&dir!==0&&(!R.dir||dir===R.dir)&&all.every(n=>end(n)>=g.t+ROLL.OVER);
          if(ok&&g.ns.length===1){R.gs.push(g);R.dir=dir;continue}close()}
        R=g.ns.length===1?{gs:[g],dir:0}:null}
      close()}
    return notes}
  /* joins the note to the group being built when both are in the same roll */
  const same=(g,n)=>!!(n.roll&&g&&g.ns.some(o=>o.roll===n.roll));
  window.rolled={ROLL,mark,same};
})();
