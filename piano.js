/* The computer's piano sound (used whenever music is played through the computer or a headset instead of the P-225).
   Recorded grand piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0 (see piano/LICENSE.txt). One key in every
   three was recorded; the keys between play the nearest recording a semitone up or down. A note rings and fades
   like a real string, and letting go damps it. Soft notes are a little darker than loud ones, as on a real piano.
   Recordings load the first time they're needed; until one has, a plain fading tone stands in. */
const pianoSound=(()=>{
  const NAMES=["C","Cs","D","Ds","E","F","Fs","G","Gs","A","As","B"];
  const base=m=>21+3*Math.round((Math.min(108,Math.max(21,m))-21)/3);   /* A0, C1, D#1 … C8 */
  const file=s=>"piano/"+NAMES[s%12]+(Math.floor(s/12)-1)+".mp3";
  const loaded=new Map(),loading=new Map();let decoder=null;
  function load(s){if(loaded.has(s))return Promise.resolve(loaded.get(s));if(loading.has(s))return loading.get(s);
    try{decoder=decoder||new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(2,1,44100)}catch(e){return Promise.resolve(null)}
    const p=fetch(file(s)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>decoder.decodeAudioData(b,ok,no)))
      .then(buf=>{loaded.set(s,buf);loading.delete(s);return buf}).catch(()=>{loading.delete(s);return null});
    loading.set(s,p);return p}
  /* start loading the recordings these keys need; resolves when they're ready (or have failed) */
  const prepare=midis=>Promise.all([...new Set(midis.map(base))].map(load));
  const ready=midis=>midis.every(m=>loaded.has(base(m)));

  /* one player for an AudioContext: on(key, start time in context seconds, held seconds, velocity) */
  function voice(ac){const live=new Set(),out=ac.createGain();out.gain.value=1;out.connect(ac.destination);
    const forget=(...nodes)=>nodes[0].onended=()=>{for(const n of nodes)live.delete(n)};
    function sampled(buf,m,at,dur,vel){
      const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),v=Math.max(1,Math.min(127,vel))/127,end=at+Math.max(.08,dur);
      src.buffer=buf;src.playbackRate.value=Math.pow(2,(m-base(m))/12);
      f.type="lowpass";f.frequency.value=1200+16000*v*v;f.Q.value=.3;
      g.gain.setValueAtTime(.2+.8*Math.pow(v,1.3),at);
      /* letting go: the damper stops the string quickly but not instantly */
      g.gain.setValueAtTime(.2+.8*Math.pow(v,1.3),end);g.gain.setTargetAtTime(0,end,.07);
      src.connect(f).connect(g).connect(out);src.start(at);src.stop(Math.min(end+.6,at+buf.duration/src.playbackRate.value));live.add(src);forget(src)}
    function plain(m,at,dur,vel){
      const o=ac.createOscillator(),g=ac.createGain(),v=Math.max(1,Math.min(127,vel))/127,peak=.25*v,end=at+Math.max(.08,dur);
      /* lower notes ring longer, as on a piano */
      const ring=Math.max(.6,4-(m-21)*.035);
      o.type="triangle";o.frequency.value=440*Math.pow(2,(m-69)/12);
      g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+.006);g.gain.setTargetAtTime(0,at+.006,ring/3);
      g.gain.cancelScheduledValues(end);g.gain.setTargetAtTime(0,end,.07);
      o.connect(g).connect(out);o.start(at);o.stop(end+.6);live.add(o);forget(o)}
    return{
      on(m,at,dur,vel=70){const buf=loaded.get(base(m));if(buf)sampled(buf,m,at,dur,vel);else{plain(m,at,dur,vel);load(base(m))}},
      stop(){const t=ac.currentTime;try{out.gain.setTargetAtTime(0,t,.05)}catch(e){}for(const s of live)try{s.stop(t+.3)}catch(e){}live.clear()}}}
  return{voice,prepare,ready};
})();
