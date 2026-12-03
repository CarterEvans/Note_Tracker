/* Jazz improvisation: play over a progression, get rule-based feedback */
const improv=(()=>{
  const PC=["C","D♭","D","E♭","E","F","G♭","G","A♭","A","B♭","B"],XSTEP=[["C",0],["D",-1],["D",0],["E",-1],["E",0],["F",0],["G",-1],["G",0],["A",-1],["A",0],["B",-1],["B",0]];
  const CHORD={"7":{tones:[0,4,7,10],tensions:[2,6,9],xml:"dominant"},"maj7":{tones:[0,4,7,11],tensions:[2,6,9],xml:"major-seventh"},"m7":{tones:[0,3,7,10],tensions:[2,5,9],xml:"minor-seventh"},"m7♭5":{tones:[0,3,6,10],tensions:[2,5,8],xml:"half-diminished"}};
  const PROG={blues:{name:"12-bar blues",bars:[[0,"7"],[5,"7"],[0,"7"],[0,"7"],[5,"7"],[5,"7"],[0,"7"],[0,"7"],[7,"7"],[5,"7"],[0,"7"],[7,"7"]]},
    major:{name:"Major ii–V–I",bars:[[2,"m7"],[7,"7"],[0,"maj7"],[0,"maj7"]]},
    minor:{name:"Minor ii–V–i",bars:[[2,"m7♭5"],[7,"7"],[0,"m7"],[0,"m7"]]}};
  const q=i=>$("im-"+i),mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,clamp=v=>Math.max(0,Math.min(100,v));
  const chordsFor=(prog,key,choruses)=>Array.from({length:choruses},()=>PROG[prog].bars).flat().map(([r,t])=>({root:(r+key)%12,type:t}));
  const label=c=>PC[c.root]+c.type;

  /* notes: [{ms,end,midi,v}] timed from the first downbeat */
  function analyze(notes,{bpm,beats,swing,chords,key,blues,bars=chords.length}){
    const msq=60000/bpm,total=bars*beats;
    const all=notes.map(n=>({...n,b:n.ms/msq,e:Math.max(n.end,n.ms+30)/msq})).filter(n=>n.b<total+.2).sort((a,b)=>a.b-b.b);
    let mel=all.filter(n=>n.midi>=60);if(mel.length<8)mel=all;
    if(mel.length<8)return null;
    const onsets=[];for(const n of all)if(!onsets.length||n.ms-onsets[onsets.length-1].ms>40)onsets.push(n);
    const frac=b=>b-Math.floor(b);
    const offs=onsets.map(n=>frac(n.b)).filter(f=>f>.4&&f<.82).sort((a,b)=>a-b),swingPos=offs.length>=6?offs[offs.length>>1]:null;
    const grid=swing?[0,1/3,swingPos===null?2/3:Math.min(.7,Math.max(.56,swingPos)),1]:[0,.25,.5,.75,1];
    const timed=onsets.map(n=>{const f=frac(n.b);let d=9;for(const g of grid)if(Math.abs(f-g)<Math.abs(d))d=f-g;const ms=d*msq;return{bar:Math.max(0,Math.floor((n.b+.1)/beats)),d:ms,s:clamp(100-(Math.abs(ms)-25))}});
    const gridScore=mean(timed.map(t=>t.s)),bias=mean(timed.map(t=>t.d));
    const swingScore=swing&&swingPos!==null?clamp(100-Math.max(0,Math.abs(swingPos-.64)-.04)*600):null;
    const timing=swingScore===null?gridScore:.75*gridScore+.25*swingScore;
    /* harmony: a note just before a barline is heard against the coming chord */
    const info=mel.map(n=>{const bar=Math.min(bars-1,Math.max(0,Math.floor((n.b+(swing?.4:.3))/beats))),c=chords[bar],t=CHORD[c.type],iv=(n.midi-c.root+120)%12,inKey=(n.midi-key+120)%12;
      const kind=t.tones.includes(iv)?"chord":t.tensions.includes(iv)?"tension":blues&&[0,3,5,6,7,10].includes(inKey)?"blue":"outside";
      const beat=n.b-bar*beats,strong=Math.abs(beat)<.4||(beats===4&&Math.abs(beat-2)<.2);return{...n,bar,iv,kind,strong,guide:iv===t.tones[1]||iv===t.tones[3]}});
    const outside=info.map((n,i)=>({n,next:info[i+1]})).filter(x=>x.n.kind==="outside");
    const resolved=outside.filter(x=>x.next&&x.next.b-x.n.b<=1.5&&x.next.kind!=="outside"&&Math.abs(x.next.midi-x.n.midi)<=2).length;
    const strongNotes=info.filter(n=>n.strong),strong=strongNotes.length?100*strongNotes.filter(n=>n.kind==="chord"||n.kind==="blue").length/strongNotes.length:null;
    const inside=100*(1-outside.length/info.length),guide=100*new Set(info.filter(n=>n.guide).map(n=>n.bar)).size/bars,resolution=outside.length?100*resolved/outside.length:null;
    const parts=[[strong,.35],[inside,.3],[guide,.2],[resolution,.15]].filter(p=>p[0]!==null),harmony=parts.reduce((s,p)=>s+p[0]*p[1],0)/parts.reduce((s,p)=>s+p[1],0);
    /* phrasing and space */
    let covered=0,upto=0,phrases=1;mel.forEach((n,i)=>{const a=Math.max(n.b,upto),b=Math.min(n.e,total);if(b>a)covered+=b-a;if(i&&n.b-upto>=1)phrases++;upto=Math.max(upto,n.e)});
    const space=clamp(100*(1-covered/total)),phraseBars=bars/phrases;
    const phrasing=.6*clamp(100-(space<12?(12-space)*6:space>50?(space-50)*2.5:0))+.4*clamp(phraseBars<=4?100*Math.min(1,phraseBars/.75):100-(phraseBars-4)*20);
    /* meter: bars where something lands on, or just ahead of, the downbeat */
    const downbeats=100*new Set(onsets.filter(n=>{const r=n.b-Math.round(n.b/beats)*beats;return r>-.45&&r<.2}).map(n=>Math.round(n.b/beats)).filter(b=>b<bars)).size/bars;
    const range=Math.max(...mel.map(n=>n.midi))-Math.min(...mel.map(n=>n.midi)),lengths=new Set(onsets.slice(1).map((n,i)=>Math.min(8,Math.round((n.b-onsets[i].b)*3)))).size;
    const vm=mean(mel.map(n=>n.v)),vsd=Math.sqrt(mean(mel.map(n=>(n.v-vm)**2)));
    const variety=100*(Math.min(1,range/19)+Math.min(1,lengths/4)+Math.min(1,vsd/14))/3;
    const seen={};for(let i=0;i+3<mel.length;i++){const k=[1,2,3].map(j=>mel[i+j].midi-mel[i+j-1].midi).join();seen[k]=(seen[k]||0)+1}
    const motifs=Object.values(seen).filter(v=>v>1).length;
    /* comments */
    const say=[],seg=[];for(let a=0;a<bars;a+=4){const t=timed.filter(x=>x.bar>=a&&x.bar<a+4),h=info.filter(x=>x.bar>=a&&x.bar<a+4);if(t.length>=4)seg.push({range:(a+1)+"–"+Math.min(bars,a+4),t:mean(t.map(x=>x.s)),h:100*h.filter(x=>x.kind!=="outside").length/Math.max(1,h.length),d:mean(t.map(x=>x.d))})}
    if(seg.length>1){const bt=[...seg].sort((a,b)=>b.t-a.t),bh=[...seg].sort((a,b)=>b.h-a.h);
      if(bt[0].t-bt[bt.length-1].t>8){const w=bt[bt.length-1];say.push("Time was tightest in measures "+bt[0].range+" and loosest in "+w.range+(Math.abs(w.d)>15?" ("+(w.d<0?"rushing":"dragging")+")":"")+".")}
      if(bh[0].h-bh[bh.length-1].h>10)say.push("Strongest note choices in measures "+bh[0].range+"; most outside notes in "+bh[bh.length-1].range+".")}
    say.push(Math.abs(bias)<15?"You sat close to the center of the beat.":bias<0?"You tended to play ahead of the beat by about "+Math.round(-bias)+" ms.":"You tended to sit behind the beat by about "+Math.round(bias)+" ms (fine if that laid-back feel was intended).");
    if(swing&&swingPos!==null)say.push(swingPos<.56?"Your off-beats were close to straight. Try delaying them for more swing.":swingPos>.72?"Your swing was very hard. Try easing the off-beats a little earlier.":"Your swing feel was in a comfortable range.");
    if(guide<60)say.push("Try landing on the 3rd or 7th of more chords. You reached them in "+Math.round(guide)+"% of measures.");else say.push("Good guide tones: 3rds or 7ths in "+Math.round(guide)+"% of measures.");
    if(resolution!==null&&resolution<60&&outside.length>=4)say.push("Several outside notes didn't resolve by step. Try moving a half or whole step into a chord tone.");
    if(space<12)say.push("Leave more space. Short rests will make your ideas stand out.");else if(space>55)say.push("There was a lot of space. Try stretching some phrases longer.");
    if(motifs>=3)say.push("You repeated melodic shapes, which helps ideas feel connected.");else say.push("Try repeating a short idea and changing it slightly.");
    const overall=.35*timing+.35*harmony+.15*phrasing+.15*variety,r=Math.round;
    return{overall:r(overall),timing:r(timing),harmony:r(harmony),phrasing:r(phrasing),variety:r(variety),meter:r(downbeats),swingPos,bias:r(bias),strong:strong===null?null:r(strong),inside:r(inside),guide:r(guide),resolution:resolution===null?null:r(resolution),space:r(space),notes:all.length,comments:say};
  }

  /* writes the take as two-staff MusicXML on an eighth-note grid, with chord symbols */
  function toXML(notes,{bpm,beats,swing,chords}){
    const msq=60000/bpm,bar=beats*2,total=chords.length*bar;
    const slot=ms=>{const b=Math.max(0,ms/msq),w=Math.floor(b),f=b-w;return swing?w*2+(f<.33?0:f<.84?1:2):Math.round(b*2)};
    const list=notes.map(n=>{const s=Math.min(total-1,slot(n.ms));return{s,end:Math.min(total,Math.max(s+1,slot(n.end))),midi:n.midi}});
    const TYPE={1:["eighth"],2:["quarter"],3:["quarter",1],4:["half"],6:["half",1],8:["whole"]};
    function staff(st){const mine=list.filter(n=>(n.midi>=60)===(st===1)),starts=[...new Set(mine.map(n=>n.s))].sort((a,b)=>a-b),segs=[];let at=0;
      starts.forEach((s,i)=>{const g=mine.filter(n=>n.s===s),end=Math.min(Math.max(...g.map(n=>n.end)),starts[i+1]??total);if(s>at)segs.push({a:at,b:s});segs.push({a:s,b:end,p:[...new Set(g.map(n=>n.midi))].sort((a,b)=>a-b)});at=end});
      if(at<total)segs.push({a:at,b:total});
      const out=chords.map(()=>"");
      for(const g of segs){let a=g.a;while(a<g.b){const m=Math.floor(a/bar),pos=a%bar,room=Math.min(g.b-a,bar-pos),whole=!g.p&&pos===0&&room===bar,d=whole?bar:pos%2?1:[8,6,4,3,2,1].find(v=>v<=room);
          const stop=g.p&&a>g.a,go=g.p&&a+d<g.b,t=whole?"":`<type>${TYPE[d][0]}</type>${TYPE[d][1]?"<dot/>":""}`;
          if(!g.p)out[m]+=`<note><rest${whole?' measure="yes"':""}/><duration>${d}</duration><voice>${st===1?1:5}</voice>${t}<staff>${st}</staff></note>`;
          else g.p.forEach((midi,i)=>{const[step,alter]=XSTEP[midi%12];out[m]+=`<note>${i?"<chord/>":""}<pitch><step>${step}</step>${alter?`<alter>${alter}</alter>`:""}<octave>${Math.floor(midi/12)-1}</octave></pitch><duration>${d}</duration>${stop?'<tie type="stop"/>':""}${go?'<tie type="start"/>':""}<voice>${st===1?1:5}</voice>${t}<staff>${st}</staff>${stop||go?`<notations>${stop?'<tied type="stop"/>':""}${go?'<tied type="start"/>':""}</notations>`:""}</note>`});
          a+=d}}
      return out}
    const top=staff(1),low=staff(2);
    const body=chords.map((c,m)=>{const[step,alter]=XSTEP[c.root];return`<measure number="${m+1}">${m===0?`<attributes><divisions>2</divisions><time><beats>${beats}</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`:""}<harmony><root><root-step>${step}</root-step>${alter?`<root-alter>${alter}</root-alter>`:""}</root><kind>${CHORD[c.type].xml}</kind></harmony>${top[m]}<backup><duration>${bar}</duration></backup>${low[m]}</measure>`}).join("");
    return`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Improv</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`;
  }

  /* backing: root plus 3rd and 7th, played softly by the piano */
  function backing(chords,beats,msq){const ev=[];chords.forEach((c,i)=>{const t=i*beats*msq,tn=CHORD[c.type].tones,root=36+c.root,low=48+((c.root+tn[1])%12),high=low+((tn[3]-tn[1]+12)%12);
    for(const n of [root,low,high]){ev.push([t,144,n,42]);ev.push([t+beats*msq-40,128,n,0])}});return ev}

  let run=null,take=null,rp=null,view=null,token=0;
  function settings(){const bpm=Math.min(220,Math.max(40,+q("bpm").value||100));q("bpm").value=bpm;
    const prog=q("prog").value,key=+q("key").value;return{prog,key,bpm,beats:+q("sig").value,swing:q("swing").checked,chords:chordsFor(prog,key,+q("chor").value),blues:prog==="blues"}}
  function showChord(s,i){const c=s.chords[i],n=s.chords[i+1];q("chord").textContent=label(c);q("tones").textContent="Chord tones: "+CHORD[c.type].tones.map(t=>PC[(c.root+t)%12]).join(" ");q("next").textContent=n?"Next: "+label(n):"Last measure"}
  function preview(){if(run)return;const s=settings();q("form").textContent=PROG[s.prog].bars.map((_,i)=>label(s.chords[i])).join("  |  ");showChord(s,0)}
  const lock=v=>["prog","key","bpm","sig","chor","swing","back"].forEach(i=>q(i).disabled=v);
  function start(){
    stopReplay();const s=settings(),msq=60000/s.bpm,lead=300+s.beats*msq,t0=performance.now()+lead,length=s.chords.length*s.beats*msq,adj=+q("adj").value||0;
    const rec={notes:[],ev:[]},open=new Map(),out=q("back").checked?midiOut():null,acc=out?backing(s.chords,s.beats,msq):[];let ai=0,beat=-s.beats,ac=null,measure=-1;
    try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}
    q("msg").textContent=!midi?"Connect your piano on the home screen first. You can click keys to try it.":q("back").checked&&!out?"No piano output found, so there's no backing.":"";
    q("review").innerHTML="";q("sheet").hidden=true;q("replayBox").hidden=true;q("go").textContent="■ Stop";lock(true);showChord(s,0);
    const now=()=>performance.now()-t0-adj;
    run={
      note(n,v){const t=now();if(t<-msq/2)return;run.off(n);const x={ms:Math.max(0,t),end:null,midi:n,v};open.set(n,x);rec.notes.push(x);rec.ev.push([x.ms,144,n,v])},
      off(n){const x=open.get(n);if(x){x.end=Math.max(x.ms+30,now());open.delete(n);rec.ev.push([x.end,128,n,0])}},
      pedal(v){rec.ev.push([Math.max(0,now()),176,64,v?127:0])},
      stop(){clearInterval(timer);const el=Math.min(length,Math.max(0,performance.now()-t0));for(const n of [...open.keys()])run.off(n);
        try{if(out){for(const e of acc)if(e[1]===144)out.send([128,e[2],0])}}catch(e){}if(ac)setTimeout(()=>ac.close(),200);run=null;q("go").textContent="▶ Start";q("beat").textContent="";lock(false);
        const done=el>=length-10,bars=done?s.chords.length:Math.floor(el/(s.beats*msq));finish(s,rec,bars,done,acc)}};
    if(pedal)rec.ev.push([0,176,64,127]);
    const timer=setInterval(()=>{const el=performance.now()-t0;
      while(beat*msq<=el&&beat<s.chords.length*s.beats){const inBar=((beat%s.beats)+s.beats)%s.beats;
        if(ac&&(beat<0||(q("metro").checked&&(!q("two").checked||s.beats!==4||inBar%2===1)))){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=inBar===0?1500:1000;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.06)}
        if(ac&&beat===-1){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+msq/2000;o.frequency.value=1000;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.06)}
        if(beat<0){q("beat").textContent="Count-in: "+countWord(inBar,s.beats)}else{const m=Math.floor(beat/s.beats);q("beat").textContent="Measure "+(m+1)+" of "+s.chords.length+", beat "+(inBar+1);if(m!==measure){measure=m;showChord(s,m)}}beat++}
      try{while(ai<acc.length&&acc[ai][0]<=el){const[,a,b,c]=acc[ai++];out.send([a,b,c])}}catch(e){ai=acc.length}
      if(el>=length)run.stop()},10);
  }
  function finish(s,rec,bars,done,acc){
    if(!rec.notes.length){q("review").innerHTML="<p>No notes were played.</p>";return}
    take={s,rec,acc};const r=bars?analyze(rec.notes,{...s,bars}):null;
    let html="";
    if(!r)html="<p>Not enough to rate. Play at least 8 notes over a full measure or more. You can still replay it below.</p>";
    else{const info=stats.addImprov({prog:s.prog,name:PROG[s.prog].name,key:PC[s.key],bpm:s.bpm,beats:s.beats,swing:s.swing,bars,partial:!done,...r,comments:undefined});
      const row=(a,b,c)=>`<tr><td>${a}<br><small>${c}</small></td><td><b>${b}</b></td></tr>`;
      html=`<h3>Feedback score: ${r.overall}/100${done?"":" (stopped early)"}</h3><table>${row("Timing",r.timing,"how close to the "+(s.swing?"swung ":"")+"beat grid")}${row("Harmony",r.harmony,"strong beats "+(r.strong===null?"–":r.strong+"%")+" · inside "+r.inside+"% · guide tones "+r.guide+"%"+(r.resolution===null?"":" · resolved "+r.resolution+"%"))}${row("Phrasing and space",r.phrasing,r.space+"% of the time resting")}${row("Variety",r.variety,"range, rhythm and touch")}${row("Downbeats landed",r.meter+"%","for information, not part of the score")}</table><ul>${r.comments.map(c=>"<li>"+c+"</li>").join("")}</ul><p><small>These follow simple jazz guidelines. They can't judge taste or creativity.</small></p>`;
      if(info.praise)stats.cheer(info.praise)}
    q("review").innerHTML=html;q("replayBox").hidden=false;q("sheet").hidden=false;
    const xml=toXML(rec.notes,s),t=++token;view=null;showSheet(q("sheet"),xml,parseScore(xml)).then(v=>{if(t===token)view=v});
  }
  function stopReplay(){if(!rp)return;clearInterval(rp.timer);try{for(const n of rp.used)rp.out.send([128,n,0]);rp.out.send([176,64,0])}catch(e){}rp=null;q("replay").textContent="▶ Replay";q("pos").textContent="";paint([...held.keys()])}
  function replay(){if(rp)return stopReplay();if(run||!take)return;const out=midiOut();if(!out){q("pos").textContent="Connect your piano to hear the replay.";return}
    const{s,rec,acc}=take,msq=60000/s.bpm,ev=[...rec.ev.map(e=>[...e,true]),...acc].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),end=Math.max(...ev.map(e=>e[0]))+200,t0=performance.now();let i=0;
    rp={out,used:new Set(),lit:new Set(),timer:setInterval(()=>{const el=performance.now()-t0;let changed=false;
      try{while(i<ev.length&&ev[i][0]<=el){const[,a,b,c,mine]=ev[i++];out.send([a,b,c]);if(a!==176)rp.used.add(b);if(mine&&a!==176){a===144?rp.lit.add(b):rp.lit.delete(b);changed=true}}}catch(e){return stopReplay()}
      const m=Math.min(s.chords.length-1,Math.floor(el/(s.beats*msq)));markMeasure(view,m);q("pos").textContent="Measure "+(m+1)+" · "+label(s.chords[m]);if(changed)paint([...rp.lit]);if(el>end)stopReplay()},10)};
    q("replay").textContent="■ Stop replay"}
  q("key").innerHTML=PC.map((n,i)=>`<option value="${i}">${n}</option>`).join("");
  for(const i of ["prog","key","sig","chor","bpm"])q(i).onchange=preview;
  q("go").onclick=()=>run?run.stop():start();q("replay").onclick=replay;preview();
  return{play(n,v){run&&run.note(n,v)},off(n){run&&run.off(n)},pedal(v){run&&run.pedal(v)},leave(){if(run)run.stop();stopReplay()},
    enter(){if(take){const t=++token;const xml=toXML(take.rec.notes,take.s);showSheet(q("sheet"),xml,parseScore(xml)).then(v=>{if(t===token)view=v})}},
    lit:()=>rp?[...rp.lit]:null,analyze,toXML,chordsFor};
})();
window.improv=improv;
