/* Learn mode: no metronome. Follows you through the chosen measures at your own pace,
   shows which measures are solid or rough, and advises what to practise next. */
const learn=(()=>{
  const KEY="pianoLearn",NEED=3,HOLD=30000;
  const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}};
  const keep=l=>{try{localStorage.setItem(KEY,JSON.stringify(l.slice(-600)))}catch(e){}};
  const sameSection=(a,b)=>a.piece===b.piece&&a.hand===b.hand&&a.from===b.from&&a.to===b.to;
  /* clean runs in a row, newest first */
  function streak(list,s){let n=0;for(const a of list.filter(x=>sameSection(x,s)).reverse()){if(!a.clean)break;n++}return n}
  function learned(list,piece){const out=new Map();for(const a of list)if(a.piece===piece&&streak(list,a)>=NEED)out.set(a.hand+"|"+a.from+"|"+a.to,{hand:a.hand,from:a.from,to:a.to});return[...out.values()].sort((a,b)=>a.from-b.from)}

  /* ---- following ---- */
  function steps(notes){const g=[];for(const n of [...notes].sort((a,b)=>a.at-b.at)){let s=g[g.length-1];if(!s||Math.abs(s.at-n.at)>.001)g.push(s={at:n.at,m:n.m,notes:[]});s.notes.push(n)}return g}
  function follower(notes,{wait=()=>true,now=()=>noteTime(),on=()=>{},done=()=>{}}={}){
    const st=steps(notes);let i,got,log,back,jump;
    function reset(){i=0;got=new Map();jump=null;back={};log=st.map(()=>({time:null,first:null,wrong:[],missed:false,hands:{}}))}
    reset();
    const has=(k,m)=>st[k]&&st[k].notes.some(n=>n.midi===m);
    function accept(m,t){const s=st[i],l=log[i];for(const n of s.notes)if(n.midi===m){got.set(n,t);const h=n.staff>1?"L":"R";if(l.hands[h]===undefined)l.hands[h]=t;on("ok",n)}
      if(l.first===null)l.first=t;if(s.notes.every(n=>got.has(n))){l.time=t;i++;got=new Map();on("step",st[i])}}
    const finish=complete=>{const r={steps:st,log,back,reached:i,complete};reset();done(r)};
    return{steps:st,reset,
      current:()=>st[i],
      note(m){const t=now(),s=st[i];if(!s)return;
        /* second note of an earlier spot: you went back to try again */
        if(jump&&(has(jump.to,m)&&!jump.whole||jump.whole&&has(jump.to+1,m))){const k=jump.whole?jump.to+1:jump.to,left=st[i].m;back[left]=(back[left]||0)+1;
          for(const e of jump.marks)e.splice(e.indexOf(jump.note),1);i=k;got=new Map();if(jump.whole)log[jump.to].time=jump.t;else got.set(st[k].notes.find(n=>n.midi===jump.note),jump.t);jump=null;accept(m,t);if(i>=st.length)finish(true);return}
        if(s.notes.some(n=>n.midi===m&&!got.has(n))){jump=null;accept(m,t);if(i>=st.length)finish(true);return}
        if(s.notes.some(n=>n.midi===m))return;
        const l=log[i];l.wrong.push(m);on("wrong",{midi:m,m:s.m,at:s.notes[0].rel});
        jump=null;for(let k=i;k>=0;k--)if((k===0||st[k-1].m!==st[k].m)&&k<i&&has(k,m)){jump={to:k,note:m,t,whole:st[k].notes.length===1,marks:[l.wrong]};break}
        if(!wait()){let k=-1;for(let j=i+1;j<=i+3;j++)if(has(j,m)){k=j;break}
          if(k>0){l.wrong.pop();for(let j=i;j<k;j++)log[j].missed=true;i=k;got=new Map();accept(m,t)}else{l.missed=true;i++;got=new Map();on("step",st[i])}
          if(i>=st.length)finish(true)}},
      stop(){if(i>0||log.some(l=>l.wrong.length||l.first!==null))finish(false);else{reset();done(null)}}
    };
  }

  /* ---- judging one run ---- */
  function judge(r){
    const {steps:st,log}=r,units=[],gaps=[];
    for(let k=1;k<st.length;k++){const a=log[k-1].time,b=log[k].first,d=st[k].at-st[k-1].at;if(a!==null&&b!==null&&d>0){const dt=b-a;if(dt<HOLD){units.push(dt/d);gaps.push({k,dt,d})}}}
    const pace=median(units),M=new Map(),of=m=>M.get(m)||M.set(m,{m,steps:0,wrong:0,played:[],hands:{R:0,L:0},hes:0,join:0,back:0,dev:[],apart:[]}).get(m);
    st.forEach((s,k)=>{const l=log[k];if(l.first===null&&!l.wrong.length&&!l.missed)return;const x=of(s.m);x.steps++;const bad=l.wrong.length+(l.missed&&!l.wrong.length?1:0);x.wrong+=bad;x.played.push(...l.wrong);
      if(bad)for(const h of new Set(s.notes.map(n=>n.staff>1?"L":"R")))x.hands[h]+=bad;
      if(l.hands.R!==undefined&&l.hands.L!==undefined)x.apart.push(Math.abs(l.hands.R-l.hands.L))});
    for(const g of gaps){const s=st[g.k],x=of(s.m),want=pace*g.d;
      if(g.dt>Math.max(2*want,want+700)){if(st[g.k-1].m!==s.m)x.join++;else x.hes++}else x.dev.push(Math.abs(g.dt/want-1))}
    for(const[m,c]of Object.entries(r.back))of(+m).back+=c;
    const measures=[...M.values()].sort((a,b)=>a.m-b.m).map(x=>{const uneven=x.dev.length>=3&&avg(x.dev)>.35,apart=x.apart.length>=2&&avg(x.apart)>150,bad=x.wrong+x.back>=2||x.hes>=2;
      return{m:x.m,wrong:x.wrong,played:x.played,hands:x.hands,hes:x.hes,join:x.join,back:x.back,uneven,apart,colour:bad?"red":x.wrong||x.back||x.hes||x.join||uneven||apart?"yellow":"green"}});
    const clean=r.complete&&measures.every(x=>!x.wrong&&!x.back&&!x.hes&&!x.join);
    const times=log.map(l=>l.first).filter(v=>v!==null);let seconds=0;for(let k=1;k<times.length;k++){const d=times[k]-times[k-1];if(d<HOLD)seconds+=d/1000}
    return{measures,clean,pace:Math.round(pace),partial:!r.complete,seconds:Math.round(seconds)};
  }

  /* ---- advice ---- */
  const NAMES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],noteName=m=>NAMES[m%12]+(Math.floor(m/12)-1);
  function advise(run,s,list){
    const out=[],add=(why,hand,from,to,hear)=>out.push({why,hand,from,to,hear}),run_=run.measures,n=streak(list,s);
    if(n>=NEED){add("Learned: "+n+" clean run-throughs in a row. You're ready to refine it with the metronome.",s.hand,s.from,s.to);
      const next=learned(list,s.piece).find(x=>x.hand===s.hand&&(x.to===s.from-1||x.from===s.to+1));
      if(next)add("Measures "+next.from+"–"+next.to+" are learned too. Practise them together.",s.hand,Math.min(next.from,s.from),Math.max(next.to,s.to));return out}
    const weight=x=>3*x.wrong+3*x.back+2*x.hes+2*x.join+(x.uneven?1:0)+(x.apart?1:0),worst=[...run_].filter(x=>weight(x)>0).sort((a,b)=>weight(b)-weight(a));
    for(const x of worst.slice(0,3)){const no=x.m+1;
      if(x.wrong||x.back){const common=x.played.sort((a,b)=>x.played.filter(v=>v===b).length-x.played.filter(v=>v===a).length)[0],{R,L}=x.hands,one=s.hand==="both"&&(R>=2*L+1||L>=2*R+1)?(R>L?"right":"left"):null;
        add("Measure "+no+": "+(x.wrong?x.wrong+" wrong note"+(x.wrong>1?"s":"")+(common!==undefined?" (you played "+noteName(common)+")":""):"you went back to retry")+". "+(one?"The "+one+" hand is causing it, so loop that hand alone.":"Loop just this measure until it feels easy, then add its neighbours."),one||s.hand,no,no)}
      else if(x.join)add("The join into measure "+no+" stalls. Loop from just before it to just after.",s.hand,Math.max(s.from,no-1),no);
      else if(x.hes)add("Measure "+no+": you pause inside it. Loop it slowly and look one note ahead.",s.hand,no,no);
      else if(x.apart)add("Measure "+no+": your hands aren't landing together. Play it slowly and press both at once.",s.hand,no,no);
      else add("Measure "+no+": the notes are right but the rhythm is uneven. Hear it, then play it again.",s.hand,no,no,true)}
    if(s.hand==="both"&&worst.filter(x=>x.colour==="red").length>=Math.max(2,run_.length/2)){add("Much of this section is rough with both hands. Learn the right hand alone first.","right",s.from,s.to);add("Then the left hand alone.","left",s.from,s.to)}
    else if(worst.length&&run_.length>4&&s.to-s.from>3)add("This is a long section. A shorter piece of it will settle faster.",s.hand,worst[0].m+1,Math.min(s.to,worst[0].m+2));
    if(!worst.length)add(run.partial?"Clean as far as you got. Play to the end for it to count.":"Clean run. "+(NEED-n)+" more in a row and it's learned.",s.hand,s.from,s.to);
    return out;
  }

  /* ---- the session on the practice screen ---- */
  const COL={green:"#2fbf71",yellow:"#e0b13c",red:"#e5484d"};
  let ctx=null,f=null,runs=0,painted=[],last=null;
  function paintMeasures(view,measures){
    if(!view||!view.box)return;view.box.querySelectorAll(".lm").forEach(e=>e.remove());view.box.querySelectorAll(".pm").forEach(e=>e.style.boxShadow="");
    for(const x of measures){view.box.querySelectorAll(".pm[data-m='"+x.m+"']").forEach(e=>e.style.boxShadow="inset 0 0 0 4px "+COL[x.colour]);
      if(view.osmd){const r=measureBox(view,x.m);if(r){const d=document.createElement("div");d.className="lm";for(const k in r)d.style[k]=r[k]+"px";d.style.cssText+=";position:absolute;pointer-events:none;opacity:.25;background:"+COL[x.colour];view.holder.appendChild(d)}}}
  }
  function clearNotes(){for(const n of painted)colorNote(ctx.view,n,null);painted=[];clearGhosts(ctx.view)}
  const point=s=>{if(!s){return}markMeasure(ctx.view,s.m);for(const n of s.notes){colorNote(ctx.view,n,"#2f7de1");painted.push(n)}ctx.beat("Measure "+(s.m+1)+": play "+s.notes.map(n=>noteName(n.midi)).join(" + "))};
  function hear(hand,from,to,pace){if(!ctx)return;stopListen();const tl=buildTimeline(ctx.score,{from:from-1,to:to-1,hand});
    listen(tl,{msq:pace||60000/(tl.base*.6),view:ctx.view,noPedal:true,detach:true})}

  /* ---- listening: plays a section so you can hear it and play along if you like. Nothing is graded. ---- */
  let listening=null,litKeys=new Set();
  function stopListen(){if(listening){const l=listening;listening=null;l.stop()}}
  /* computer sound for when the piano isn't connected (or you'd rather hear it in a headset): piano.js */
  const synth=ac=>pianoSound.voice(ac);
  /* tl from buildTimeline. sound: "piano", "computer" or "auto" (piano when connected). loop: () => true to go round again. */
  function listen(tl,{msq,view,sound="auto",volume=70,loop=()=>false,onPass,onEnd,noPedal=false,detach=false,shape=false,swing=false}={}){
    const AHEAD=120,L=tl.length,out=sound==="computer"?null:midiOut();
    if(sound==="piano"&&!out){onEnd&&onEnd("no-piano");return null}
    let ac=null,syn=null;if(!out){try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume();syn=synth(ac)}catch(e){onEnd&&onEnd("no-sound");return null}}
    /* positions are kept in beats, so the speed can change mid-way and carry on from the same spot */
    /* noPedal: lift the sustain (and sostenuto) pedal on the piano so every note stops when it should */
    const lift=()=>{if(out&&noPedal)try{out.send([176,64,0]);out.send([176,66,0])}catch(e){}};lift();
    let t0=performance.now()+150;let notes=tl.notes.filter(n=>!n.tieStop);
    /* swing (jazz, blues): the second eighth of each beat comes late, two thirds of the way through the beat.
       Only when the music moves in plain eighths; sixteenths and triplets are left straight. */
    const frac=x=>x-Math.floor(x+1e-6),plain=x=>{const f=frac(x);return f<1e-3||Math.abs(f-.5)<1e-3};
    if(swing&&notes.every(n=>plain(n.at)&&plain(n.at+n.dur))){const sw=x=>{const b=Math.floor(x+1e-6);return Math.abs(x-b-.5)<1e-3?b+2/3:x};
      notes=notes.map(n=>{const at=sw(n.at);return{...n,at,dur:sw(n.at+n.dur)-at}})}
    /* detach: every note is struck on its own. The same key in both hands at once plays once, a note ends before the
       next strike of the same key, and a short gap is left so repeated notes are heard as separate notes */
    if(detach){const seen=new Set();notes=notes.filter(n=>{const k=n.midi+"@"+n.at.toFixed(3);if(seen.has(k))return false;seen.add(k);return true})
      .map((n,i,a)=>{let end=n.at+n.dur;for(let j=i+1;j<a.length;j++)if(a[j].midi===n.midi&&a[j].at>n.at+.001){end=Math.min(end,a[j].at);break}return{...n,dur:end-n.at}})}
    /* scheduling runs a little ahead of what is shown, so each keeps its own pass number */
    /* on the computer, wait (up to 4 s) for the piano recordings these notes need, so it doesn't start on the stand-in tone */
    if(syn&&!pianoSound.ready(notes.map(n=>n.midi))){t0=Infinity;Promise.race([pianoSound.prepare(notes.map(n=>n.midi)),new Promise(r=>setTimeout(r,4000))]).then(()=>{if(t0===Infinity)t0=performance.now()+150})}
    let sp=0,si=0,vp=0,vi=0,measure=-1,over=false,stopAfter=Infinity;const lit=[],sent=new Set();
    /* each note is lit on the sheet and the on-screen keyboard for exactly as long as it sounds */
    const soundMs=n=>{const d=n.dur*msq;return detach?Math.max(30,d-Math.min(90,Math.max(35,d*.15))):Math.max(30,d-15)};
    const keys=()=>{litKeys=new Set(lit.map(x=>x.n.midi));try{paint([...held.keys()])}catch(e){}};
    const unlight=()=>{for(const x of lit.splice(0))if(view)colorNote(view,x.n,null);keys()};
    const timer=setInterval(()=>{const now=performance.now(),b=(now-t0)/msq;
      /* hand the next notes over a little ahead, stamped with when they should sound */
      while(true){
        if(si>=notes.length){if(stopAfter<Infinity)break;if(!loop()){stopAfter=sp;break}sp++;si=0;continue}
        const n=notes[si],at=t0+(sp*L+n.at)*msq;if(at>now+AHEAD)break;
        /* shape: the melody (right hand) a little louder than the accompaniment, and the first beat of each bar leaned on */
        const vel=shape?Math.max(1,Math.min(127,volume+(n.staff===1?6:-10)+(n.rel<.001?8:Math.abs(n.rel-Math.round(n.rel))<.001?2:-3))):volume;
        const dur=detach?Math.max(30,n.dur*msq-Math.min(90,Math.max(35,n.dur*msq*.15))):Math.max(30,n.dur*msq-15);
        if(out){try{out.send([144,n.midi,vel],at);out.send([128,n.midi,0],at+dur);sent.add(n.midi)}catch(e){}}
        else syn.on(n.midi,audioAt(ac,at),dur/1000,vel);si++}
      /* the sheet follows what you hear */
      let changed=false;
      for(let j=lit.length-1;j>=0;j--)if(lit[j].end<=b){if(view)colorNote(view,lit[j].n,null);lit.splice(j,1);changed=true}
      while(true){if(vi>=notes.length){if(vp>=stopAfter||b<(vp+1)*L)break;vp++;vi=0;onPass&&onPass(vp);continue}
        const n=notes[vi];if(vp*L+n.at>b)break;vi++;
        const end=vp*L+n.at+soundMs(n)/msq;if(end<=b)continue;
        if(view){if(n.m!==measure){measure=n.m;markMeasure(view,n.m)}colorNote(view,n,"#2f7de1")}
        lit.push({n,end});changed=true}
      if(changed)keys();
      if(b>(stopAfter+1)*L+300/msq)finish()},25);
    function finish(){if(over)return;over=true;clearInterval(timer);unlight();
      if(out)try{const later=performance.now()+AHEAD+20;for(const m of sent){out.send([128,m,0]);out.send([128,m,0],later)}}catch(e){}lift();
      if(syn)syn.stop();if(ac)setTimeout(()=>ac.close(),400);if(listening&&listening.stop===finish)listening=null;onEnd&&onEnd()}
    const h={stop:finish,setSpeed(m){if(t0===Infinity){msq=m;return}const now=performance.now(),b=Math.max(0,(now-t0)/msq);msq=m;t0=now-b*msq},get pass(){return vp},usesPiano:!!out};stopListen();listening=h;return h;
  }
  function report(){
    if(!last){ctx.panel("<p>No playing was detected, so nothing was saved.</p>");return}
    const{run,s,base}=last,list=load(),tips=advise(run,s,list),n=streak(list,s);
    const why=x=>[x.wrong&&x.wrong+" wrong",x.back&&"went back",x.hes&&"paused",x.join&&"stalled coming in",x.uneven&&"uneven rhythm",x.apart&&"hands apart"].filter(Boolean).join(", ")||"solid";
    const speed=run.pace?Math.max(25,Math.min(120,Math.round(60000/run.pace/base*20)*5)):50;
    const box=ctx.panel("<h3>Measures "+s.from+"–"+s.to+", "+(s.hand==="both"?"both hands":s.hand+" hand")+"</h3><p><b>"+Math.min(n,NEED)+" of "+NEED+"</b> clean run-throughs in a row"+(run.pace?" · your pace: about "+Math.round(60000/run.pace)+" BPM":"")+"</p>"+
      "<div>"+run.measures.map(x=>"<div><span style='display:inline-block;width:12px;height:12px;border-radius:3px;background:"+COL[x.colour]+"'></span> Measure "+(x.m+1)+": "+why(x)+"</div>").join("")+"</div><h4>What to do next</h4>"+
      tips.map((t,i)=>"<div class='card'>"+t.why+"<br><button data-set='"+i+"'>Set it up ›</button>"+(t.hear?"<button data-hear='"+i+"'>🔊 Hear it</button>":"")+"</div>").join("")+
      (n>=NEED?"<button data-refine='1' class='big'>Refine with metronome at "+speed+"% ›</button>":"")+"<p><button data-forget='1'>🗑 Delete learn history for this section</button></p>");
    box.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>{const t=tips[+b.dataset.set];ctx.setSection(t.hand,t.from,t.to)});
    box.querySelectorAll("[data-hear]").forEach(b=>b.onclick=()=>{const t=tips[+b.dataset.hear];hear(t.hand,t.from,t.to,run.pace)});
    const r=box.querySelector("[data-refine]");if(r)r.onclick=()=>ctx.refine(s.hand,s.from,s.to,speed);
    box.querySelector("[data-forget]").onclick=()=>{if(!confirm("Delete the learn history for this section? Download a backup first if you want to keep it."))return;keep(load().filter(a=>!sameSection(a,s)));last=null;ctx.panel("<p>Deleted.</p>")};
  }
  function begin(c){
    ctx=c;runs=0;last=null;
    const tl=buildTimeline(c.score,{from:c.from-1,to:c.to-1,hand:c.hand});
    if(!tl.notes.length){c.msg("There are no notes for that hand in those measures.");return false}
    const s={piece:c.piece.id,name:c.piece.name,hand:c.hand,from:c.from,to:c.to};
    f=follower(tl.notes,{wait:c.wait,
      on:(kind,x)=>{if(kind==="ok"){colorNote(ctx.view,x,"#1a9c58");painted.push(x)}else if(kind==="wrong"){ghost(ctx.view,x,s.hand);ctx.msg("✗ "+noteName(x.midi))}else{ctx.msg("");point(x)}},
      done:r=>{if(!r)return;const run=judge(r),list=load();list.push({date:Date.now(),...s,...run});keep(list);runs++;last={run,s,base:tl.base};paintMeasures(ctx.view,run.measures);
        if(r.complete){const n=streak(list,s);ctx.msg(run.clean?"✓ Clean run: "+Math.min(n,NEED)+" of "+NEED:"Run finished. Press Stop for advice, or go again.");
          if(n===NEED){if(window.stats)stats.cheer("Measures "+s.from+"–"+s.to+" learned: "+NEED+" clean runs in a row.");ctx.end();return}
          clearNotes();point(f.current())}}});
    paintMeasures(c.view,[]);clearNotes();c.msg("Play at your own pace. Colours appear after each run-through.");point(f.current());return true;
  }
  function stop(){stopListen();if(!f)return;const g=f;g.stop();f=null;clearNotes();ctx.beat("");if(!runs)last=null;report()}
  function clear(){stopListen();f=null;if(ctx&&ctx.view){clearNotes();paintMeasures(ctx.view,[])}last=null}
  function summary(piece){const l=learned(load(),piece);return l.length?"Learned: "+l.map(x=>"measures "+x.from+"–"+x.to+" ("+x.hand+")").join(", "):""}
  return{begin,stop,clear,report,listen,stopListen,listening:()=>!!listening,lit:()=>listening?[...litKeys]:[],setListenSpeed:m=>{if(listening)listening.setSpeed(m)},note(m){if(f)f.note(m)},active:()=>!!f,summary,follower,judge,advise,streak,load};
})();
window.learn=learn;
