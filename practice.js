/* Tempo mode: count-in, moving cursor, note and timing checks, review */
const HIT=300,ONTIME=100; /* ms: widest window that counts as played, and what counts as on time */
const AHEAD=100; /* ms: how far ahead piano playback is scheduled */

/* Playback notes struck one by one: the same key in both hands at once plays once, and each note ends
   before the next strike of the same key (the caller leaves a short gap), so nothing cuts off or blurs. */
function separate(notes){
  const seen=new Set(),list=[...notes].filter(n=>!n.tieStop).sort((a,b)=>a.at-b.at).filter(n=>{const k=n.midi+"@"+n.at.toFixed(3);if(seen.has(k))return false;seen.add(k);return true});
  return list.map((n,i)=>{let end=n.at+n.dur;for(let j=i+1;j<list.length;j++)if(list[j].midi===n.midi&&list[j].at>n.at+.001){end=Math.min(end,list[j].at);break}return{...n,dur:end-n.at}});
}

/* AudioContext time at which a sound must start so it is heard at performance-time ms.
   Uses the output clock where the browser offers it, which already includes speaker/driver delay. */
function audioAt(ac,ms){
  const now=performance.now();let t;
  const o=ac.getOutputTimestamp&&ac.getOutputTimestamp();
  if(o&&o.performanceTime>0&&o.contextTime>0)t=o.contextTime+(ms-o.performanceTime)/1000;
  else t=ac.currentTime+(ms-now)/1000-(ac.outputLatency||ac.baseLatency||0);
  return Math.max(ac.currentTime,t);
}

/* Pure scoring: expected [{ms,midi,m}], played [{ms,midi}] */
function grade(expected,played){
  const exp=expected.map(e=>({...e,hit:null})),extra=[];
  for(const p of played){let best=null;for(const e of exp)if(!e.hit&&e.midi===p.midi&&Math.abs(p.ms-e.ms)<=HIT&&(!best||Math.abs(p.ms-e.ms)<Math.abs(p.ms-best.ms)))best=e;if(best)best.hit=p;else extra.push(p)}
  const loose=[...extra],missed=[],wrong=[];
  for(const e of exp.filter(x=>!x.hit)){const i=loose.findIndex(p=>Math.abs(p.ms-e.ms)<=HIT);if(i>=0)wrong.push({e,p:loose.splice(i,1)[0]});else missed.push(e)}
  const hits=exp.filter(e=>e.hit),d=hits.map(e=>e.hit.ms-e.ms),n=exp.length,bad={};
  for(const e of [...missed,...wrong.map(w=>w.e)])bad[e.m]=(bad[e.m]||0)+1;
  for(const p of loose)if(p.m!=null)bad[p.m]=(bad[p.m]||0)+1;
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  /* history for graphs: per written measure (0-based) and hand, [notes written, played correctly, on time] */
  const detail={};
  for(const e of exp){const m=detail[e.m]||(detail[e.m]={}),h=e.staff>1?"L":"R",c=m[h]||(m[h]=[0,0,0]);c[0]++;if(e.hit){c[1]++;if(Math.abs(e.hit.ms-e.ms)<=ONTIME)c[2]++}}
  /* one row per written note: [measure, pitch, hand 1=left, hit, ms early(-)/late, wrong pitch played instead, beat in measure,
     velocity played, ms the key was held, ms written, ms from the section start] (velocity/held/written null when unknown) */
  const held=p=>p&&p.end!=null?Math.round(p.end-p.ms):null;
  const notes=exp.map(e=>{const w=wrong.find(x=>x.e===e);return[e.m,e.midi,e.staff>1?1:0,e.hit?1:0,e.hit?Math.round(e.hit.ms-e.ms):null,w?w.p.midi:0,e.rel,e.hit&&e.hit.v!=null?e.hit.v:null,held(e.hit),e.end!=null?Math.round(e.end-e.ms):null,Math.round(e.ms)]});
  return{notes,detail,hands:metrics.of(notes),expected:n,correct:hits.length,wrong:wrong.length,missed:missed.length,extra:loose.length,
    accuracy:n?Math.round(100*hits.length/(n+loose.length)):0,
    offBy:Math.round(avg(d.map(Math.abs))),bias:Math.round(avg(d)),
    onTime:n?Math.round(100*d.filter(x=>Math.abs(x)<=ONTIME).length/n):0,bad,measures:[...new Set(exp.map(e=>e.m))]};
}

/* Stretches where nobody was playing: two or more measures in a row with written notes and nothing played.
   Measures that only hold rests neither count nor break a stretch. If nothing at all was played, everything is idle. */
function idleBars(bars,exp,played,msq){
  const rows=bars.map(b=>{const a=b.at*msq,z=(b.at+b.length)*msq;return{a,z,has:exp.some(e=>e.ms>=a-1&&e.ms<z-1),on:played.some(p=>p.ms>=a-150&&p.ms<z-150)}}).filter(r=>r.has);
  if(!played.length)return rows;
  const out=[];let run=[];const end=()=>{if(run.length>1)out.push(...run);run=[]};
  for(const r of rows)if(r.on)end();else run.push(r);end();return out;
}

function midiOut(){if(!midi)return null;const o=[...midi.outputs.values()].filter(o=>o.state==="connected"&&!/through/i.test(o.name));return o.find(o=>/p-?225|digital piano|yamaha/i.test(o.name))||o[0]||null}

/* One timed run through a timeline. Used by music practice and sight reading. */
function tempoRun({tl,bpm,metronome,playback=[],volume=64,adjust,countIn=true,startAt,onNearEnd,onBeat,onMeasure,onJudge,onEnd}){
  const msq=60000/bpm,first=tl.bars[0],beatQ=4/first.type,countBeats=countIn?first.beats:0,lead=300+countBeats*beatQ*msq;
  const t0=startAt??performance.now()+lead,expected=tl.notes.map(n=>({...n,ms:n.at*msq,end:(n.at+n.dur)*msq})),played=[],taken=new Set(),pedals=[];
  const clicks=[];for(let b=-countBeats;b<0;b++)clicks.push({q:b*beatQ,accent:b===-countBeats,count:true,n:b+countBeats+1});
  if(countBeats)clicks.push({q:-beatQ/2,count:true,half:true});
  for(const bar of tl.bars){const q=4/bar.type,full=bar.beats*q,written=bar.written??bar.length,offset=written<full-.01?full-written:0;
    for(let b=0;b<bar.beats;b++){const at=b*q-offset;if(at>=-.001&&at<written-.001)clicks.push({q:bar.at+(bar.warp?bar.warp(at):at),accent:b===0,n:b+1,m:bar.i})}}
  let ac=null,ci=0,measure=-1,over=false,near=false,out=playback.length?midiOut():null,oi=0;
  /* lift the sustain and sostenuto pedal on the piano first, so its playback notes end when written */
  if(out)try{out.send([176,64,0]);out.send([176,66,0])}catch(e){}
  const other=[];if(out)for(const n of separate(playback)){const d=n.dur*msq;other.push([n.at*msq,144,n.midi,volume]);other.push([n.at*msq+Math.max(30,d-Math.min(90,Math.max(35,d*.15))),128,n.midi,0])}other.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}
  function beep(c){clickAt(ac,t0+c.q*msq,c.accent)}
  let bi=0,mi=0;const shown=new Set();
  const timer=setInterval(()=>{
    const el=performance.now()-t0;
    while(ci<clicks.length&&clicks[ci].q*msq<=el+120){const c=clicks[ci++];if(c.count||metronome())beep(c)}
    while(bi<clicks.length&&clicks[bi].q*msq<=el){const c=clicks[bi++];if(!c.half&&onBeat)onBeat(c)}
    let m=null;for(const b of tl.bars)if(el>=b.at*msq)m=b.i;if(m!==null&&m!==measure){measure=m;onMeasure&&onMeasure(m)}
    /* the piano's playback is handed to the browser a little ahead, stamped with when it should sound */
    try{while(oi<other.length&&other[oi][0]<=el+AHEAD){const[at,s,n,v]=other[oi++];out.send([s,n,v],t0+at)}}catch(e){oi=other.length}
    expected.forEach((e,i)=>{if(!taken.has(i)&&!shown.has(i)&&el-adjust>e.ms+HIT){shown.add(i);onJudge&&onJudge("missed",e)}});
    if(onNearEnd&&!near&&el>=tl.length*msq-600){near=true;onNearEnd(t0+tl.length*msq)}
    if(el>tl.length*msq+HIT+Math.max(0,adjust))finish(false);
  },10);
  /* note-offs now and again just after anything already handed over could start */
  function silence(){if(out)try{const later=performance.now()+AHEAD+20;for(const n of new Set(other.map(o=>o[2]))){out.send([128,n,0]);out.send([128,n,0],later)}}catch(e){}}
  function finish(stopped){if(over)return;over=true;clearInterval(timer);if(stopped||!near)silence();if(ac)setTimeout(()=>ac.close(),200);
    const el=performance.now()-t0-adjust,upto=stopped?el-HIT:Infinity,exp=expected.filter((e,i)=>e.ms<=upto||taken.has(i));
    const idle=idleBars(tl.bars,exp,played,msq),here=ms=>idle.some(b=>ms>=b.a-1&&ms<b.z-1),dur=Math.min(el,tl.length*msq);
    const r=grade(exp.filter(e=>!here(e.ms)),played);r.partial=stopped;r.pedal=pedals;r.bpm=Math.round(bpm*10)/10;r.msq=Math.round(msq*10)/10;r.away=Math.round(idle.reduce((s,b)=>s+Math.max(0,Math.min(b.z,dur)-b.a),0)/1000);r.seconds=Math.max(0,Math.round(dur/1000)-r.away);onEnd(r)}
  return{tl,stop(){finish(true)},
    /* where the music is now, in quarter beats from the section start (negative during the count-in) */
    pos(){return(performance.now()-t0-(adjust||0))/msq},
    off(midiNote){if(over)return;const ms=noteTime()-t0-adjust;for(let i=played.length-1;i>=0;i--)if(played[i].midi===midiNote){if(played[i].end==null)played[i].end=ms;break}},
    pedal(down){if(over)return;pedals.push([Math.round(noteTime()-t0-adjust),down?1:0])},
    cancel(){if(over)return;over=true;clearInterval(timer);silence();if(ac)ac.close()},
    start:t0,
    wants(m){const ms=noteTime()-t0-adjust;return expected.some((e,i)=>!taken.has(i)&&e.midi===m&&Math.abs(ms-e.ms)<=HIT)||tl.other.some(o=>o.midi===m&&Math.abs(ms-o.at*msq)<=HIT)},
    note(midiNote,v){if(over)return;const ms=noteTime()-t0-adjust;if(ms<-HIT)return;
      let best=-1;expected.forEach((e,i)=>{if(!taken.has(i)&&e.midi===midiNote&&Math.abs(ms-e.ms)<=HIT&&(best<0||Math.abs(ms-e.ms)<Math.abs(ms-expected[best].ms)))best=i});
      /* notes belonging to the hand you aren't practicing are ignored */
      if(best<0&&tl.other.some(o=>o.midi===midiNote&&Math.abs(ms-o.at*msq)<=HIT))return;
      let bar=tl.bars[0];for(const b of tl.bars)if(ms>=b.at*msq)bar=b;const rel=Math.max(0,(ms/msq-bar.at)*(bar.written?bar.written/bar.length:1));played.push({ms,midi:midiNote,m:bar.i,v:v??null,end:null});
      if(best>=0){taken.add(best);onJudge&&onJudge("ok",expected[best],ms-expected[best].ms)}else onJudge&&onJudge("wrong",{midi:midiNote,m:bar.i,at:rel})}};
}

const resultHTML=(r,title="Results")=>{
  const lean=Math.abs(r.bias)<25?"centred on the beat":r.bias<0?"usually early":"usually late";
  return`<h3>${title}${r.partial?" (stopped early)":""}</h3><table><tr><td>Note accuracy</td><td><b>${r.accuracy}%</b></td></tr><tr><td>Correct / wrong / missed / extra</td><td>${r.correct} / ${r.wrong} / ${r.missed} / ${r.extra}</td></tr><tr><td>On time (within ${ONTIME} ms)</td><td><b>${r.onTime}%</b> of written notes</td></tr><tr><td>Average distance from beat</td><td>${r.correct?r.offBy+" ms, "+lean:"–"}</td></tr></table>${metrics.html(r.hands)}`};

const practice=(()=>{
  let learning=false,spotting=false,piece,score,view=null,make=null,run=null,next=null,marks=new Map(),painted=[],misses=[],loopTimer=null,token=0,pass=0,drag=null,anchor=null,dragged=false,cutA=null,cutB=null,auto=false;
  const q=i=>$("pr-"+i);
  const SAVED=[["hand","value"],["speed","value"],["metro","checked"],["live","checked"],["play","value"],["vol","value"],["mode","value"],["wait","value"],["times","value"],["size","value"],["tempos","checked"],["wait4","checked"],["lloop","checked"],["lspeed","value"],["lsound","value"],["tpl","checked"]];
  const onStage=()=>!$("songStage").hidden;
  function build(){
    const n=score.measures.length;
    /* no setup page (Carter, 2026-12-06): a piece opens straight on the practice screen. Settings the practice screen
       already has stay here hidden (they hold the saved values); the rest are under ⚙ Options. */
    $("prSetup").innerHTML=`<span hidden><select id="pr-hand"><option value="both">both hands</option><option value="right">right hand</option><option value="left">left hand</option></select>
    <input id="pr-speed" type="range" min="10" max="250" step="any" value="60"><input type="checkbox" id="pr-metro" checked><input type="checkbox" id="pr-live" checked>
    <input type="checkbox" id="pr-loop"><input id="pr-from" type="number" min="1" max="${n}" value="1"><input id="pr-to" type="number" min="1" max="${n}" value="${n}"><button type="button" id="pr-all"></button>
    <select id="pr-play"><option value="none">nothing</option><option value="both">the whole piece</option><option value="left">left hand only</option><option value="right">right hand only</option></select>
    <button id="pr-open"></button><span id="pr-note"></span></span><div class="cards">
    <fieldset><legend>Playing</legend><label title="Play sections twice where the score has repeat signs"><input type="checkbox" id="pr-rep"> Follow repeat signs</label><br><label><input type="checkbox" id="pr-tempos" checked> Follow tempo changes</label><br>
    <label title="Metronome off: wait on each note until you play the right one"><input type="checkbox" id="pr-wait4" checked> Wait for the right note (metronome off)</label><br>
    <label title="Shift all timing to make up for your speakers or piano">Timing adjust (ms) <input id="pr-adj" type="number" step="10" value="0"></label></fieldset>
    <fieldset><legend>Looping (metronome on)</legend><label>At the end <select id="pr-mode"><option value="instant">go straight back, no break</option><option value="count">count in again</option><option value="pause">pause, then count in</option></select></label><br>
    <label>Pause length (s) <input id="pr-wait" type="number" min="1" max="30" value="3"></label><br>
    <label>Times through <select id="pr-times"><option value="0">until I stop</option><option>2</option><option>3</option><option>5</option><option>10</option></select></label><br><small>Tap a measure on the sheet to loop it, tap another to end the loop there.</small></fieldset>
    <fieldset><legend>Sheet music</legend><label>Size <select id="pr-size"><option value="fit">fit to window</option><option value="0.7">small</option><option value="0.9">medium</option><option value="1.2">large</option><option value="1.5">extra large</option></select></label></fieldset>
    <fieldset><legend>Sound</legend><label>Piano volume <input id="pr-vol" type="range" min="20" max="110" step="5" value="64"></label></fieldset></div><div id="pr-learned"></div>`;
    /* the control panel above the piano: transport and display, section, switches, sound, view */
    const led=(id,label,title,on)=>`<label class="led" title="${title}"><input type="checkbox" id="pr-${id}"${on?" checked":""}> ${label}</label>`;
    /* one thin row (Carter, 2026-12-04): measures are chosen by clicking the sheet, sheet size and listen sound live in ⚙ Settings */
    $("prRun").innerHTML=`<button id="pr-go" class="big" title="Refinement practice: choose metronome and BPM, then play the chosen measures. Your playing is read and logged all the time without it.">▶ Start</button>
    <div id="pr-ref" class="refBox" hidden><b>Refinement practice</b> <label><input type="checkbox" id="pr-rmetro"> Metronome</label> <label id="pr-rbpmBox">at <input type="number" id="pr-rbpm" min="20" max="300" step="1"> BPM</label> <button type="button" id="pr-rgo" class="big">▶ Go</button> <button type="button" id="pr-rx" title="Cancel">✕</button></div><div class="kbLcd"><div id="pr-beat"></div><div id="pr-live-msg"></div></div>
    <div class="kbGroup" id="pr-led" title="Click a measure on the sheet to focus on it; click another (or drag, or shift-click) to loop a range. ✕ goes back to the whole piece."><span id="pr-sect"></span><button type="button" id="pr-whole2" title="Back to the whole piece">✕</button><select id="pr-hand2" title="Hand"><option value="both">both hands</option><option value="right">right hand</option><option value="left">left hand</option></select></div>
    <div class="kbGroup" id="pr-tog">${led("metro2","Metronome","On: count-in, set speed, timing graded. Off: no metronome, the app follows your own pace.")}<span id="pr-mspeed" title="Metronome speed"><input id="pr-speed2" type="range" min="10" max="250" step="any"> <b class="pr-bpm"></b></span>${led("live2","Live feedback","Colours for right and wrong notes as you play, and a copy of each note you play placed by how early (left) or late (right) you were (at your own pace, against your own tempo), with bands where you slowed down or sped up. Off: nothing is drawn.")}<input type="checkbox" id="pr-spot2" hidden checked><span class="tpBox"><input type="checkbox" id="pr-tpl" hidden><button type="button" id="pr-tpavg" class="tpAvg" title="Problem spots: the list of measures that give you trouble, and on the sheet where each note lands on average at a chosen BPM (at your own pace, also the measures you usually take slower or faster). The sheet view is only for when you're not playing.">⚑ Problem spots</button><span id="pr-tpbox"></span></span><button id="pr-res" hidden>Results</button></div>
    <div class="kbGroup"><select id="pr-play2" title="Piano plays along: the piano (or the computer) plays these notes with you. With the metronome off it plays the other hand's notes as you reach each one."><option value="none">Piano: off</option><option value="right">Piano: right</option><option value="left">Piano: left</option><option value="both">Piano: both</option></select><span id="pr-lbox" class="listenBox" title="Hear the section played so you can follow along. Nothing is scored."><button id="pr-listen">🔊 Listen</button>${led("lloop","Repeat","Listen again and again")}</span></div>`;
    $("prTools").innerHTML="";$("prTools").hidden=true;
    $("prReview").innerHTML="";
    let pref={};try{pref=JSON.parse(localStorage.getItem("prPrefs"))||{}}catch(e){}
    for(const[id,k]of SAVED)if(pref[id]!==undefined)q(id)[k]=pref[id];
    sync();
    q("speed").oninput=()=>sync();q("speed2").oninput=()=>{q("speed").value=q("speed2").value;sync()};
    q("speed2").onchange=()=>{save();if(run||loopTimer)restart()};
    q("metro").onchange=()=>sync();q("metro2").onchange=()=>{q("metro").checked=q("metro2").checked;save();if(refining())switchMode()};
    q("live2").onchange=()=>{q("live").checked=q("tpl").checked=q("live2").checked;save();plain();q("tpl").onchange()};q("size2").onchange=()=>{q("size").value=q("size2").value;save();refit()};
    q("spot2").onchange=()=>{save();if(!q("spot2").checked)learn.bgStop();else if(busy()&&!spotting)learn.bgStart({piece,score,hand:q("hand").value})};
    /* ⏱ Placement folded into Feedback (Carter, 2026-12-06): tpl is a hidden copy of the Feedback switch */
    q("tpl").onchange=()=>{q("tpl").checked=q("live").checked;if(q("tpl").checked&&avgOn)avgOff();save();if(own&&learn.active()){setTiming(view,q("tpl").checked?timingPlace.marks(own.tl,60,pieceGrid(),null):[]);return}timingMarks()};q("tpavg").onclick=toggleAvg;
    q("play2").onchange=()=>{q("play").value=q("play2").value;save();if(run||loopTimer){learn.bgStop();learn.bgStart(spotOpts());restart()}else if(learn.active()){learn.clear();startOwn()}};
    /* Start = refinement practice (Carter, 2026-12-08): it asks metronome on/off and the BPM, then plays the chosen
       measures. Without it the app reads and logs your playing all the time (autoRead). */
    q("go").onclick=()=>{if(learn.listening())stopListening();if(refining()){stop();return}const r=q("ref");if(!r.hidden){r.hidden=true;return}
      q("rmetro").checked=localStorage.getItem("prRefMetro")!=="0";q("rbpm").value=Math.round(score.tempo*q("speed").value/100);q("rbpmBox").hidden=!q("rmetro").checked;r.hidden=false};
    q("rmetro").onchange=()=>{q("rbpmBox").hidden=!q("rmetro").checked};q("rx").onclick=()=>{q("ref").hidden=true};
    q("rgo").onclick=refine;
    q("open").onclick=()=>enter();$("prMoreBtn").onclick=()=>{$("prMore").hidden=!$("prMore").hidden};$("prMoreClose").onclick=()=>{$("prMore").hidden=true};q("learned").textContent=window.learn?learn.summary(piece.id):"";q("res").onclick=()=>showReview(true);
    anchor=null;q("from").oninput=q("to").oninput=shade;q("all").onclick=()=>{if(run||loopTimer)return;q("from").value=1;q("to").value=n;q("loop").checked=false;anchor=null;shade()};
    q("size").onchange=()=>{if(q("size2"))q("size2").value=q("size").value;save();refit()};
    q("listen").onclick=()=>learn.listening()?stopListening():listenNow();
    q("hand2").onchange=()=>{q("hand").value=q("hand2").value;editLoop();shade()};q("whole2").onclick=()=>{cutA=cutB=null;q("from").value=1;q("to").value=n;anchor=null;editLoop()};
    q("lspeed").oninput=()=>{lbpm();if(learn.listening())learn.setListenSpeed(listenMsq())};q("lspeed").onchange=save;q("lloop").onchange=q("lsound").onchange=save;lbpm();
    $("prSetup").onchange=save;
  }
  function save(){try{localStorage.setItem("prPrefs",JSON.stringify(Object.fromEntries(SAVED.map(([id,k])=>[id,q(id)[k]]))))}catch(e){}}
  /* live feedback off: the stage shows no colours (sheet highlights, measure marks, pressed keys stay neutral) */
  function plain(){$("songStage").classList.toggle("nocolor",!q("live").checked);if(!q("live").checked&&view){clearMarks();if(!busy())learn.clear()}paint([...held.keys()])}
  function sync(){q("speed2").value=q("speed").value;if(q("tpl"))q("tpl").checked=q("live").checked;q("metro2").checked=q("metro").checked;q("live2").checked=q("live").checked;q("size2").value=q("size").value;q("play2").value=q("play").value;document.querySelectorAll(".pr-bpm").forEach(e=>e.textContent=e.closest("#prKb")?Math.round(score.tempo*q("speed").value/100)+" BPM":q("speed").value+"% ("+Math.round(score.tempo*q("speed").value/100)+" BPM)")}
  function screen(stage){$("songSetup").hidden=true;$("songStage").hidden=!stage}
  /* the sheet is drawn the first time the practice screen opens, when its size is known */
  function startLearn(){
    if(!view){q("live-msg").textContent="The sheet music is still loading.";return}
    const s=settings();clearMarks();anchor=null;shade();$("prReview").innerHTML="";showReview(false);
    const panel=h=>{$("prReview").innerHTML=h;q("res").hidden=false;showReview(true);return $("prReview")};
    if(learn.begin({piece,score,view,hand:s.hand,from:s.from,to:s.to,fromAt:s.fromAt,toAt:s.toAt,onset:ownOnset,wait:()=>q("wait4").checked,live:()=>q("live").checked,accomp:accomp(s.from,s.to),msq:60000/(score.tempo*q("speed").value/100),msg:t=>q("live-msg").textContent=t,beat:t=>q("beat").textContent=t,panel,
      end:()=>setTimeout(stop,0),runEnd:ownSettle,
      setSection:(hand,a,b)=>{learn.clear();spotting=false;q("hand").value=hand;select(a-1,b-1);showReview(false);q("live-msg").textContent="Section set to measures "+a+"–"+b+" ("+hand+"). Press Start."},
      refine:(hand,a,b,speed)=>{learn.clear();learn.bgStop();auto=false;q("metro").checked=true;q("hand").value=hand;select(a-1,b-1);q("speed").value=speed;sync();showReview(false);mode_();q("live-msg").textContent="Metronome on at "+speed+"%: press Start."}}))q("go").textContent=auto?"▶ Start":"■ Stop";
  }
  /* the problem spotter: the whole piece, wherever you play in it */
  function startSpot(){
    if(!view){q("live-msg").textContent="The sheet music is still loading.";return}
    const s=settings();clearMarks();anchor=null;shade();$("prReview").innerHTML="";showReview(false);
    const panel=h=>{$("prReview").innerHTML=h;q("res").hidden=false;showReview(true);return $("prReview")};
    if(learn.spot({piece,score,view,hand:s.hand,onset:ownOnset,live:()=>q("live").checked,accomp:accomp(),msq:60000/(score.tempo*q("speed").value/100),msg:t=>q("live-msg").textContent=t,beat:t=>q("beat").textContent=t,panel,
      setSection:(hand,a,b)=>{learn.clear();spotting=false;q("hand").value=hand;select(a-1,b-1);showReview(false);q("live-msg").textContent="Learn mode: measures "+a+"–"+b+" ("+hand+"). Press Start."},
      refine:()=>{}}))q("go").textContent=auto?"▶ Start":"■ Stop";
  }
  /* ---- one practice screen (Carter, 2026-12-04): the metronome switch picks timed practice (count-in, speed, timing
     graded) or your own pace (Learn mode: follows you through the chosen measures). With problem spots on, a spotter runs
     in the background whatever you practice and logs mistakes per measure over the whole piece; with the whole piece
     chosen at your own pace, it is the spotter itself that follows you, so you can jump around. ---- */
  const busy=()=>!!(run||loopTimer||learn.active());
  /* refinement practice running (not just the app reading your playing) */
  const refining=()=>!!(run||loopTimer||(learn.active()&&!auto));
  /* reading your playing all the time (Carter, 2026-12-08): own pace, the whole piece (follows you anywhere) or the
     chosen measures; every note is read and logged whether or not Live feedback draws it */
  function autoRead(){if(!onStage()||!view||busy()||learn.listening())return false;if(avgOn){avgOff();timingMarks()}
    q("metro").checked=false;sync();mode_();auto=true;startOwn();if(!learn.active()){auto=false;return false}q("go").textContent="▶ Start";
    if(midi)q("live-msg").textContent="Reading your playing"+(spotting?": play anywhere in the piece.":": "+q("sect").textContent.toLowerCase()+".")+" Press Start for refinement practice.";return true}
  function stopAuto(){if(!auto)return;auto=false;if(learn.active()){learn.clear();learn.bgStop();ownFlush()}}
  function refine(){q("ref").hidden=true;stopAuto();if(busy())stop();if(avgOn){avgOff();timingMarks()}
    const on=q("rmetro").checked,bpm=+q("rbpm").value;try{localStorage.setItem("prRefMetro",on?"1":"0")}catch(e){}q("metro").checked=on;if(on&&bpm>0)q("speed").value=bpm/score.tempo*100;sync();save();mode_();
    if(on){learn.bgStart(spotOpts());learn.bgSeek(settings().from-1,settings().to-1);begin()}
    else{const s=settings();learning=true;spotting=false;learn.bgStart(spotOpts());learn.bgSeek(s.from-1,s.to-1);startLearn();if(learn.active())ownStart()}}
  const spotOpts=()=>q("spot2").checked?{piece,score,hand:q("hand").value}:null;
  /* at your own pace the piano can only play the hand you aren't playing: its notes sound as you reach each step */
  function accomp(from,to){const who=q("play").value,h=q("hand").value,other=h==="right"?"left":h==="left"?"right":null;
    if(who==="none"||!other||(who!=="both"&&who!==other))return[];return buildTimeline(score,from?{from:from-1,to:to-1,hand:other,fromAt:cutA,toAt:cutB}:{hand:other}).notes}
  /* own pace timing (Carter, 2026-12-06): your tempo from a line fitted through your notes (timing-place.js ownPace);
     placement copies, the playhead and the log work as with the metronome, logged under your average tempo (5 BPM steps) */
  let own=null;
  /* tempo changes as bands over the measures (Carter, 2026-12-06) */
  const changeBands=ch=>ch.map(c=>({from:c.m,to:Math.max(c.m,c.end??c.m),kind:c.to<c.from?"slow":"fast",label:(c.to<c.from?"↘ ":"↗ ")+c.from+" → "+c.to}));
  function tempoBands(list){if(view&&window.setTempoBands)setTempoBands(view,list)}
  function ownStart(){ownFlush();if(!view||!window.timingPlace)return;const s=settings(),tl=spotting?buildTimeline(score,{hand:s.hand}):buildTimeline(score,{from:s.from-1,to:s.to-1,hand:s.hand,fromAt:s.fromAt,toAt:s.toAt});
    own=timingPlace.ownPace(tl);if(avgOn)avgOff();tempoBands([]);setTiming(view,q("tpl").checked?timingPlace.marks(tl,60,pieceGrid(),null):[]);
    if(window.playhead)playhead(view,()=>own&&learn.active()&&own.tl===tl?{tl,pos:()=>{const p=own.pos();return p==null?-1:p}}:null)}
  function ownOnset(x){if(!own)return;const nc=own.changes.length,ups=own.add(x.s,x.t,x.k);if(!q("tpl").checked||!view||!view.tm)return;if(own.changes.length!==nc)tempoBands(changeBands(own.changes));
    for(const u of ups)for(const n of u.notes)timingPlace.liveMark(view,n,u.ms,60000/u.msq)}
  /* the end of a time through: place the copies of the chords still waiting for notes after them (Carter, 2026-12-08) */
  function ownSettle(){if(!own||!view||!view.tm||!q("tpl").checked)return;try{for(const u of own.finish())for(const n of u.notes)timingPlace.liveMark(view,n,u.ms,60000/u.msq)}catch(e){}}
  function ownFlush(){if(!own)return;const o=own;own=null;try{o.finish();const b=timingPlace.logOwn("own:piece:"+piece.id,o,pieceGrid());
    if(b)q("live-msg").textContent="Your average tempo: about "+b+" BPM."+(o.changes.length?" Tempo changes: "+o.changes.slice(-3).map(c=>"m"+(c.m+1)+" "+c.from+"→"+c.to).join(", ")+".":"")+(o.pauses.length?" "+o.pauses.length+" pause"+(o.pauses.length>1?"s":"")+" (longest "+(Math.max(...o.pauses.map(p=>p.ms))/1000).toFixed(1)+" s), left out of the tempo.":"");
    tempoBands(changeBands(o.changes));const ch=timingPlace.tempoChart(o);if(ch&&$("prReview")){$("prReview").insertAdjacentHTML("afterbegin",ch);showReview(true)}}catch(e){console.warn("own timing",e)}}
  function startOwn(){const s=settings();spotting=q("spot2").checked&&s.whole;learning=true;
    if(spotting){learn.bgStop();startSpot()}else{learn.bgStart(spotOpts());learn.bgSeek(s.from-1,s.to-1);startLearn()}if(learn.active())ownStart()}
  /* the metronome switched while playing: stop what's running without its report and start the other way of practicing */
  function switchMode(){learning=!q("metro").checked;mode_();if(!busy())return;
    if(learn.active())learn.clear();else{clearTimeout(loopTimer);loopTimer=null;if(next){next.cancel();next=null}if(run){run.cancel();run=null}}
    if(q("metro").checked){spotting=false;learn.bgStart(spotOpts());begin()}else startOwn()}
  function showSpots(){if(!view)return;const panel=h=>{$("prReview").innerHTML=h;q("res").hidden=false;showReview(true);return $("prReview")};
    learn.spots({piece,score,view,hand:q("hand").value,panel,msg:t=>q("live-msg").textContent=t,beat:t=>q("beat").textContent=t,
      setSection:(hand,a,b)=>{if(busy())stop();q("metro").checked=false;sync();learning=true;mode_();q("hand").value=hand;select(a-1,b-1);showReview(false);q("live-msg").textContent="Own pace: measures "+a+"–"+b+" ("+hand+"). Press Start."},refine:()=>{}})}
  /* ---- Listen (Learn mode): plays the chosen hand and measures, ungraded, optionally looping ---- */
  function lbpm(){q("lbpm").textContent=q("lspeed").value+"% ("+Math.round(score.tempo*q("lspeed").value/100)+" BPM)"}
  /* speed changes while listening carry on from the same spot */
  let listenBase=null;const listenMsq=()=>60000/(listenBase*q("lspeed").value/100);
  function stopListening(){learn.stopListen();q("listen").textContent="🔊 Listen"}
  function listenNow(){
    if(!view){q("live-msg").textContent="The sheet music is still loading.";return}
    if(learn.active()){learn.stop();q("go").textContent="▶ Start"}learn.stopListen();
    const s=settings(),tl=buildTimeline(score,{from:s.from-1,to:s.to-1,hand:s.hand,repeats:s.repeats,tempos:q("tempos").checked,fromAt:s.fromAt,toAt:s.toAt});
    if(!tl.notes.length){q("live-msg").textContent="There are no notes for that hand in those measures.";return}
    clearMarks();shade();showReview(false);
    const what="measures "+s.from+"–"+s.to+(s.hand==="both"?"":", "+s.hand+" hand");
    listenBase=tl.base;const l=learn.listen(tl,{msq:listenMsq(),view,sound:q("lsound").value,noPedal:true,detach:true,volume:+q("vol").value||70,loop:()=>q("lloop").checked,
      onPass:n=>q("beat").textContent="Listening: "+what+" · time "+(n+1),
      onEnd:why=>{q("listen").textContent="🔊 Listen";q("beat").textContent="";if(why==="no-piano")q("live-msg").textContent="Connect the piano, or choose computer / headset sound.";else if(why==="no-sound")q("live-msg").textContent="This browser can't play sound."}});
    if(!l)return;q("listen").textContent="■ Stop listening";q("beat").textContent="Listening: "+what;
    q("live-msg").textContent="Play along if you like. Nothing is scored."+(l.usesPiano?"":" Sound is coming from the computer.")}
  function mode_(){learning=!q("metro").checked;syncLoop();q("mspeed").hidden=true;$("prRun").classList.toggle("learning",learning)}
  /* ---- falling notes instead of the sheet (Carter, 2026-12-05) ---- */
  let fallKey="",fallTl=null,fallAt=null,wholeKey="",wholeTl=null,fallIdle=null,fallDrag=null;
  const fallingOn=()=>localStorage.getItem("prView")==="falling";
  /* the whole piece, written order: what the scroll bar runs along, and what shows while nothing is playing */
  function whole(){const k=piece&&piece.id;if(k!==wholeKey){wholeKey=k;wholeTl=buildTimeline(score,{hand:"both"})}return wholeTl}
  const playing=()=>!!(run||next||learn.active()||learn.listening());
  function fallLine(){if(!playing()||fallDrag!==null)return whole();const s=settings(),own=learn.active(),key=[piece&&piece.id,s.from,s.to,own?spotting:"t",s.repeats,q("tempos").checked].join();
    if(key!==fallKey){fallKey=key;fallTl=own&&spotting?buildTimeline(score,{hand:"both"}):own?buildTimeline(score,{from:s.from-1,to:s.to-1,hand:"both",fromAt:s.fromAt,toAt:s.toAt}):buildTimeline(score,{from:s.from-1,to:s.to-1,repeats:s.repeats,tempos:q("tempos").checked,hand:"both",fromAt:s.fromAt,toAt:s.toAt})}return fallTl}
  const barAt=m=>{const b=whole().bars.find(b=>b.i===m);return b?b.at:0};
  /* listening and the metronome move at a steady rate (a note touches the line as it starts and its top passes the line as
     it ends); at your own pace the notes wait for you and glide to the next one */
  function fallPos(){if(fallDrag!==null)return fallDrag;
    if(learn.listening()){const p=learn.listenPos();return p}
    if(next&&next.pos()>=0)return next.pos();if(run)return run.pos();
    if(learn.active()){const w=learn.where();if(w)fallAt=w.at;return fallAt}
    fallAt=null;return fallIdle!==null?fallIdle:barAt(settings().from-1)}
  /* the same moment on the whole-piece line (for the scroll bar) */
  function fallWhole(){const p=fallPos();if(p==null)return null;if(!playing()||fallDrag!==null)return p;const b=fallLine().bars.find(b=>p>=b.at&&p<b.at+b.length)||fallLine().bars[p<0?0:fallLine().bars.length-1];return b?barAt(b.i)+Math.max(0,p-b.at):p}
  /* the scroll bar: drag to look through the piece, let go to start from that measure (Carter, 2026-12-06) */
  function fallDrop(at){fallDrag=null;const w=whole(),b=w.bars.find(b=>at>=b.at&&at<b.at+b.length)||w.bars[at<=0?0:w.bars.length-1];if(!b)return;
    const n=score.measures.length,m=b.i+1,to=+q("to").value||n;fallIdle=b.at;anchor=null;q("from").value=m;q("to").value=to>=m?to:n;q("loop").checked=!(m===1&&+q("to").value===n);
    if(learn.listening()){shade();save();listenNow()}else{picked();shade()}q("live-msg").textContent="From measure "+m+"."+(playing()?"":" Press Start, or 🔊 Listen.")}
  function viewMode(){const on=fallingOn()&&onStage();$("prView").textContent=fallingOn()?"🎼 Sheet music":"▼ Falling notes";$("sheetBox").style.visibility=on?"hidden":"";
    if(on)falling.show({box:$("sheetBox"),keys:()=>document.querySelector("#musicPiano #piano"),notes:()=>fallLine().notes,bars:()=>fallLine().bars,pedals:()=>fallLine().pedals||[],hand:()=>q("hand").value,pos:fallPos,
      smooth:()=>learn.active()&&!learn.listening()&&fallDrag===null,
      beats:()=>({fit:8,"0.7":11,"0.9":8,"1.2":6,"1.5":5})[q("size").value]||8,plain:()=>!q("live").checked,tap:m=>tapMeasure(m),
      scroll:{total:()=>whole().length,at:fallWhole,drag:at=>{fallDrag=Math.max(0,Math.min(whole().length,at))},drop:at=>fallDrop(Math.max(0,Math.min(whole().length-.01,at)))},
      idle:()=>playing()?"":"Notes fall onto the keys: play each one as it reaches the line. Tap a bar to loop it, or drag the bar on the right to move through the piece. Press Start."});else falling.hide()}
  $("prView").onclick=()=>{localStorage.setItem("prView",fallingOn()?"sheet":"falling");viewMode()};
  function enter(){mode_();plain();screen(true);viewMode();showReview(false);q("live-msg").textContent=midi?(learning?"Metronome off: the app follows your pace. "+(settings().whole&&q("spot2").checked?"Play anywhere in the piece.":"Drag on the sheet to choose measures."):"Metronome on: press Start for a count-in.")+" Press Start.":"Connect your piano first (home screen → Connect piano). You can still click the keys to try it.";center();
    if(view){refit();autoRead();return}const t=++token;make().then(x=>{if(t===token){view=x;view.staffOf=()=>({right:1,left:2})[q("hand").value]||null;refit();autoRead()}})}
  function back(){falling.hide();$("sheetBox").style.visibility="";stop();learn.clear();leaveFull();showReview(false);screen(false)}
  function showReview(on){$("prPanel").hidden=!on||!$("prReview").innerHTML;q("res")&&(q("res").hidden=!$("prReview").innerHTML)}
  function refit(){if(!view||!q("size")||!onStage())return;painted=[];sizeSheet(view,q("size").value);shade()}
  /* the loop editor on the practice screen shows the same measures and hand as setup */
  function syncLoop(){if(!q("sect"))return;const n=score.measures.length,a=+q("from").value||1,b=+q("to").value||n,whole=a<=1&&b>=n;
    q("sect").textContent=whole?"Whole piece":a===b?"Measure "+a:"Measures "+Math.min(a,b)+"–"+Math.max(a,b);q("whole2").hidden=whole;q("hand2").value=q("hand").value;}
  /* a change made on the practice screen (Carter, 2026-12-04): applied to setup, and whatever is running starts again with it */
  function editLoop(){const n=score.measures.length,a=+q("from").value||1,b=+q("to").value||n;q("from").value=Math.min(a,b);q("to").value=Math.max(a,b);
    if(!learning)q("loop").checked=!(Math.min(a,b)===1&&Math.max(a,b)===n&&cutA==null&&cutB==null);save();shade();
    const what="measures "+q("from").value+"–"+q("to").value+", "+(q("hand").value==="both"?"both hands":q("hand").value+" hand");
    if(learn.active()){const was=q("live-msg").textContent,a0=auto;learn.clear();learn.bgStop();startOwn();q("live-msg").textContent=a0?was:"Now: "+what+". Carry on playing."}
    else if(run||loopTimer){learn.bgStop();learn.bgStart(spotOpts());restart();q("live-msg").textContent="Now: "+what+"."}else q("live-msg").textContent="Set to "+what+". Press Start."}
  function shade(){syncLoop();if(!view)return;cutMarks();const n=score.measures.length,a=+q("from").value||1,b=+q("to").value||n;if(a===1&&b===n)shadeMeasures(view,1,0);else shadeMeasures(view,Math.min(a,b)-1,Math.max(a,b)-1)}
  function select(a,b,keep){if(!keep){cutA=cutB=null}q("from").value=Math.min(a,b)+1;q("to").value=Math.max(a,b)+1;q("loop").checked=true;shade();q("live-msg").textContent=a===b?"Looping measure "+(a+1)+".":"Looping measures "+q("from").value+" to "+q("to").value+"."}
  /* drag across measures to highlight a loop; or click the first and then the last */
  const box=$("sheetBox");
  box.addEventListener("pointerdown",e=>{if(!view||e.button>0||!onStage())return;const m=measureAt(view,e);dragged=false;drag=m===null?null:{from:m,to:m,x:e.clientX,a:relAt(m,e)};if(!drag)return;e.preventDefault();
    if(e.shiftKey){const a=(+q("from").value||1)-1;drag=null;select(a,m);anchor=null;picked();}});
  /* a drag picks single notes (Carter, 2026-12-08): the loop starts on the note where the drag began and ends on the note
     where it's let go; a tap still picks the whole measure */
  box.addEventListener("pointermove",e=>{if(!drag)return;const m=measureAt(view,e);if(m===null||drag.a==null)return;if(!dragged&&m===drag.from&&Math.abs(e.clientX-drag.x)<12)return;
    const r=relAt(m,e);if(r==null)return;if(dragged&&m===drag.to&&r===drag.b)return;drag.to=m;drag.b=r;dragged=true;anchor=null;noteLoop(drag.from,drag.a,m,r)});
  addEventListener("pointerup",()=>{if(!drag)return;const d=drag;drag=null;if(dragged){picked();return}
    tapMeasure(d.from)});
  /* one tap loops that measure, a second tap ends the loop there (Carter, 2026-12-05) */
  /* tapping the one measure that's looped takes the loop away (Carter, 2026-12-06) */
  /* the written note time (quarters into measure m) nearest the pointer */
  function relAt(m,e){try{const u=10*view.osmd.zoom,x=(e.clientX-view.holder.getBoundingClientRect().left)/u;let best=null,d=1e9;
      for(const gm of view.osmd.GraphicSheet.MeasureList[m])if(gm)for(const se of gm.staffEntries){if(!se.graphicalVoiceEntries.some(v=>v.notes.some(g=>g.sourceNote&&!g.sourceNote.isRest())))continue;
        const dx=Math.abs(se.PositionAndShape.AbsolutePosition.x-x);if(dx<d){d=dx;best=Math.round(se.relInMeasureTimestamp.RealValue*4*1000)/1000}}return best}catch(e){return null}}
  const beatOf=(m,r)=>{const b=score.measures[m],per=4/(b.type||4),v=Math.round((1+r/per)*100)/100;return"measure "+(m+1)+", beat "+v};
  function noteLoop(m1,a,m2,b){if(m2<m1||(m2===m1&&b<a))[m1,a,m2,b]=[m2,b,m1,a];cutA=a;cutB=b;/* both ends kept even on a measure's first or last note, so both brackets show (Carter, 2026-12-08) */select(m1,m2,true);
    q("live-msg").textContent="Looping from "+beatOf(m1,a)+" to "+beatOf(m2,b)+". Tap a measure to loop whole measures again."}
  function cutMarks(){if(!view||!view.holder)return;view.holder.querySelectorAll(".cutMark").forEach(e=>e.remove());if(!view.osmd)return;const u=10*view.osmd.zoom;
    const put=(m,r,end)=>{const x=sheetX(view,m,r),box=measureBox(view,m);if(x==null||!box)return;const d=document.createElement("div");d.className="cutMark"+(end?" end":"");Object.assign(d.style,{left:(x*u+(end?8:-6))+"px",top:box.top+"px",height:box.height+"px"});view.holder.appendChild(d)};
    if(cutA!=null)put((+q("from").value||1)-1,cutA,false);if(cutB!=null)put((+q("to").value||1)-1,cutB,true)}
  function tapMeasure(m){const n=score.measures.length;if(+q("from").value===m+1&&+q("to").value===m+1&&n>1){anchor=null;q("whole2").onclick();q("live-msg").textContent="Loop taken away: the whole piece.";return}
    if(anchor===null){anchor=m;select(m,m);picked();q("live-msg").textContent+=" Tap another measure to end the loop there, ✕ for the whole piece."}else{select(anchor,m);anchor=null;picked()}}
  /* measures picked on the sheet: while practicing, carry on with them straight away */
  function picked(){const keep=anchor;if(busy())editLoop();else{save();syncLoop()}anchor=keep}
  function settings(){const n=score.measures.length,clamp=v=>Math.min(n,Math.max(1,Math.round(+v)||1));let a=clamp(q("from").value),b=clamp(q("to").value);if(a>b)[a,b]=[b,a];q("from").value=a;q("to").value=b;
    return{mode:"tempo",hand:q("hand").value,from:a,to:b,speed:+q("speed").value,repeats:q("rep").checked,metronome:q("metro").checked,whole:a===1&&b===n&&cutA==null&&cutB==null,fromAt:cutA,toAt:cutB}}
  function clearMarks(){for(const n of painted)colorNote(view,n,null);painted=[];marks.clear();misses=[];clearGhosts(view);paint([...held.keys()])}
  function begin(){pass=0;tempoBands([]);$("prReview").innerHTML="";showReview(false);start()}
  /* a speed change starts the section again; the interrupted try isn't saved */
  function restart(){clearTimeout(loopTimer);loopTimer=null;if(next){next.cancel();next=null}if(run){run.cancel();run=null}begin()}
  /* timing placement on the sheet (Carter, 2026-12-06; timing-place.js): two buttons, never on together.
     ⏱ Placement: while a try runs (metronome on), each played note's copy goes where it was played, snapped to the grid
     and stopped at the edge; the copies stay after the try. 📊 Average: only when not playing, a copy at each note's
     average at a chosen logged BPM. Every timed note's exact ms is logged per BPM whether or not either is on. */
  let tmLast=null,avgOn=false,avgBpm=null,avgSrc=null,gridOf=null,avgLive=null;
  const curBpm=()=>Math.round(score.tempo*q("speed").value/100*10)/10,src=()=>(q("metro").checked?"":"own:")+"piece:"+piece.id;
  function pieceGrid(){if(!gridOf||gridOf.score!==score)gridOf={score,g:timingPlace.grid(buildTimeline(score))};return gridOf.g}
  function sectionTl(){const s=settings();return buildTimeline(score,{from:s.from-1,to:s.to-1,repeats:s.repeats,hand:s.hand,fromAt:s.fromAt,toAt:s.toAt})}
  function liveTiming(n,diff){if(!view||!view.tm||!q("tpl").checked||!q("metro").checked||!tmLast)return;timingPlace.liveMark(view,n,diff,tmLast.bpm)}
  /* the average view turns live feedback off (Carter, 2026-12-06) and puts it back when it closes */
  function avgOff(){const was=avgOn;avgOn=false;tempoBands([]);$("songStage").classList.remove("noMeas");if(was&&/Problem spots/.test($("prReview").querySelector("h3")?.textContent||"")){$("prReview").innerHTML="";showReview(false)}q("tpavg").classList.remove("on");q("tpbox").innerHTML="";if(avgLive!==null){q("live").checked=q("live2").checked=q("tpl").checked=avgLive;avgLive=null;save();plain()}}
  function toggleAvg(){if(avgOn){avgOff();timingMarks();return}
    /* ⚑ Problem spots and the average view are one button (Carter, 2026-12-06): while playing it shows the list only */
    if(refining()){showSpots();q("live-msg").textContent="The timing on the sheet shows once you stop.";return}stopAuto();
    avgOn=true;q("tpl").checked=false;avgLive=q("live").checked;q("live").checked=q("live2").checked=false;save();plain();q("tpavg").classList.add("on");q("live-msg").textContent="";
    /* every tempo logged for this piece, with the metronome and at your own pace, in one list (Carter, 2026-12-07):
       the one you're set to now is picked first */
    const mine=src(),S=["piece:"+piece.id,"own:piece:"+piece.id],L=[];avgList=L;
    for(const sr of S)for(const x of timingPlace.bpms(sr))L.push({src:sr,bpm:x.bpm,tries:x.tries,own:sr.startsWith("own:")});
    /* "Any BPM" pools every tempo, metronome and own pace (Carter, 2026-12-08) */
    if(L.length>1)L.unshift({src:S,bpm:"any",tries:L.reduce((t,x)=>t+x.tries,0),any:true});
    if(!L.length){avgBpm=null;avgSrc=null}
    else if(avgBpm==="any"&&L[0].any){avgSrc=L[0].src}
    else{const want=avgSrc&&L.find(x=>x.src===avgSrc&&Math.abs(x.bpm-avgBpm)<.05)||L.filter(x=>x.src===mine).sort((a,b)=>Math.abs(a.bpm-curBpm())-Math.abs(b.bpm-curBpm()))[0]||[...L].sort((a,b)=>b.tries-a.tries)[0];avgBpm=want.bpm;avgSrc=want.src}
    timingMarks();showSpots();timingList();layerCtl()}
  /* ⚑ Problem spots is a panel of layers to show on the sheet (Carter, 2026-12-07): average note placement, average tempo
     (speeding up / slowing down), problem measures, filtered by the starting BPM; the choices are remembered */
  let avgList=[];const LAYERS="prLayers";
  const layers=()=>{try{return{place:true,tempo:true,meas:true,...JSON.parse(localStorage.getItem(LAYERS)||"{}")}}catch(e){return{place:true,tempo:true,meas:true}}};
  function layerCtl(){const box=$("prReview");const old=box.querySelector(".tpCtl");if(old)old.remove();if(!avgOn)return;const Ly=layers(),L=avgList;
    const cur=avgBpm==="any"?0:L.findIndex(x=>x.src===avgSrc&&Math.abs(x.bpm-avgBpm)<.05);
    box.insertAdjacentHTML("afterbegin",`<div class="tpCtl"><b>⚑ Problem spots: show on the sheet</b><br>
      <label><input type="checkbox" data-ly="place"${Ly.place?" checked":""}> Average note placement</label><br>
      <label><input type="checkbox" data-ly="tempo"${Ly.tempo?" checked":""}> Average tempo: where you speed up or slow down</label><br>
      <label><input type="checkbox" data-ly="meas"${Ly.meas?" checked":""}> Problem measures</label><br>
      <label>Hand <select class="tp-hand">${[["both","both hands"],["right","right hand"],["left","left hand"]].map(([v,t])=>`<option value="${v}"${v===hOf()?" selected":""}>${t}</option>`).join("")}</select></label><br>
      ${L.length?`<label>Starting BPM <select class="tp-bpm">${L.map((x,i)=>`<option value="${i}"${i===cur?" selected":""}>${x.any?"Any BPM (all tempos)":x.own?"about "+x.bpm+" BPM, own pace":x.bpm+" BPM, metronome"} (${x.tries} tr${x.tries>1?"ies":"y"})</option>`).join("")}</select></label>`:"<small>No timing logged for this piece yet. Play it (metronome on or off) and each note's timing is kept.</small>"}</div>`);
    const c=box.querySelector(".tpCtl"),sel=c.querySelector(".tp-bpm");
    if(sel)sel.onchange=()=>{const x=L[+sel.value];avgBpm=x.bpm;avgSrc=x.src;timingMarks();timingList();layerCtl()};
    c.querySelector(".tp-hand").onchange=e=>{avgHand=e.target.value;timingMarks();timingList();layerCtl()};
    c.querySelectorAll("[data-ly]").forEach(b=>b.onchange=()=>{const v=layers();v[b.dataset.ly]=b.checked;try{localStorage.setItem(LAYERS,JSON.stringify(v))}catch(e){}timingMarks()});
    $("songStage").classList.toggle("noMeas",!Ly.meas)}
  /* the notes whose timing needs work at the chosen BPM, in plain words (Carter, 2026-12-06), above the problem spots list */
  /* the average view covers the whole piece (your hand), not only the measures chosen now */
  let avgHand=null;const hOf=()=>avgHand||q("hand").value;
  const avgTl=()=>buildTimeline(score,{hand:hOf()});
  /* averages for the hand chosen in the Problem spots panel only (Carter, 2026-12-08) */
  const handAvg=A=>{const h=hOf();if(!A||h==="both")return A;const w=h==="left"?"L":"R";const B=new Map([...A].filter(([k])=>k.split("|")[1]===w));B.ref=A.ref;return B};
  function timingList(){const box=$("prReview");const old=box.querySelector(".tpList");if(old)old.remove();if(!avgOn||!avgBpm)return;
    const L=timingPlace.problemNotes(avgSrc,avgBpm,avgTl()).slice(0,8);
    box.insertAdjacentHTML("afterbegin",`<div class="tpList"><b>⏱ Timing at ${avgBpm==="any"?"any BPM":avgBpm+" BPM"}</b>`+(L.length?"<ul>"+L.map(x=>"<li>"+x.text+"</li>").join("")+"</ul>":"<p>No notes with timing trouble at this BPM yet.</p>")+"</div>");showReview(true)}
  /* starting: lines where each note should be played (placement on); idle: the average view, or this try's copies stay */
  function timingMarks(tl,s,live){if(tl)tmLast={tl,s,bpm:tl.base*s.speed/100};if(!view||!window.setTiming||!window.timingPlace)return;
    if(live){if(avgOn)avgOff();setTiming(view,q("tpl").checked&&q("metro").checked?timingPlace.marks(tl,tmLast.bpm,pieceGrid(),null):[]);return}
    if(avgOn){const Ly=layers(),A=handAvg(avgBpm?timingPlace.averages(avgSrc,avgBpm):null);$("songStage").classList.toggle("noMeas",!Ly.meas);
      setTiming(view,avgBpm&&Ly.place?timingPlace.marks(avgTl(),avgBpm==="any"?(A&&A.ref)||60:avgBpm,pieceGrid(),A):[]);
      /* own pace: measures you usually take slower or faster than your average for the piece (5% or more, 2+ tries);
         with the metronome: measures where your notes come early (rushing) or late (dragging) on average, 30 ms or more */
      let bands=[];if(Ly.tempo&&avgSrc){if(typeof avgSrc==="string"&&avgSrc.startsWith("own:"))bands=timingPlace.usual(avgSrc).filter(x=>x.n>=2&&Math.abs(x.pct)>=5).map(x=>({from:x.m,to:x.m,kind:x.pct<0?"slow":"fast",label:"usually "+(x.pct<0?"↘ "+(-x.pct)+"% slower":"↗ "+x.pct+"% faster")}));
        else if(A){const by=new Map();for(const[k,a]of A){const m=+k.split("|")[0];if(!by.has(m))by.set(m,[]);by.get(m).push(a.off)}
          for(const[m,v]of by){const o=Math.round(v.reduce((t,x)=>t+x,0)/v.length);if(v.length>=2&&Math.abs(o)>=30)bands.push({from:m,to:m,kind:o<0?"fast":"slow",label:o<0?"↗ rushes "+(-o)+" ms":"↘ drags "+o+" ms"})}}}
      tempoBands(bands);return}
    if(!q("tpl").checked)setTiming(view,[])}
  function idle(){learn.bgStop();q("go").textContent="▶ Start";q("beat").textContent="";marks.clear();paint([...held.keys()])}
  /* one pass through the section. With startAt, it follows the previous pass without a break. */
  function start(startAt){
    const s=settings(),part={from:s.from-1,to:s.to-1,repeats:s.repeats,tempos:q("tempos").checked,fromAt:s.fromAt,toAt:s.toAt},tl=buildTimeline(score,{...part,hand:s.hand});
    if(!tl.notes.length){q("live-msg").textContent="There are no notes for that hand in those measures.";idle();return}
    const who=q("play").value,playback=who==="none"?[]:buildTimeline(score,{...part,hand:who}).notes,chained=startAt!==undefined,number=++pass;
    clearTimeout(loopTimer);loopTimer=null;learn.bgSeek(s.from-1,q("loop").checked?s.to-1:null);
    if(!chained){
      if(!midi)q("live-msg").textContent="Connect your piano first (home screen → Connect piano). You can still click the keys to try it.";else q("live-msg").textContent=playback.length&&!midiOut()?"No piano output found, so there is no playback.":"";
      clearMarks();anchor=null;shade();markMeasure(view,tl.bars[0].i);q("go").textContent="■ Stop";timingMarks(tl,s,true)}
    let fresh=chained,mine;const wrong=[],timed=[];
    const again=()=>q("loop").checked&&(+q("times").value===0||number<+q("times").value);
    mine=tempoRun({tl,bpm:tl.base*s.speed/100,metronome:()=>q("metro").checked,playback,volume:+q("vol").value,adjust:+q("adj").value||0,countIn:!chained,startAt,
      onNearEnd:end=>{if(run===mine&&!next&&q("mode").value==="instant"&&again())next=start(end)},
      onBeat:c=>q("beat").textContent=c.count?"Count-in: "+countWord(c.n-1,tl.bars[0].beats):"Measure "+(c.m+1)+", beat "+c.n+(q("loop").checked?" · time "+number:""),
      onMeasure:m=>{if(fresh){fresh=false;clearMarks()}markMeasure(view,m)},
      onJudge:(kind,n,diff)=>{
        if(kind==="ok"&&diff!=null&&q("metro").checked)timed.push({n,ms:diff});
        if(kind==="wrong"){const w={m:n.m,midi:n.midi,rel:n.at};wrong.push(w);if(q("live").checked)ghost(view,w,s.hand)}
        if(kind==="ok"&&diff!=null)liveTiming(n,diff);
        if(!q("live").checked)return;
        if(kind!=="missed"){marks.set(n.midi,kind==="ok"?"#2fbf71":"#e5484d");paint([...held.keys()])}
        if(n.rel!==undefined){colorNote(view,n,kind==="ok"?"#1a9c58":"#d92d35");painted.push(n)}
        q("live-msg").textContent=kind==="ok"?(Math.abs(diff)<=ONTIME?"✓ on time":diff<0?"✓ a little early":"✓ a little late"):kind==="wrong"?"✗ wrong note: "+name(n.midi):"✗ missed "+name(n.midi)+" in measure "+(n.m+1)},
      onEnd:r=>{if(mine!==run)return;review(r,s);try{timingPlace.log(src(),tl.base*s.speed/100,timed,pieceGrid());if(!next)timingMarks()}catch(e){console.warn("timing log",e)}
        if(next){run=next;next=null;return}
        run=null;
        if(!r.partial&&again()){const pause=q("mode").value==="pause"?Math.min(30,Math.max(1,+q("wait").value||3))*1000:100;q("beat").textContent="Looping…";loopTimer=setTimeout(()=>start(),pause)}
        else{idle();if(r.expected)showReview(true)}}});
    if(!chained){run=mine;if(window.playhead&&q("metro").checked)playhead(view,()=>next&&next.pos()>=0?next:run)}
    return mine;
  }
  function review(r,s){
    if(!r.expected||!(r.correct+r.wrong+r.extra)){$("prReview").innerHTML="<p>No playing was detected, so nothing was saved.</p>";q("res").hidden=false;return}
    const info=window.stats?stats.addSong(piece,s,r):null;
    const bad=Object.entries(r.bad).sort((a,b)=>b[1]-a[1]).slice(0,5);
    let tm="";try{if(window.timingStats){const hist=(window.stats&&stats.data?stats.data().songs:[]).filter(x=>x.piece===piece.id&&x.hand===s.hand&&x.from===s.from&&x.to===s.to&&!x.partial);tm=timingStats.html(r,hist)}}catch(e){console.warn("timing stats",e)}
    $("prReview").innerHTML=resultHTML(r)+(r.away?"<p><small>"+r.away+" s without playing was left out.</small></p>":"")+(bad.length?"<p>Trouble measures: "+bad.map(([m,c])=>`<button data-m="${+m+1}">${+m+1} (${c})</button>`).join("")+"</p>":"<p>No note mistakes.</p>")+(info?info.html:"")+tm;
    $("prReview").querySelectorAll("button[data-m]").forEach(b=>b.onclick=()=>{if(run)return;anchor=null;showReview(false);select(b.dataset.m-1,b.dataset.m-1)});
    q("res").hidden=false;
    if(info&&info.praise)stats.cheer(info.praise);
  }
  function stop(){
    auto=false;if(learn.active()){learn.stop();learn.bgStop();ownFlush();q("go").textContent="▶ Start";return}
    clearTimeout(loopTimer);const waiting=loopTimer;loopTimer=null;
    if(next){const n=next;next=null;n.cancel()}
    if(run){const r=run,loop=q("loop").checked;q("loop").checked=false;r.stop();q("loop").checked=loop}else if(waiting)idle()}
  $("toSetup").onclick=()=>{back();$("prMore").hidden=true;if(window.music)music.showList()};$("prClose").onclick=()=>showReview(false);
  return{
    /* for tests: the chosen section as played, and the note-level loop ends */
    section:()=>sectionTl(),cut:()=>[cutA,cutB],
    open(p,s,drawSheet){stop();if(avgOn)avgOff();tmLast=null;gridOf=null;avgOn=false;avgBpm=null;avgHand=null;cutA=cutB=null;learn.clear();learning=false;piece=p;score=s;make=drawSheet;view=null;token++;$("sheetBox").innerHTML="";build();showReview(false);$("prMore").hidden=true;enter()},
    preset(o){const n=score.measures.length;q("hand").value=o.hand;q("from").value=Math.max(1,Math.min(n,o.from));q("to").value=Math.max(1,Math.min(n,o.to));q("speed").value=o.speed;q("loop").checked=!!o.loop;sync();save();shade();syncLoop();q("live-msg").textContent="Set up from your practice suggestion. Press Start."},
    refit,
    running:()=>!!(run||loopTimer||learn.active()),
    close(){stop();learn.clear();leaveFull();token++;marks.clear()},stop,
    refresh(){},
    play(n,v){if(learn.listening())return;if(!busy()&&onStage())autoRead();learn.bgNote(n);if(learn.active()){learn.note(n);return}if(!run)return;if(next&&!run.wants(n)&&(next.wants(n)||noteTime()>=next.start))next.note(n,v);else run.note(n,v)},
    off(n){if(run)run.off(n);if(next)next.off(n)},
    pedal(d){if(run)run.pedal(d);if(next)next.pedal(d);if(learn.active())learn.pedal(d);learn.bgPedal(d)},
    color:n=>marks.get(n),plain:()=>!!q("live")&&!q("live").checked
  };
})();
window.practice=practice;
