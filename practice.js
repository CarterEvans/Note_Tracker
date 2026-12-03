/* Tempo mode: count-in, moving cursor, note and timing checks, review */
const HIT=300,ONTIME=100; /* ms: widest window that counts as played, and what counts as on time */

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
  return{expected:n,correct:hits.length,wrong:wrong.length,missed:missed.length,extra:loose.length,
    accuracy:n?Math.round(100*hits.length/(n+loose.length)):0,
    offBy:Math.round(avg(d.map(Math.abs))),bias:Math.round(avg(d)),
    onTime:n?Math.round(100*d.filter(x=>Math.abs(x)<=ONTIME).length/n):0,bad,measures:[...new Set(exp.map(e=>e.m))]};
}

function midiOut(){if(!midi)return null;const o=[...midi.outputs.values()].filter(o=>o.state==="connected"&&!/through/i.test(o.name));return o.find(o=>/p-?225|digital piano|yamaha/i.test(o.name))||o[0]||null}

/* One timed run through a timeline. Used by music practice and sight reading. */
function tempoRun({tl,bpm,metronome,playback=[],volume=64,adjust,countIn=true,startAt,onNearEnd,onBeat,onMeasure,onJudge,onEnd}){
  const msq=60000/bpm,first=tl.bars[0],beatQ=4/first.type,countBeats=countIn?first.beats:0,lead=300+countBeats*beatQ*msq;
  const t0=startAt??performance.now()+lead,expected=tl.notes.map(n=>({...n,ms:n.at*msq,end:(n.at+n.dur)*msq})),played=[],taken=new Set();
  const clicks=[];for(let b=-countBeats;b<0;b++)clicks.push({q:b*beatQ,accent:b===-countBeats,count:true,n:b+countBeats+1});
  for(const bar of tl.bars){const q=4/bar.type,full=bar.beats*q,offset=bar.length<full-.01?full-bar.length:0;
    for(let b=0;b<bar.beats;b++){const at=b*q-offset;if(at>=-.001&&at<bar.length-.001)clicks.push({q:bar.at+at,accent:b===0,n:b+1,m:bar.i})}}
  let ac=null,ci=0,measure=-1,over=false,near=false,out=playback.length?midiOut():null,oi=0;
  const other=[];if(out)for(const n of playback){other.push([n.at*msq,144,n.midi,volume]);other.push([(n.at+n.dur)*msq-15,128,n.midi,0])}other.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}
  function beep(c){if(!ac)return;const t=ac.currentTime+Math.max(0,(t0+c.q*msq-performance.now())/1000),o=ac.createOscillator(),g=ac.createGain();o.frequency.value=c.accent?1500:1000;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.06)}
  let bi=0,mi=0;const shown=new Set();
  const timer=setInterval(()=>{
    const el=performance.now()-t0;
    while(ci<clicks.length&&clicks[ci].q*msq<=el+120){const c=clicks[ci++];if(c.count||metronome())beep(c)}
    while(bi<clicks.length&&clicks[bi].q*msq<=el){const c=clicks[bi++];if(c.count)sayCount(countWord(c.n-1,countBeats));onBeat&&onBeat(c)}
    let m=null;for(const b of tl.bars)if(el>=b.at*msq)m=b.i;if(m!==null&&m!==measure){measure=m;onMeasure&&onMeasure(m)}
    try{while(oi<other.length&&other[oi][0]<=el){const[,s,n,v]=other[oi++];out.send([s,n,v])}}catch(e){oi=other.length}
    expected.forEach((e,i)=>{if(!taken.has(i)&&!shown.has(i)&&el-adjust>e.ms+HIT){shown.add(i);onJudge&&onJudge("missed",e)}});
    if(onNearEnd&&!near&&el>=tl.length*msq-600){near=true;onNearEnd(t0+tl.length*msq)}
    if(el>tl.length*msq+HIT+Math.max(0,adjust))finish(false);
  },10);
  function silence(){if(out)try{for(const n of new Set(other.map(o=>o[2])))out.send([128,n,0])}catch(e){}}
  function finish(stopped){if(over)return;over=true;clearInterval(timer);if(stopped||!near)silence();if(ac)setTimeout(()=>ac.close(),200);
    const el=performance.now()-t0-adjust,upto=stopped?el-HIT:Infinity,exp=expected.filter((e,i)=>e.ms<=upto||taken.has(i));
    const r=grade(exp,played);r.partial=stopped;r.seconds=Math.max(0,Math.round(Math.min(el,tl.length*msq)/1000));onEnd(r)}
  return{stop(){finish(true)},
    cancel(){if(over)return;over=true;clearInterval(timer);silence();if(ac)ac.close()},
    start:t0,
    wants(m){const ms=performance.now()-t0-adjust;return expected.some((e,i)=>!taken.has(i)&&e.midi===m&&Math.abs(ms-e.ms)<=HIT)||tl.other.some(o=>o.midi===m&&Math.abs(ms-o.at*msq)<=HIT)},
    note(midiNote){if(over)return;const ms=performance.now()-t0-adjust;if(ms<-HIT)return;
      let best=-1;expected.forEach((e,i)=>{if(!taken.has(i)&&e.midi===midiNote&&Math.abs(ms-e.ms)<=HIT&&(best<0||Math.abs(ms-e.ms)<Math.abs(ms-expected[best].ms)))best=i});
      /* notes belonging to the hand you aren't practising are ignored */
      if(best<0&&tl.other.some(o=>o.midi===midiNote&&Math.abs(ms-o.at*msq)<=HIT))return;
      let bar=tl.bars[0];for(const b of tl.bars)if(ms>=b.at*msq)bar=b;played.push({ms,midi:midiNote,m:bar.i});
      if(best>=0){taken.add(best);onJudge&&onJudge("ok",expected[best],ms-expected[best].ms)}else onJudge&&onJudge("wrong",{midi:midiNote,m:bar.i})}};
}

const resultHTML=(r,title="Results")=>{
  const lean=Math.abs(r.bias)<25?"centred on the beat":r.bias<0?"usually early":"usually late";
  return`<h3>${title}${r.partial?" (stopped early)":""}</h3><table><tr><td>Note accuracy</td><td><b>${r.accuracy}%</b></td></tr><tr><td>Correct / wrong / missed / extra</td><td>${r.correct} / ${r.wrong} / ${r.missed} / ${r.extra}</td></tr><tr><td>On time (within ${ONTIME} ms)</td><td><b>${r.onTime}%</b> of written notes</td></tr><tr><td>Average distance from beat</td><td>${r.correct?r.offBy+" ms, "+lean:"–"}</td></tr></table>`};

const practice=(()=>{
  let piece,score,view=null,run=null,next=null,marks=new Map(),painted=[],loopTimer=null,token=0,pass=0,drag=null,anchor=null,dragged=false;
  const q=i=>$("pr-"+i);
  const SAVED=[["speed","value"],["metro","checked"],["live","checked"],["adj","value"],["play","value"],["vol","value"],["mode","value"],["wait","value"],["times","value"],["size","value"]];
  function build(){
    const n=score.measures.length;
    $("prSetup").innerHTML=`<nav id="pr-tabs"><button data-t="practice" class="sel">Practice</button><button data-t="loop">Loop</button><button data-t="audio">Audio</button><button data-t="results">Results</button></nav>
    <div class="opts" data-p="practice"><label>I'm practising <select id="pr-hand"><option value="both">both hands</option><option value="right">right hand</option><option value="left">left hand</option></select></label><br>
    <label>Speed <input id="pr-speed" type="range" min="25" max="120" step="5" value="60"> <b id="pr-bpm"></b></label><br>
    <label><input type="checkbox" id="pr-metro" checked> Metronome</label><label><input type="checkbox" id="pr-live" checked> Live feedback</label><br>
    <label title="Play sections twice where the score has repeat signs"><input type="checkbox" id="pr-rep"> Follow repeat signs</label><br>
    <label>Sheet size <select id="pr-size"><option value="fit">fit to window</option><option value="0.7">small</option><option value="0.9">medium</option><option value="1.2">large</option><option value="1.5">extra large</option></select></label><br>
    <label>Timing adjust (ms) <input id="pr-adj" type="number" step="10" value="0"></label></div>
    <div class="opts" data-p="loop" hidden><label><input type="checkbox" id="pr-loop"> <b>Loop this section</b></label><br>
    <label>Measure <input id="pr-from" type="number" min="1" max="${n}" value="1"> to <input id="pr-to" type="number" min="1" max="${n}" value="${n}"></label><br><button type="button" id="pr-all">Whole piece</button><small>Drag across the sheet music to highlight the loop. You can also click the first and last measure.</small><br>
    <label>At the end <select id="pr-mode"><option value="instant">go straight back, no break</option><option value="count">count in again</option><option value="pause">pause, then count in</option></select></label><br>
    <label>Pause length (s) <input id="pr-wait" type="number" min="1" max="30" value="3"></label><br>
    <label>Times through <select id="pr-times"><option value="0">until I stop</option><option>2</option><option>3</option><option>5</option><option>10</option></select></label></div>
    <div class="opts" data-p="audio" hidden><label>Piano plays <select id="pr-play"><option value="none">nothing</option><option value="both">the whole piece</option><option value="left">left hand only</option><option value="right">right hand only</option></select></label><br>
    <label>Volume <input id="pr-vol" type="range" min="20" max="110" step="5" value="64"></label><small>Sound comes from the P-225, so it needs to be connected. Choose “the whole piece” to play along with everything. To learn one hand against the other, practise one and have the piano play the other.</small></div>`;
    $("prReview").dataset.p="results";$("prReview").hidden=true;
    $("prRun").innerHTML=`<button id="pr-go" class="big">▶ Start</button><div><div id="pr-beat"></div><div id="pr-live-msg"></div></div>`;
    let pref={};try{pref=JSON.parse(localStorage.getItem("prPrefs"))||{}}catch(e){}
    for(const[id,k]of SAVED)if(pref[id]!==undefined)q(id)[k]=pref[id];
    q("tabs").querySelectorAll("button").forEach(b=>b.onclick=()=>tab(b.dataset.t));
    const bpm=()=>q("bpm").textContent=q("speed").value+"% ("+Math.round(score.tempo*q("speed").value/100)+" BPM)";q("speed").oninput=bpm;bpm();
    q("go").onclick=()=>run||loopTimer?stop():begin();
    anchor=null;q("from").oninput=q("to").oninput=shade;q("all").onclick=()=>{if(run||loopTimer)return;q("from").value=1;q("to").value=n;q("loop").checked=false;anchor=null;shade()};
    q("size").onchange=refit;
    $("prSetup").onchange=()=>{try{localStorage.setItem("prPrefs",JSON.stringify(Object.fromEntries(SAVED.map(([id,k])=>[id,q(id)[k]]))))}catch(e){}};
  }
  function tab(t){$("songSide").querySelectorAll("[data-p]").forEach(e=>e.hidden=e.dataset.p!==t);q("tabs").querySelectorAll("button").forEach(b=>b.classList.toggle("sel",b.dataset.t===t))}
  function refit(){if(!view||!q("size"))return;painted=[];sizeSheet(view,q("size").value);shade()}
  function shade(){if(!view)return;const n=score.measures.length,a=+q("from").value||1,b=+q("to").value||n;if(a===1&&b===n)shadeMeasures(view,1,0);else shadeMeasures(view,Math.min(a,b)-1,Math.max(a,b)-1)}
  function select(a,b){q("from").value=Math.min(a,b)+1;q("to").value=Math.max(a,b)+1;q("loop").checked=true;shade();q("live-msg").textContent=a===b?"Looping measure "+(a+1)+".":"Looping measures "+q("from").value+" to "+q("to").value+"."}
  /* drag across measures to highlight a loop; or click the first and then the last */
  const box=$("sheetBox");
  box.addEventListener("pointerdown",e=>{if(run||loopTimer||!view||e.button>0)return;const m=measureAt(view,e);dragged=false;drag=m===null?null:{from:m,to:m};if(drag)e.preventDefault()});
  box.addEventListener("pointermove",e=>{if(!drag)return;const m=measureAt(view,e);if(m!==null&&m!==drag.to){drag.to=m;dragged=true;anchor=null;select(drag.from,m);tab("loop")}});
  addEventListener("pointerup",()=>{if(!drag)return;const d=drag;drag=null;if(dragged)return;
    if(anchor===null){anchor=d.from;select(d.from,d.from);q("live-msg").textContent+=" Click or drag to another measure to extend."}else{select(anchor,d.from);anchor=null}tab("loop")});
  const lock=v=>$("prSetup").querySelectorAll("select,input").forEach(e=>{if(!["pr-metro","pr-loop","pr-live","pr-mode","pr-wait","pr-times","pr-size"].includes(e.id))e.disabled=v});
  function settings(){const n=score.measures.length,clamp=v=>Math.min(n,Math.max(1,Math.round(+v)||1));let a=clamp(q("from").value),b=clamp(q("to").value);if(a>b)[a,b]=[b,a];q("from").value=a;q("to").value=b;
    return{mode:"tempo",hand:q("hand").value,from:a,to:b,speed:+q("speed").value,repeats:q("rep").checked,metronome:q("metro").checked,whole:a===1&&b===n}}
  function clearMarks(){for(const n of painted)colorNote(view,n,null);painted=[];marks.clear();paint([...held.keys()])}
  function begin(){pass=0;$("prReview").innerHTML="";start()}
  function idle(){q("go").textContent="▶ Start";q("beat").textContent="";lock(false);marks.clear();paint([...held.keys()])}
  /* one pass through the section. With startAt, it follows the previous pass without a break. */
  function start(startAt){
    const s=settings(),part={from:s.from-1,to:s.to-1,repeats:s.repeats},tl=buildTimeline(score,{...part,hand:s.hand});
    if(!tl.notes.length){q("live-msg").textContent="There are no notes for that hand in those measures.";return}
    const who=q("play").value,playback=who==="none"?[]:buildTimeline(score,{...part,hand:who}).notes,chained=startAt!==undefined,number=++pass;
    clearTimeout(loopTimer);loopTimer=null;
    if(!chained){
      if(!midi)q("live-msg").textContent="Connect your piano first (home screen → Connect piano). You can still click the keys to try it.";else q("live-msg").textContent=playback.length&&!midiOut()?"No piano output found, so there is no playback.":"";
      clearMarks();anchor=null;shade();markMeasure(view,tl.bars[0].i);q("go").textContent="■ Stop";lock(true)}
    let fresh=chained,mine;
    const again=()=>q("loop").checked&&(+q("times").value===0||number<+q("times").value);
    mine=tempoRun({tl,bpm:score.tempo*s.speed/100,metronome:()=>q("metro").checked,playback,volume:+q("vol").value,adjust:+q("adj").value||0,countIn:!chained,startAt,
      onNearEnd:end=>{if(run===mine&&!next&&q("mode").value==="instant"&&again())next=start(end)},
      onBeat:c=>q("beat").textContent=c.count?"Count-in: "+countWord(c.n-1,tl.bars[0].beats):"Measure "+(c.m+1)+", beat "+c.n+(q("loop").checked?" · time "+number:""),
      onMeasure:m=>{if(fresh){fresh=false;clearMarks()}markMeasure(view,m)},
      onJudge:(kind,n,diff)=>{if(!q("live").checked)return;
        if(kind!=="missed"){marks.set(n.midi,kind==="ok"?"#2fbf71":"#e5484d");paint([...held.keys()])}
        if(n.rel!==undefined){colorNote(view,n,kind==="ok"?"#1a9c58":"#d92d35");painted.push(n)}
        q("live-msg").textContent=kind==="ok"?(Math.abs(diff)<=ONTIME?"✓ on time":diff<0?"✓ a little early":"✓ a little late"):kind==="wrong"?"✗ wrong note: "+name(n.midi):"✗ missed "+name(n.midi)+" in measure "+(n.m+1)},
      onEnd:r=>{if(mine!==run)return;review(r,s);
        if(next){run=next;next=null;return}
        run=null;
        if(!r.partial&&again()){const pause=q("mode").value==="pause"?Math.min(30,Math.max(1,+q("wait").value||3))*1000:100;q("beat").textContent="Looping…";loopTimer=setTimeout(()=>start(),pause)}
        else{idle();if(r.expected){tab("results");$("song").classList.remove("noside")}}}});
    if(!chained)run=mine;
    return mine;
  }
  function review(r,s){
    if(!r.expected)return;
    const info=window.stats?stats.addSong(piece,s,r):null;
    const bad=Object.entries(r.bad).sort((a,b)=>b[1]-a[1]).slice(0,5);
    $("prReview").innerHTML=resultHTML(r)+(bad.length?"<p>Trouble measures: "+bad.map(([m,c])=>`<button data-m="${+m+1}">${+m+1} (${c})</button>`).join("")+"</p>":"<p>No note mistakes.</p>")+(info?info.html:"");
    $("prReview").querySelectorAll("button[data-m]").forEach(b=>b.onclick=()=>{if(run)return;anchor=null;select(b.dataset.m-1,b.dataset.m-1);tab("loop")});
    if(info&&info.praise)stats.cheer(info.praise);
  }
  function stop(){
    clearTimeout(loopTimer);const waiting=loopTimer;loopTimer=null;
    if(next){const n=next;next=null;n.cancel()}
    if(run){const r=run,loop=q("loop").checked;q("loop").checked=false;r.stop();q("loop").checked=loop}else if(waiting)idle()}
  return{
    open(p,s,v){stop();piece=p;score=s;view=null;const t=++token;build();v.then(x=>{if(t===token){view=x;refit()}})},
    refit,
    running:()=>!!(run||loopTimer),
    close(){stop();token++;marks.clear()},stop,
    refresh(){},
    play(n){if(!run)return;if(next&&!run.wants(n)&&(next.wants(n)||performance.now()>=next.start))next.note(n);else run.note(n)},
    color:n=>marks.get(n)
  };
})();
window.practice=practice;
