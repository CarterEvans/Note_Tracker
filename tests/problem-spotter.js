/* Checks Learn mode's problem spotter: it finds where you are from a few notes played anywhere in the Minuet, follows
   you, logs a wrong note and a skipped note in the right measures, forgets the wrong notes heard while you jump
   elsewhere, then saves a problem measure as a named "needs practice" pattern that shows in What to practise and can be
   set up in sight reading. Run with: node tests/problem-spotter.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{
  await library.ready();const piece=library.get("minuet"),score=parseScore(piece.xml),out={bad:[]},bad=t=>out.bad.push(t);
  const tl=buildTimeline(score,{hand:"right"});let clock=0;const ev=[];
  const sp=learn.spotter(tl.notes,{other:tl.other,now:()=>clock,on:(k,x)=>ev.push([k,x&&x.m])});
  const st=sp.steps,play=(k,gap=400)=>{for(const n of st[k].notes){clock+=5;sp.note(n.midi)}clock+=gap};
  /* start in measure 9 (somewhere in the middle) */
  /* somewhere in the middle whose notes appear only once in the piece */
  const sig=k=>st.slice(k,k+4).map(s=>s.notes.map(n=>n.midi).join("+")).join(","),from=st.findIndex((s,k)=>s.m>=8&&st.filter((x,j)=>sig(j)===sig(k)).length>1);out.startM=st[from].m+1;for(let k=from;k<from+6;k++)play(k);
  const found=ev.find(e=>e[0]==="found");if(!found)bad("never found the spot");else out.foundAt=found[1]+1;
  /* a passage written twice can be either copy: it must be following the same notes */
  const same=(a,b)=>sig(a)===sig(b);if(!sp.at()||!same(st.indexOf(sp.at()),from+6))bad("not following: "+(sp.at()&&sp.at().m));
  /* a wrong note, then carry on */
  const k0=st.indexOf(sp.at());clock+=5;sp.note(st[k0].notes[0].midi+1);for(let k=k0;k<k0+4;k++)play(k);
  /* skip a step */
  const k1=st.indexOf(sp.at());for(let k=k1+1;k<k1+5;k++)play(k);
  const T=JSON.parse(JSON.stringify(sp.tally()));out.afterRun=T;
  if(!T[st[k0].m]||T[st[k0].m].wrong!==1)bad("wrong note not logged in measure "+(st[k0].m+1));
  if(!T[st[k1].m]||T[st[k1].m].missed<1)bad("skipped note not logged in measure "+(st[k1].m+1));
  /* jump to measure 1: the notes heard while moving shouldn't count as wrong in the measure left behind */
  const left=sp.at().m,before=T[left]?T[left].wrong:0;
  for(let k=0;k<7;k++)play(k);
const T2=sp.tally();out.jumpedTo=sp.at()&&sp.at().m+1;
  if(!sp.at()||!same(st.indexOf(sp.at()),7))bad("didn't find measure 1 after the jump");
  if((T2[left]?T2[left].wrong:0)!==before)bad("wrong notes counted while jumping: "+(T2[left]&&T2[left].wrong)+" vs "+before);
  /* a passage written only once is found at its own measure */
  {const sig6=k=>st.slice(k,k+6).map(s=>s.notes.map(n=>n.midi).join("+")).join(","),u=st.findIndex((s,k)=>k>0&&s.m!==st[k-1].m&&st.filter((x,j)=>sig6(j)===sig6(k)).length===1);
   const ev2=[],sp2=learn.spotter(tl.notes,{other:tl.other,now:()=>clock,on:(k,x)=>ev2.push([k,x&&x.m])});for(let k=u;k<u+6;k++)for(const n of st[k].notes){clock+=300;sp2.note(n.midi)}
   const f2=ev2.find(e=>e[0]==="found");out.unique=[st[u].m+1,f2&&f2[1]+1];if(!f2||f2[1]!==st[u].m)bad("unique passage found at the wrong measure")}
  /* both hands played with only the right hand chosen, sustain pedal held the whole time: still found and followed,
     and the measures played with the pedal never lifted are counted */
  {const both=buildTimeline(score,{hand:"both"}),bst=learn.spotter(both.notes).steps,ev3=[],sp3=learn.spotter(tl.notes,{other:tl.other,now:()=>clock,on:(k,x)=>ev3.push([k,x&&x.m])});
   sp3.pedal(true);const s0=bst.findIndex(s=>s.m===20);for(let k=s0;k<s0+14;k++)for(const n of bst[k].notes){clock+=150;sp3.note(n.midi)}
   const T3=sp3.tally(),f3=ev3.find(e=>e[0]==="found");out.pedal={found:f3&&f3[1]+1,heldPed:Object.entries(T3).filter(([m,x])=>x.heldPed).map(([m])=>+m+1),wrong:Object.values(T3).reduce((a,x)=>a+x.wrong,0)};
   if(!f3||f3[1]<20)bad("not found with both hands playing and the pedal down");if(!out.pedal.heldPed.length)bad("pedal held through a measure not counted");if(out.pedal.wrong)bad("other hand's notes counted as wrong")}
  /* a piece opening with the same chord twice (Carter, 2026-12-04): starting from the top is found on the first chord,
     and the second chord is the next step, even with the chord's keys in another order */
  {const N=(at,ms,m)=>ms.map(x=>({at,midi:x,staff:1,m,rel:at%4,dur:1})),two=[...N(0,[60,64,67],0),...N(1,[60,64,67],0),...N(2,[62],0),...N(3,[64],0),...N(4,[65,69,72],1),...N(5,[67],1)];
   for(const order of[[60,64,67,60,64,67,62],[67,64,60,64,60,67,62]]){let c=0;const ev=[];const s4=learn.spotter(two,{now:()=>c,on:(k,x)=>ev.push([k,x&&x.at])});
     order.forEach((m,i)=>{c+=i%3?20:400;s4.note(m)});const f=ev.find(e=>e[0]==="found");
     if(!f||f[1]!==0)bad("two opening chords: found at step "+(f&&f[1]));if(!s4.at()||s4.at().at!==3)bad("two opening chords: not following, at "+(s4.at()&&s4.at().at));
     if(Object.values(s4.tally()).some(x=>x.wrong||x.missed))bad("two opening chords: false mistakes")}}
  /* stutters (Carter, 2026-12-04): a wrong note, then the right one, many times over, including wrong notes that are
     written a step or two ahead. It must stay where you are, not guess somewhere else, and log each wrong note */
  for(const kind of["near","ahead","twice"]){let c=0;const ev5=[];const s5=learn.spotter(tl.notes,{other:tl.other,now:()=>c,on:(k,x)=>ev5.push(k)});
    const a0=st.findIndex(s=>s.m===16);let wrongs=0;
    for(let k=a0;k<a0+20;k++){if(k>a0+4&&k%2===0){const w=kind==="ahead"&&st[k+2]?st[k+2].notes[0].midi:st[k].notes[0].midi+(k%4?1:-2);
        if(!st[k].notes.some(n=>n.midi===w)){c+=200;s5.note(w);wrongs++;if(kind==="twice"){c+=150;s5.note(w+1===st[k].notes[0].midi?w-1:w+1);wrongs++}}}
      for(const n of st[k].notes){c+=250;s5.note(n.midi)}}
    const at=s5.at(),T5=s5.tally(),wr=Object.values(T5).reduce((a,x)=>a+x.wrong,0);out["stutter_"+kind]={finds:ev5.filter(e=>e==="found").length,at:at&&s5.steps.indexOf(at),want:a0+20,wrong:wr,played:wrongs};
    if(ev5.filter(e=>e==="found"||e==="lost").length>1)bad("stutter "+kind+": moved to another place");if(!at||s5.steps.indexOf(at)!==a0+20)bad("stutter "+kind+": lost its place");}
  /* an extra octave in the bass (Carter, 2026-12-04): every left-hand note doubled an octave lower, struck just before or
     after it, counts nothing against you, in the spotter (both hands, and right hand only) and in Learn mode's follower */
  {const both=buildTimeline(score,{hand:"both"});
   for(const hand of["both","right"]){const T=hand==="both"?both:tl;let c=0;const ev6=[];const s6=learn.spotter(T.notes,{other:T.other,now:()=>c,on:(k,x)=>ev6.push(k)});
     const bs=learn.spotter(both.notes).steps,a0=bs.findIndex(x=>x.m===20);
     for(let k=a0;k<a0+25;k++){bs[k].notes.forEach((n,i)=>{c+=15;if(n.staff>1&&k%2)s6.note(n.midi-12);s6.note(n.midi);if(n.staff>1&&!(k%2))s6.note(n.midi-12)});c+=300}
     const wr=Object.values(s6.tally()).reduce((a,x)=>a+x.wrong+x.missed,0);out["octave_"+hand]={wrongOrMissed:wr,finds:ev6.filter(e=>e==="found").length};
     if(wr)bad("bass octave counted against you ("+hand+")");if(ev6.filter(e=>e==="found"||e==="lost").length>1)bad("bass octave moved the place ("+hand+")")}
   let c=0;const fl=learn.follower(both.notes.filter(n=>n.m>=20&&n.m<=23),{now:()=>c,wait:()=>true,done:r=>{fr=r}});let fr=null;
   for(const s of fl.steps)s.notes.forEach(n=>{c+=15;fl.note(n.midi);if(n.staff>1)fl.note(n.midi-12)});
   const fw=fr?fr.log.reduce((a,l)=>a+l.wrong.length,0):-1;out.octave_learn=fw;if(fw!==0)bad("bass octave counted wrong in Learn mode: "+fw)}
  /* recency (Carter, 2026-12-04): early bad attempts fade, the last times through decide */
  {const P=h=>learn.problems({m:{0:{plays:h.length,wrong:0,missed:0,pause:0,uneven:0,h:h.map(w=>[0,w,0,0,0])}}})[0].colour;
   out.recency={learnedNow:P([3,4,2,1,0,0]),stillBad:P([0,0,0,2,2,1]),oneSlip:P([0,0,0,0,0,1]),improving:P([4,3,2,1,1,0]),firstTry:P([3])};
   if(out.recency.learnedNow!=="green")bad("two clean times through should leave the list");if(out.recency.stillBad!=="red")bad("recent trouble should be red");
   if(out.recency.oneSlip==="red")bad("one slip after clean runs shouldn't be red");if(out.recency.firstTry==="red")bad("a single first try shouldn't be red");if(out.recency.improving==="red")bad("improving lately shouldn't be red")}
  /* starting over (Carter, 2026-12-04): going back to the first note mid-way isn't a wrong note, in Learn mode or the spotter */
  {const sec=tl.notes.filter(n=>n.m>=0&&n.m<=3);let c=0,runs=[];const fl=learn.follower(sec,{now:()=>c+=200,wait:()=>true,done:r=>runs.push(r)});
   const fs=fl.steps;for(let k=0;k<7;k++)for(const n of fs[k].notes)fl.note(n.midi);for(const st_ of fs)for(const n of st_.notes)fl.note(n.midi);
   const w=runs.map(r=>r.log.reduce((a,l)=>a+l.wrong.length,0)),b=runs.map(r=>Object.keys(r.back).length);out.restartLearn={runs:runs.length,complete:runs.map(r=>r.complete),wrong:w,back:b};
   if(runs.length!==2||!runs[1].complete||w.some(Boolean)||b.some(Boolean))bad("starting over in Learn mode counted against you");
   const list=[{piece:"x",hand:"right",from:1,to:4,clean:true,measures:[]},{piece:"x",hand:"right",from:1,to:4,clean:false,partial:true,measures:[{wrong:0}]},{piece:"x",hand:"right",from:1,to:4,clean:true,measures:[]}];
   if(learn.streak(list,list[0])!==2)bad("starting over broke the clean streak");
   const ev7=[];const s7=learn.spotter(tl.notes,{other:tl.other,now:()=>c+=200,on:(k,x)=>ev7.push(k+":"+(x&&x.m))});
   const u=st.findIndex(x=>x.m===20);for(let k=u;k<u+8;k++)for(const n of st[k].notes)s7.note(n.midi);for(let k=0;k<6;k++)for(const n of st[k].notes)s7.note(n.midi);
   const wr=Object.values(s7.tally()).reduce((a,x)=>a+x.wrong,0);out.restartSpot={wrong:wr,at:s7.at()&&s7.steps.indexOf(s7.at())};if(wr||s7.steps.indexOf(s7.at())!==6)bad("starting over in the spotter counted against you or lost the place")}
  /* saving problem measures as patterns that need practice */
  localStorage.removeItem("myPatterns");patternLib.mine.reload();
  for(const m of[0,4,8]){const s=myPatterns.fromMeasure(score,m,{hand:"both",piece:{id:"minuet",name:piece.name}});
    if(s.error){bad("save m"+(m+1)+": "+s.error);continue}
    for(const x of s.saved){if(!x.needs||!x.src||x.src.m!==m)bad("not marked needs practice");try{patternLib.parseNotes(x.code)}catch(e){bad("bad code "+x.code)}}
    (out.saved=out.saved||[]).push(...s.saved.map(x=>[x.hand,x.path.slice(1).join(" › "),x.code,x.rhythm||"",x.desc||""]))}
  const sugg=weak.find?null:null;
  /* What to practise and the sight reading drill */
  const box=document.createElement("div");document.body.appendChild(box);await weak.mount(box,{songs:[],sight:[],intervals:[]});
  out.weakCards=[...box.querySelectorAll(".card small")].map(e=>e.textContent).filter(t=>t==="Needs practice").length;
  if(!out.weakCards)bad("no Needs practice suggestion");
  const id=patternLib.mine.list().notes[0].id;go("sight");sight.drill(id);
  out.drillMsg=document.getElementById("sr-warn").textContent;
  out.ticked=[...document.querySelectorAll("input[name=sr-rpat]:checked,input[name=sr-lpat]:checked")].map(e=>e.value);
  if(!out.ticked.includes(id))bad("pattern not ticked in sight reading");
  document.getElementById("sr-open").click();await new Promise(r=>setTimeout(r,300));out.sightWarn=document.getElementById("sr-warn").textContent;
  /* the button on the Learn setup */
  go("music");await music.goTo("minuet",{hand:"both",from:1,to:4,speed:60});out.spotBtn=!!document.getElementById("pr-spot2");if(!out.spotBtn)bad("no problem spots switch");
  /* through the real MIDI path with the pedal down: on() / off() / sustain() as the piano sends them */
  document.getElementById("pr-hand").value="right";document.getElementById("pr-open").click();
  if(learn.spot({piece:{id:"minuet",name:"Minuet"},score,view:{},hand:"right",msg:()=>{},beat:()=>{},panel:h=>{const d=document.createElement("div");d.innerHTML=h;document.body.appendChild(d);out.pedalReport=d.innerText.slice(0,500);return d},setSection:()=>{},refine:()=>{}})){
    sustain(true);for(let k=0;k<12;k++)for(const n of st[k].notes){on(n.midi,60);off(n.midi)}sustain(false);learn.stop();
    if(!/12 notes heard/.test(out.pedalReport||""))bad("pedal run not reported: "+out.pedalReport)}
  return out;
});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("PAGE ERRORS",errs);
console.log(r.bad.length||errs.length?"FAIL":"OK");
await b.close();process.exit(r.bad.length||errs.length?1:0)})();
