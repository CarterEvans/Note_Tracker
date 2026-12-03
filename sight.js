/* Sight reading: new short exercises, checked with the Tempo mode engine */
const sight=(()=>{
  const KEYS={C:[0,0],G:[1,7],F:[-1,5],D:[2,2]},MAJOR=[0,2,4,5,7,9,11],pick=a=>a[Math.random()*a.length|0],q=i=>$("sr-"+i);
  let ex=null,view=null,run=null,looking=null,painted=[],marks=new Map(),token=0;
  /* degree 0 = tonic in octave 4 for the chosen key */
  function pitch(key,deg){const[fifths]=KEYS[key],tonic="CDEFGAB".indexOf(key),i=tonic+deg,step="CDEFGAB"[((i%7)+7)%7],octave=4+Math.floor(i/7);
    const sharps="FCGDAEB".slice(0,Math.max(0,fifths)),flats="BEADGCF".slice(0,Math.max(0,-fifths));return{step,octave,alter:sharps.includes(step)?1:flats.includes(step)?-1:0}}
  const TYPE={1:"eighth",2:"quarter",4:"half",6:"half",8:"whole"};
  const note=(key,deg,d,staff,chord)=>{const p=pitch(key,deg);return`<note>${chord?"<chord/>":""}<pitch><step>${p.step}</step>${p.alter?`<alter>${p.alter}</alter>`:""}<octave>${p.octave}</octave></pitch><duration>${d}</duration><voice>${staff===1?1:5}</voice><type>${TYPE[d]}</type>${d===6?"<dot/>":""}<staff>${staff}</staff></note>`};
  const rest=(d,staff)=>`<note><rest measure="yes"/><duration>${d}</duration><voice>${staff===1?1:5}</voice><staff>${staff}</staff></note>`;
  function generate(level){
    const key=level<3?"C":pick(["G","F","D","C"]),beats=level===3&&Math.random()<.4?3:4,bar=beats*2,count=level===1?4:8;
    let deg=0,out="";
    for(let m=0;m<count;m++){
      const last=m===count-1;let at=0,right="";
      if(last){deg=0;right=note(key,0,bar,1)}else while(at<bar){
        const left=bar-at;let d=level===1?pick([2,2,2,4]):level===2?pick([2,2,2,4]):pick([2,2,4,"ee"]);
        if(d==="ee"){for(let i=0;i<2;i++){deg=move(deg,1);right+=note(key,deg,1,1)}at+=2;continue}
        d=Math.min(d,left);const jump=level===1?1:level===2?pick([1,1,2,2]):pick([1,1,2,3,4]);
        deg=m===0&&at===0?pick([0,2,4]):move(deg,jump);right+=note(key,deg,d,1);at+=d}
      let leftHand="";
      if(level===1)leftHand=rest(bar,2);
      else{const root=last||m===0?0:pick([0,3,4]),low=root-7;
        if(level===2)leftHand=note(key,low,bar,2);
        else if(last||Math.random()<.5)leftHand=[0,2,4].map((s,i)=>note(key,low+s,bar,2,i>0)).join("");
        else{let used=0;[0,4,2,4].slice(0,beats).forEach(s=>{leftHand+=note(key,low+s,2,2);used+=2})}}
      const attrs=m===0?`<attributes><divisions>2</divisions><key><fifths>${KEYS[key][0]}</fifths></key><time><beats>${beats}</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`:"";
      out+=`<measure number="${m+1}">${attrs}${right}<backup><duration>${bar}</duration></backup>${leftHand}</measure>`;
    }
    const xml=`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${out}</part></score-partwise>`;
    return{xml,key,beats,level,score:parseScore(xml)};
  }
  /* stay between the tonic and a fifth above (level 1), or within about an octave and a half */
  function move(deg,size){const hi=[4,7,9][level()-1];const opts=[deg+size,deg-size].filter(d=>d>=0&&d<=hi);return opts.length?pick(opts):deg>0?deg-1:1}
  const level=()=>+q("level").value;
  function names(){if(!ex)return"";const t=buildTimeline(ex.score),line=h=>ex.score.measures.map((m,i)=>{const g={};t.notes.filter(n=>n.m===i&&(n.staff===1)===h).forEach(n=>(g[n.rel]=g[n.rel]||[]).push(N[n.midi%12]));return Object.keys(g).sort((a,b)=>a-b).map(k=>g[k].join("+")).join(" ")||"rest"}).join(" | ");return"<p><b>Right:</b> "+line(true)+"<br><b>Left:</b> "+line(false)+"</p>"}
  function fresh(){stop();marks.clear();painted=[];ex=generate(level());view=null;const t=++token;q("review").innerHTML="";q("msg").textContent="Key of "+ex.key+" major, "+ex.beats+"/4. Look it over, then press Start.";
    showSheet($("srSheet"),ex.xml,ex.score).then(v=>{if(t===token)view=v});$("srSheet").scrollTop=0}
  function idle(){clearTimeout(looking);clearInterval(looking);looking=null;q("go").textContent="▶ Start";for(const i of["level","bpm","new","look"])q(i).disabled=false}
  function stop(){if(run)run.stop();else if(looking)idle()}
  function start(){
    if(!ex)return;for(const n of painted)colorNote(view,n,null);painted=[];marks.clear();q("review").innerHTML="";q("go").textContent="■ Stop";for(const i of["level","bpm","new","look"])q(i).disabled=true;
    let left=+q("look").value;
    const go=()=>{clearInterval(looking);looking=null;
      run=tempoRun({tl:buildTimeline(ex.score),bpm:Math.min(160,Math.max(30,+q("bpm").value||60)),metronome:()=>q("metro").checked,otherHand:false,adjust:+q("adj").value||0,
        onBeat:c=>q("msg").textContent=c.count?"Count-in: "+countWord(c.n-1,ex.beats):"Measure "+(c.m+1)+", beat "+c.n,onMeasure:m=>markMeasure(view,m),
        onJudge:(kind,n)=>{if(!q("live").checked)return;if(kind!=="missed"){marks.set(n.midi,kind==="ok"?"#2fbf71":"#e5484d");paint([...held.keys()])}if(n.rel!==undefined){colorNote(view,n,kind==="ok"?"#1a9c58":"#d92d35");painted.push(n)}},
        onEnd:r=>{run=null;idle();marks.clear();paint([...held.keys()]);q("msg").textContent="Press Start to retry, or New exercise for a real sight read.";
          if(!r.expected){q("review").innerHTML="";return}
          /* only the first full try at an exercise counts as sight reading */
          let info=null;if(!ex.tried&&(r.correct||r.wrong||r.extra)){ex.tried=true;info=stats.addSight(ex.level,r)}
          q("review").innerHTML=resultHTML(r,ex.tried&&!info?"Retry (not counted in sight-reading stats)":"First read")+(info?info.html:"")+(q("names").checked?names():"");
          if(info&&info.praise)stats.cheer(info.praise)}})};
    if(!midi)q("msg").textContent="No piano connected.";
    if(left){q("msg").textContent="Study the music: "+left+"s";looking=setInterval(()=>{if(--left<=0)go();else q("msg").textContent="Study the music: "+left+"s"},1000)}else go();
  }
  q("new").onclick=fresh;q("level").onchange=fresh;q("go").onclick=()=>run||looking?stop():start();
  return{enter(){if(!ex)fresh();else if(!view){const t=++token;showSheet($("srSheet"),ex.xml,ex.score).then(v=>{if(t===token)view=v})}if(!midi)q("msg").textContent="Connect your piano on the home screen to be scored."},
    leave(){stop();marks.clear()},play(n){run&&run.note(n)},color:n=>marks.get(n),generate};
})();
window.sight=sight;
