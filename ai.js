/* AI melody: Google Magenta's Improv RNN (runs in the browser, no server) continues a melody over chords.
   Loaded only when "AI melody" is on, the first time it's needed: about 2.5 MB of code and 5.6 MB of model,
   kept by the browser's cache after that. If it can't load (offline, blocked), the rule-based melody is used. */
const aiMelody=(()=>{
  const LIB="https://cdn.jsdelivr.net/npm/@magenta/music@1.23.1/dist/magentamusic.js";
  const CKPT="https://storage.googleapis.com/magentadata/js/checkpoints/music_rnn/chord_pitches_improv";
  let model=null,loading=null,failed=false;
  function script(){
    if(window.mm)return Promise.resolve();
    return new Promise((res,rej)=>{const s=document.createElement("script");s.src=LIB;s.onload=res;s.onerror=()=>{s.remove();rej(Error("offline"))};document.head.appendChild(s);setTimeout(()=>rej(Error("timeout")),60000)});
  }
  function load(){
    if(model)return Promise.resolve(model);if(failed)return Promise.reject(Error("unavailable"));
    return loading||(loading=script().then(async()=>{const m=new mm.MusicRNN(CKPT);await m.initialize();model=m;return m})
      .catch(e=>{failed=true;loading=null;throw e}));
  }
  /* seed: notes [{pitch, start, end}] in sixteenth steps from 0; chords: one symbol per bar for the seed bars and
     the bars to write. Returns the new notes, with steps counted from the start of the seed. */
  async function continueMelody(seed,seedSteps,newSteps,chords,temperature=1){
    const m=await load();
    const seq={notes:seed.map(n=>({pitch:Math.max(48,Math.min(83,n.pitch)),quantizedStartStep:n.start,quantizedEndStep:Math.max(n.start+1,n.end)})),
      quantizationInfo:{stepsPerQuarter:4},totalQuantizedSteps:seedSteps};
    const out=await m.continueSequence(seq,newSteps,temperature,chords);
    return out.notes.map(n=>({pitch:n.pitch,start:n.quantizedStartStep+seedSteps,end:n.quantizedEndStep+seedSteps}));
  }
  return{load,continueMelody,ready:()=>!!model,failed:()=>failed};
})();
