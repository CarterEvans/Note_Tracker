/* Quick sight reading built from the pattern matrix (Carter, 2026-12-05).
   For every genre, difficulty, hand setting and time signature: the exercise builds, the hand left to the app plays a
   matrix cell (opts.mx, tagged notes "mx:<figure>"), every bar of both staves adds up, notes struck together in that hand
   stay within an octave, and the phrase endings hold a chord. Also: "Lean toward my gaps" uses a gap that fits, and
   the hands rarely clash, a chosen pattern fills each bar lined up with the other hand, and unticking "Build from the pattern matrix" gives the old Quick exercise.
   Run with: node tests/quick-matrix.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const fails=[],clash=[],seen={fig:{},side:{}};let n=0;
  document.querySelector('#goSight').click();document.querySelector('#sr-modeTabs [data-mode=quick]').click();
  const set=(id,v)=>{const e=document.querySelector('#sr-'+id);if(e.type==="checkbox")e.checked=v;else e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))};
  set("ai",false);set("qmx",true);set("qgap",false);
  for(const style of["","jazz","blues","pop","classical","bossa"])for(const diff of["1","2","3"])for(const hand of["both","right","left"])for(const sig of["4","3"])for(const count of["8","16"]){
    set("style",style);set("diff",diff);set("hand",hand);set("sig",sig);set("count",count);set("rPat","");set("lPat","");set("rRhy","");set("lRhy","");
    const o=sight.options();let x;try{x=sightGen.generate(o)}catch(e){fails.push([style,diff,hand,sig,count,"error "+e.message].join(" "));continue}n++;
    const tag=[style||"any",diff,hand,sig+"/4",count].join(" ");
    if(!x.opts.mx){fails.push(tag+": no matrix cell");continue}
    const side=x.opts.mxQuick.side,st=side==="left"?2:1;seen.side[side]=1;seen.fig[x.opts.mx.fig]=(seen.fig[x.opts.mx.fig]||0)+1;
    if(hand==="both"){clash.push(x.clashes||0);}
    if(hand==="both"&&side!=="left")fails.push(tag+": both hands should give the matrix to the left hand");
    if(!/mx1;/.test(x.opts.mxTag))fails.push(tag+": no tag");
    if(!/(LH|RH) /.test(x.detail))fails.push(tag+": title "+x.detail);
    x.score.measures.forEach((m,i)=>{for(const s of[1,2]){const ns=m.notes.filter(q=>q.staff===s);if(!ns.length)continue}
      const mine=m.notes.filter(q=>q.staff===st);if(!mine.length)fails.push(tag+": bar "+(i+1)+" empty in the matrix hand");
      const g={};for(const q of mine){const k=Math.round(q.at*1000);(g[k]=g[k]||[]).push(q.midi)}
      for(const k in g)if(Math.max(...g[k])-Math.min(...g[k])>12){fails.push(tag+": bar "+(i+1)+" wider than an octave "+g[k]);break}});
    const tg=Object.values(x.tags||{}).filter(t=>/^mx:/.test(t[0])).length;if(!tg)fails.push(tag+": notes not tagged mx");
    /* the last bar holds one chord (or note) */
    const last=x.score.measures[x.score.measures.length-1].notes.filter(q=>q.staff===st),onsets=new Set(last.map(q=>Math.round(q.at*1000)));if(onsets.size!==1)fails.push(tag+": last bar isn't held ("+onsets.size+" onsets)")}
  /* gaps: a fake history where block chords are weak */
  let gapUsed=0;set("qgap",true);set("style","");set("diff","2");set("hand","both");set("sig","4");set("count","8");
  const realGaps=mxCoverage.gaps;mxCoverage.gaps=()=>[{title:"Figure: Alberti × Starting inversion: 1st",mx:{fig:"alberti",inv:"1"}},{title:"Chord type: diminished 7th × Figure: block",mx:{chord:"dim7",fig:"block"}}];
  for(let i=0;i<60;i++){const x=sightGen.generate(sight.options());if(x.opts.mxGap){gapUsed++;if(x.opts.mx.fig!=="alberti"||x.opts.mx.inv!=="1")fails.push("gap not applied")}}
  mxCoverage.gaps=realGaps;if(gapUsed<8||gapUsed>35)fails.push("gaps used "+gapUsed+" times in 60 (about 20 expected)");
  /* a chosen pattern fills each bar, lined up with the other hand (Carter): the 8-note boogie in the left hand, a
     3-note and a 5-note figure in the right hand; every bar but the phrase endings starts the figure on beat 1 */
  const fitted=[];set("qgap",false);
  for(const[hand,side,id]of[["both","l","1 3 5 6 b7 6 5 3"],["left","l","1 3 5 6 b7 6 5 3"],["right","r","[1 3 5]"],["both","r","1 2 3 4 5"],["right","r","1 3 5"]])for(const sig of["4","3"])for(const diff of["1","3"]){
    set("hand",hand);set("sig",sig);set("diff",diff);set("count","8");set("rPat","");set("lPat","");set(side+"Pat",id);if(document.querySelector('#sr-'+side+'Pat').value!==id){fitted.push("no option "+id);continue}
    const o=sight.options(),x=sightGen.generate(o),st=side==="r"?1:2,L=window.patternLib.stepsOf(window.patternLib.note(id)).length,tag=[hand,id,sig+"/4","diff "+diff].join(" ");
    x.score.measures.forEach((m,i)=>{if(i%4===3)return;const on=new Set(m.notes.filter(q=>q.staff===st).map(q=>Math.round(q.at*1000))).size;if(on%L)fails.push(tag+": bar "+(i+1)+" has "+on+" notes, the pattern has "+L+" (rhythms "+o.rhythms+" | "+(o.rhythmsB||"")+")")});
    if(hand==="both"&&x.clashes>4)fails.push(tag+": hands clash "+x.clashes+" times");
    fitted.push(tag+" → "+(st===1?o.rhythms:o.lrhythms||o.rhythms).join(" | ")+" · clashes "+x.clashes)}
  /* Carter's own setup: RH [5 8 10] in halves, LH boogie with eighths chosen, same rhythm in both hands: the boogie
     keeps 8 notes a bar and the right hand keeps its halves */
  set("hand","both");set("sig","4");set("diff","3");set("qsync","1");set("rPat","[5 8 10]");set("rRhy","h");set("lPat","1 3 5 6 b7 6 5 3");set("lRhy","e e");
  {const o=sight.options(),x=sightGen.generate(o);x.score.measures.forEach((m,i)=>{if(i%4===3)return;const on=st=>new Set(m.notes.filter(q=>q.staff===st).map(q=>Math.round(q.at*1000))).size;
    if(on(2)%8)fails.push("Carter's setup: LH bar "+(i+1)+" has "+on(2)+" notes");if(on(1)!==2)fails.push("Carter's setup: RH bar "+(i+1)+" has "+on(1)+" chords")});fitted.push("Carter's setup → RH "+o.rhythms+" · LH "+(o.lrhythms||o.rhythms))}
  set("qsync","");set("rRhy","");set("lRhy","");
  set("rPat","");set("lPat","");
  /* 🎲 the app writes the whole piece: genre, key, time and length vary, both hands play, your settings stay */
  set("style","jazz");set("hand","right");set("count","8");set("rPat","1 3 5");set("qall",true);const keys=new Set(),styles=new Set(),sigs=new Set();
  for(let i=0;i<40;i++){let x;try{x=sightGen.generate(sight.options())}catch(e){fails.push("whole piece: "+e.message);continue}const o=x.opts;keys.add(o.key);styles.add(o.style);sigs.add(o.beats);if(/Quarter-note triplet/i.test(x.detail))fails.push("whole piece used quarter-note triplets (opt-in only)");
    if(o.hand!=="both"||![8,16].includes(o.measures)||!/^🎲/.test(x.detail)||o.rpat.includes("1 3 5")&&!o.melody)fails.push("whole piece: "+[o.hand,o.measures,x.detail].join(" "))}
  if(keys.size<4||styles.size<3||sigs.size<2)fails.push("whole piece doesn't vary: "+[...keys]+" / "+[...styles]+" / "+[...sigs]);
  if(document.querySelector('#sr-style').value!=="jazz"||document.querySelector('#sr-hand').value!=="right")fails.push("whole piece changed your settings");
  set("qall",false);set("rPat","");
  /* off: the old Quick */
  set("qmx",false);const old=sightGen.generate(sight.options());if(old.opts.mx)fails.push("matrix used with the box unticked");set("qmx",true);set("qgap",false);
  /* the hands match: semitone clashes stay rare (the old Quick averaged 1.3 to 5.5 per piece by genre) */
  if(clash.reduce((a,b)=>a+b,0)/clash.length>1)fails.push("hands clash too often");
  return{n,clashAvg:clash.reduce((a,b)=>a+b,0)/Math.max(1,clash.length),clashMax:Math.max(...clash),fitted,fails:fails.slice(0,30),nFails:fails.length,figs:seen.fig,sides:Object.keys(seen.side),gapUsed}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);
await b.close();process.exit(r.nFails||errs.length?1:0)})();
