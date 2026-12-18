/* ---- Chord figures: everything one hand plays while one chord lasts is a figure, even played only once ----
   Step 3 of the recognition order (Carter, 2026-12-16; "yes, build it" 2026-12-18). The chord stretches are Carter's rule
   (chord-rule.js: a chord changes only where a block chord, an arpeggio/broken chord or a held note starts).
   SAME FIGURE (Dec 16/17): the same chord-tone shape, low to high, and the same rhythm, over any chord; the chord is kept
   with each place. A chord struck again in any rhythm is one figure (Carter, 2026-12-18), so a stretch that only strikes one
   chord shape matches on shape alone and its rhythm is listed.
   chordFigures.analyse(notes, ruleChords, {time, pieces}) -> {groups:[{id, hand, key, label, places:[{a,b,chord,rhythm}]}]} */
const chordFigures=(()=>{
  const SET={SAME:60,STEP:0.25};
  const NM={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  const rootOf=name=>{const m=/^([A-G])([#b♯♭]?)/.exec(name||"");return m?((NM[m[1]]+({"#":1,"♯":1,"b":-1,"♭":-1}[m[2]]||0))%12+12)%12:null};
  const DEG={0:"1",1:"♭9",2:"9",3:"3",4:"3",5:"11",6:"♭5",7:"5",8:"♯5",9:"6",10:"7",11:"7"};
  function clock(time){const B=time&&time.beats&&time.beats.length>=2?time.beats:null,P=60000/((time&&time.bpm)||90);
    return t=>{if(!B)return t/P;if(t<=B[0])return(t-B[0])/(B[1]-B[0]);for(let k=0;k<B.length-1;k++)if(t<B[k+1])return k+(t-B[k])/(B[k+1]-B[k]);const n=B.length-1;return n+(t-B[n])/(B[n]-B[n-1])}}
  function analyse(notes,chords,opt={}){const posOf=clock(opt.time),groups=new Map(),out=[];
    for(const c of chords||[]){const r=rootOf(c.name);
      for(const H of["R","L"]){const ns=(notes||[]).filter(n=>(n.left?"L":"R")===H&&n.t>=c.t-30&&n.t<c.e-30).sort((a,b)=>a.t-b.t||a.midi-b.midi);if(!ns.length)continue;
        /* strikes: keys struck together */
        const G=[];for(const n of ns){const g=G[G.length-1];if(g&&n.t-g.t<=SET.SAME)g.ms.push(n.midi);else G.push({t:n.t,ms:[n.midi]})}
        const lo=Math.min(...ns.map(n=>n.midi)),base=r==null?lo:lo-((lo-r)%12+12)%12;
        /* each strike's chord tones low to high, with the octave above the hand's lowest root ("1 5'" = root, then the 5th an octave up) */
        const shape=G.map(g=>[...new Set(g.ms)].sort((a,b)=>a-b).map(m=>DEG[(m-base)%12]+"'".repeat(Math.floor((m-base)/12))).join(" "));
        const p0=posOf(c.t),rhythm=G.map(g=>Math.round((posOf(g.t)-p0)/SET.STEP)*SET.STEP).join(" ");
        const oneShape=new Set(shape).size===1&&G.every(g=>g.ms.length>1);
        const key=H+"|"+shape.join(",")+"|"+(oneShape?"*":rhythm);
        const pcs=(opt.pieces&&opt.pieces[H]||[]).filter(p=>p.t>=c.t-30&&p.t<c.e-30).sort((a,b)=>a.t-b.t);
        const words=pcs.length?fold(pcs.map(p=>p.words.replace(/, with a lead-in.*$/,""))):G.length+" strike"+(G.length>1?"s":"");
        if(!groups.has(key)){const g={id:out.length,hand:H,key,label:words,oneShape,places:[]};groups.set(key,g);out.push(g)}
        groups.get(key).places.push({a:c.t,b:c.e,chord:c.name,rhythm,strikes:G.length})}}
    return{groups:out}}
  /* "Block chord …" ×6 instead of six times the same words */
  function fold(ws){const o=[];for(const w of ws){const l=o[o.length-1];if(l&&l.w===w)l.n++;else o.push({w,n:1})}return o.map(x=>x.w+(x.n>1?" ×"+x.n:"")).join(" → ")}
  return{SET,analyse};
})();
window.chordFigures=chordFigures;
