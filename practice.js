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
function tempoRun({tl,bpm,metronome,otherHand,adjust,onBeat,onMeasure,onJudge,onEnd}){
  const msq=60000/bpm,first=tl.bars[0],beatQ=4/first.type,countBeats=first.beats,lead=300+countBeats*beatQ*msq;
  const t0=performance.now()+lead,expected=tl.notes.map(n=>({...n,ms:n.at*msq,end:(n.at+n.dur)*msq})),played=[],taken=new Set();
  const clicks=[];for(let b=-countBeats;b<0;b++)clicks.push({q:b*beatQ,accent:b===-countBeats,count:true,n:b+countBeats+1});
  for(const bar of tl.bars){const q=4/bar.type,full=bar.beats*q,offset=bar.length<full-.01?full-bar.length:0;
    for(let b=0;b<bar.beats;b++){const at=b*q-offset;if(at>=-.001&&at<bar.length-.001)clicks.push({q:bar.at+at,accent:b===0,n:b+1,m:bar.i})}}
  let ac=null,ci=0,measure=-1,over=false,out=otherHand?midiOut():null,oi=0;
  const other=[];if(out)for(const n of tl.other){other.push([n.at*msq,144,n.midi,64]);other.push([(n.at+n.dur)*msq-15,128,n.midi,0])}other.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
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
    if(el>tl.length*msq+HIT+Math.max(0,adjust))finish(false);
  },10);
  function silence(){if(out)try{for(const n of new Set(other.map(o=>o[2])))out.send([128,n,0])}catch(e){}}
  function finish(stopped){if(over)return;over=true;clearInterval(timer);silence();if(ac)setTimeout(()=>ac.close(),200);
    const el=performance.now()-t0-adjust,upto=stopped?el-HIT:Infinity,exp=expected.filter((e,i)=>e.ms<=upto||taken.has(i));
    const r=grade(exp,played);r.partial=stopped;r.seconds=Math.max(0,Math.round(Math.min(el,tl.length*msq)/1000));onEnd(r)}
  return{stop(){finish(true)},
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
  let piece,score,view=null,run=null,marks=new Map(),painted=[],loopTimer=null,token=0;
  const q=i=>$("pr-"+i);
  function build(){
    const n=score.measures.length;
    $("prSetup").innerHTML=`<div class="opts"><label>Hands <select id="pr-hand"><option value="both">Both</option><option value="right">Right</option><option value="left">Left</option></select></label><br>
    <fieldset><legend>Section to play and loop</legend><label>Measure <input id="pr-from" type="number" min="1" max="${n}" value="1"> to <input id="pr-to" type="number" min="1" max="${n}" value="${n}"></label><br><label><input type="checkbox" id="pr-loop"> Loop this section</label> <button type="button" id="pr-all">Whole piece</button><small>Or click a first and last measure on the sheet music.</small></fieldset>
    <label>Speed <input id="pr-speed" type="range" min="25" max="120" step="5" value="60"> <b id="pr-bpm"></b></label><br>
    <label><input type="checkbox" id="pr-metro" checked> Metronome</label><label title="Play sections twice where the score has repeat signs"><input type="checkbox" id="pr-rep"> Follow repeat signs</label><br>
    <label><input type="checkbox" id="pr-other"> P-225 plays the other hand</label><label><input type="checkbox" id="pr-live" checked> Live feedback</label><br>
    <label>Timing adjust (ms) <input id="pr-adj" type="number" step="10" value="0"></label></div><button id="pr-go" class="big">▶ Start</button>`;
    $("prRun").innerHTML=`<div id="pr-beat"></div><div id="pr-live-msg"></div>`;
    let pref={};try{pref=JSON.parse(localStorage.getItem("prPrefs"))||{}}catch(e){}
    for(const[id,k]of[["speed","value"],["metro","checked"],["live","checked"],["adj","value"]])if(pref[id]!==undefined)q(id)[k]=pref[id];
    const bpm=()=>q("bpm").textContent=q("speed").value+"% ("+Math.round(score.tempo*q("speed").value/100)+" BPM)";q("speed").oninput=bpm;bpm();
    q("go").onclick=()=>run||loopTimer?stop():start();
    anchor=null;q("from").oninput=q("to").oninput=shade;q("all").onclick=()=>{if(run||loopTimer)return;q("from").value=1;q("to").value=n;q("loop").checked=false;anchor=null;shade()};
    $("prSetup").onchange=()=>{try{localStorage.setItem("prPrefs",JSON.stringify({speed:q("speed").value,metro:q("metro").checked,live:q("live").checked,adj:q("adj").value}))}catch(e){}};
  }
  let anchor=null;
  function shade(){if(!view)return;const n=score.measures.length,a=+q("from").value||1,b=+q("to").value||n;if(a===1&&b===n)shadeMeasures(view,1,0);else shadeMeasures(view,Math.min(a,b)-1,Math.max(a,b)-1)}
  /* first click starts a selection, second click ends it; both turn looping on */
  function pickMeasure(e){if(run||loopTimer||!view)return;const m=measureAt(view,e);if(m===null)return;
    if(anchor===null){anchor=m;q("from").value=q("to").value=m+1;q("live-msg").textContent="Looping measure "+(m+1)+". Click another measure to extend."}
    else{q("from").value=Math.min(anchor,m)+1;q("to").value=Math.max(anchor,m)+1;anchor=null;q("live-msg").textContent="Looping measures "+q("from").value+" to "+q("to").value+"."}
    q("loop").checked=true;shade()}
  $("sheetBox").addEventListener("click",pickMeasure);
  const lock=v=>$("prSetup").querySelectorAll("select,input").forEach(e=>{if(!["pr-metro","pr-loop","pr-live"].includes(e.id))e.disabled=v});
  function settings(){const n=score.measures.length,clamp=v=>Math.min(n,Math.max(1,Math.round(+v)||1));let a=clamp(q("from").value),b=clamp(q("to").value);if(a>b)[a,b]=[b,a];q("from").value=a;q("to").value=b;
    return{mode:"tempo",hand:q("hand").value,from:a,to:b,speed:+q("speed").value,repeats:q("rep").checked,metronome:q("metro").checked,whole:a===1&&b===n}}
  function clearMarks(){for(const n of painted)colorNote(view,n,null);painted=[];marks.clear();paint([...held.keys()])}
  async function start(){
    const s=settings(),tl=buildTimeline(score,{from:s.from-1,to:s.to-1,repeats:s.repeats,hand:s.hand});
    if(!tl.notes.length){q("live-msg").textContent="There are no notes for that hand in those measures.";return}
    const other=q("other").checked&&s.hand!=="both";
    if(!midi){q("live-msg").textContent="Connect your piano first (home screen → Connect piano). You can still click the keys to try it.";}else q("live-msg").textContent=other&&!midiOut()?"No piano output found, so the other hand won't play.":"";
    clearTimeout(loopTimer);loopTimer=null;clearMarks();anchor=null;shade();markMeasure(view,tl.bars[0].i);$("songMain").scrollIntoView({block:"start",behavior:"smooth"});$("prReview").innerHTML="";q("go").textContent="■ Stop";lock(true);
    run=tempoRun({tl,bpm:score.tempo*s.speed/100,metronome:()=>q("metro").checked,otherHand:other,adjust:+q("adj").value||0,
      onBeat:c=>q("beat").textContent=c.count?"Count-in: "+countWord(c.n-1,tl.bars[0].beats):"Measure "+(c.m+1)+", beat "+c.n,
      onMeasure:m=>markMeasure(view,m),
      onJudge:(kind,n,diff)=>{if(!q("live").checked)return;
        if(kind!=="missed"){marks.set(n.midi,kind==="ok"?"#2fbf71":"#e5484d");paint([...held.keys()])}
        if(n.rel!==undefined){colorNote(view,n,kind==="ok"?"#1a9c58":"#d92d35");painted.push(n)}
        q("live-msg").textContent=kind==="ok"?(Math.abs(diff)<=ONTIME?"✓ on time":diff<0?"✓ a little early":"✓ a little late"):kind==="wrong"?"✗ wrong note: "+name(n.midi):"✗ missed "+name(n.midi)+" in measure "+(n.m+1)},
      onEnd:r=>{run=null;const loop=q("loop").checked&&!r.partial;review(r,s);
        if(loop){q("beat").textContent="Looping…";loopTimer=setTimeout(start,2500)}else{q("go").textContent="▶ Start";q("beat").textContent="";lock(false);marks.clear();paint([...held.keys()])}}});
  }
  function review(r,s){
    if(!r.expected){$("prReview").innerHTML="";return}
    const info=window.stats?stats.addSong(piece,s,r):null;
    const bad=Object.entries(r.bad).sort((a,b)=>b[1]-a[1]).slice(0,5);
    $("prReview").innerHTML=resultHTML(r)+(bad.length?"<p>Trouble measures: "+bad.map(([m,c])=>`<button data-m="${+m+1}">${+m+1} (${c})</button>`).join("")+"</p>":"<p>No note mistakes.</p>")+(info?info.html:"");
    $("prReview").querySelectorAll("button[data-m]").forEach(b=>b.onclick=()=>{if(run)return;q("from").value=q("to").value=b.dataset.m;q("loop").checked=true;anchor=null;shade();$("prSetup").scrollIntoView()});
    if(info&&info.praise)stats.cheer(info.praise);
  }
  function stop(){clearTimeout(loopTimer);const waiting=loopTimer;loopTimer=null;if(run){run.stop()}else if(waiting){q("go").textContent="▶ Start";q("beat").textContent="";lock(false)}}
  return{
    open(p,s,v){stop();piece=p;score=s;view=null;const t=++token;build();v.then(x=>{if(t===token){view=x;shade()}})},
    rerender(v){const t=++token;v.then(x=>{if(t===token){view=x;painted=[];shade()}})},
    running:()=>!!(run||loopTimer),
    close(){stop();token++;marks.clear()},stop,
    refresh(){},
    play(n){run&&run.note(n)},
    color:n=>marks.get(n)
  };
})();
window.practice=practice;
