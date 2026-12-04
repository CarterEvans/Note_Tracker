/* Timing shared by every mode: one Timing adjust for the whole app, a tap-along calibration,
   where the metronome click comes from, and reconnecting the piano when the page opens. */
const timing=(()=>{
  const KEY="pianoTiming",BOXES=["adj","pr-adj","sr-adj","im-adj"];
  let pref={adj:0,pianoClick:false};
  try{pref={...pref,...JSON.parse(localStorage.getItem(KEY))}}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(pref))}catch(e){}};

  /* every Timing adjust box shows the same number; changing one changes them all */
  const fill=()=>{for(const id of BOXES){const b=$(id);if(b&&b.value!==String(pref.adj))b.value=pref.adj}};
  function setAdj(v){pref.adj=Math.round(+v||0);save();fill()}
  /* some screens build their boxes later, so fill any that appear and listen at the document */
  document.addEventListener("change",e=>{if(BOXES.includes(e.target.id))setAdj(e.target.value)},true);
  new MutationObserver(fill).observe(document.body,{childList:true,subtree:true});fill();

  /* settings menu: click source and calibration */
  const box=document.createElement("div");box.id="timingBox";
  box.innerHTML=`<label><input type="checkbox" id="pianoClick"> Metronome from the piano</label><small style="display:block;color:#aaa">Plays the click as a short high note on the P-225, so it comes from the same speaker as your playing.</small><button id="calib">Calibrate timing</button><div id="calibMsg" style="color:#ffc66d;min-height:18px"></div>`;
  $("tm").after(box);
  $("pianoClick").checked=pref.pianoClick;$("pianoClick").onchange=e=>{pref.pianoClick=e.target.checked;save()};

  /* tap along: 4 count-in clicks, then 12 to play on. The middle of how late or early you land becomes the adjust. */
  let cal=null;const BPM=80,COUNT=4,TAPS=12;
  function calibrate(){if(cal){endCal(true);return}
    if(!midi){$("calibMsg").textContent="Connect the piano first.";return}
    const msq=60000/BPM,t0=performance.now()+400+COUNT*msq;let ac=null;
    try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}
    cal={t0,msq,ac,hits:[],ci:-COUNT,timer:setInterval(()=>{const el=performance.now()-t0;
      while(cal.ci<TAPS&&cal.ci*msq<=el+120){clickAt(ac,t0+cal.ci*msq,cal.ci===-COUNT||cal.ci===0);cal.ci++}
      const b=Math.floor(el/msq);$("calibMsg").textContent=b<0?"Get ready… "+(-b):"Play any key on each click: "+Math.min(TAPS,b+1)+" of "+TAPS;
      if(el>(TAPS-1)*msq+400)endCal(false)},10)};
    $("calib").textContent="Stop calibrating"}
  function endCal(stopped){const c=cal;cal=null;clearInterval(c.timer);if(c.ac)setTimeout(()=>c.ac.close(),300);$("calib").textContent="Calibrate timing";
    if(stopped){$("calibMsg").textContent="Calibration stopped. Timing adjust is unchanged.";return}
    if(c.hits.length<6){$("calibMsg").textContent="Only "+c.hits.length+" clicks were played along to. Try again and play one key on every click.";return}
    const s=[...c.hits].sort((a,b)=>a-b),mid=s[s.length>>1],v=Math.round(mid/5)*5,spread=Math.round((s[Math.floor(s.length*.75)]-s[Math.floor(s.length*.25)])/2);
    setAdj(v);$("calibMsg").textContent="You landed "+(v===0?"right on the click":Math.abs(v)+" ms "+(v>0?"late":"early"))+" (give or take "+spread+" ms). Timing adjust is now "+v+" ms in every mode."}
  /* a key played while calibrating is used for calibration only */
  function note(){if(!cal)return false;const ms=noteTime()-cal.t0,k=Math.round(ms/cal.msq),off=ms-k*cal.msq;
    if(k>=0&&k<TAPS&&Math.abs(off)<cal.msq*.4)cal.hits.push(off);return true}
  $("calib").onclick=calibrate;

  /* reconnect the piano when the page opens, if the browser already allows it (no prompt is shown) */
  try{navigator.permissions&&navigator.requestMIDIAccess&&navigator.permissions.query({name:"midi"}).then(p=>{if(p.state==="granted"&&!midi)$("connect").onclick()}).catch(()=>{})}catch(e){}

  return{adj:()=>pref.adj,pianoClick:()=>pref.pianoClick,note,calibrating:()=>!!cal};
})();
window.timing=timing;

/* One metronome click heard at performance-time ms: from the piano when chosen and connected, otherwise from the computer.
   MIDI to the piano needs no speaker correction; the computer click is placed by audioAt(). */
function clickAt(ac,ms,accent){
  if(timing.pianoClick()){const o=midiOut();if(o)try{const n=accent?108:103;o.send([144,n,accent?90:65],ms);o.send([128,n,0],ms+60);return}catch(e){}}
  if(!ac)return;const t=audioAt(ac,ms),o=ac.createOscillator(),g=ac.createGain();o.frequency.value=accent?1500:1000;
  g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.06)}
