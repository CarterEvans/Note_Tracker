/* BACHI chord recognizer (Carter, 2026-12-09: "do that"). A trained model (BACHI, ICASSP 2026, MIT licence,
   github.com/AndyWeasley2004/BACHI_Chord_Recognition; classical checkpoint trained on When-in-Rome + DCML) that names the
   chord (root, quality, bass) every half beat. On the DCML Mozart sonatas it gets the same root as the experts 75.7% of the
   time (our point reader: 60.5%). Exported to ONNX and shrunk (models/bachi-classical-q4.onnx: 4-bit weights, 22 MB, 75.8% on Mozart, tools/bachi);
   runs in the page with onnxruntime-web, loaded only when first needed. Trial: shown as its own lane on the
   Analysis page next to the app's own chords.
   2026-12-17 (Carter picked "Rule + BACHI pop names"): the POP model is now the default (models/bachi-pop-q4.onnx, trained on
   POP909 only, MIT, so it is fine for a paid app; 4-bit like the classical one, 22 MB, 60.5% on Mozart alone, 62.9% naming the rule's stretches).
   The classical model (trained on non-commercial DCML data) stays for testing: localStorage bachiModel = "classical". */
(function(){
  const ORT_VER="1.31.1",ORT_CDN=`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/`,BATCH=4;
  const MODELS={pop:"models/bachi-pop-q4.onnx",classical:"models/bachi-classical-q4.onnx"};
  const modelName=()=>{try{const m=localStorage.getItem("bachiModel");if(m&&MODELS[m])return m}catch(e){}return"pop"},MODEL=MODELS[modelName()];
  const V=modelName()==="pop"?3:2,RES=12,SEG=384,LABEL=6;   /* 12 frames a beat, 32-beat windows, one label per half beat */
  const ROOTS=["A","A#","B","B#","C","C#","D","D#","E","F","F#","G","G#","N","PAD"],RPC=[9,10,11,0,0,1,2,3,4,5,6,7,8,null,null];
  const QUAL=["+","+7","/o7","D7","M","M7","N","PAD","m","m7","mM7","o","o7","other","sus2","sus4"];   /* sus2/sus4: pop model only */
  const QSYM={"+":"+","+7":"+7","/o7":"m7♭5","D7":"7","M":"","M7":"maj7","m":"m","m7":"m7","mM7":"m(maj7)","o":"°","o7":"°7","other":"(?)","sus2":"sus2","sus4":"sus4"};
  const QWORD={"+":"augmented","+7":"augmented 7th","/o7":"half-diminished 7th","D7":"dominant 7th","M":"major","M7":"major 7th","m":"minor","m7":"minor 7th","mM7":"minor-major 7th","o":"diminished","o7":"diminished 7th","other":"other","sus2":"suspended 2nd","sus4":"suspended 4th"};
  const SHARP=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  let ortP=null,sessP=null,state="idle",err=null,ep=null;
  /* the graphics card (WebGPU) where the browser has it: about 10× faster than the processor (Carter's Chrome: ~0.15 s
     per 32 beats against ~1.7 s); else the processor (wasm). The first run on the graphics card builds its shaders (~7 s),
     so the model is warmed up in the background when a piece ends (speed-up, Carter 2026-12-09) */
  const gpuOk=()=>typeof navigator!=="undefined"&&!!navigator.gpu&&bachi.gpu!==false;
  const loadOrt=()=>ortP||(ortP=window.ort?Promise.resolve(window.ort):new Promise((ok,no)=>{const s=document.createElement("script");s.src=ORT_CDN+(gpuOk()?"ort.webgpu.min.js":"ort.min.js");s.onload=()=>ok(window.ort);s.onerror=()=>no(new Error("couldn't load onnxruntime"));document.head.appendChild(s)}));
  function session(){if(sessP)return sessP;state="loading";
    sessP=loadOrt().then(async ort=>{ort.env.wasm.wasmPaths=bachi.wasmPaths||ORT_CDN;ort.env.wasm.numThreads=Math.min(4,navigator.hardwareConcurrency||1);
        const buf=bachi.modelBytes||new Uint8Array(await (await fetch(bachi.modelUrl||MODEL)).arrayBuffer());
        if(gpuOk())try{const s=await ort.InferenceSession.create(buf,{executionProviders:["webgpu"]});ep="webgpu";return s}catch(e){console.info("BACHI: no graphics card, using the processor",String(e&&e.message||e))}
        ep="wasm";return ort.InferenceSession.create(buf,{executionProviders:["wasm"]})})
      .then(s=>{state="ready";return s},e=>{state="failed";err=e;sessP=null;throw e});return sessP}
  /* one run of BATCH windows (always the same shape, so the graphics card builds its shaders once) */
  async function runBatch(s,ort,wins){const x=new Float32Array(BATCH*SEG*88),val=new Uint8Array(BATCH*SEG);
    wins.forEach((w,j)=>{x.set(w.x,j*SEG*88);val.fill(1,j*SEG,j*SEG+w.L)});for(let j=wins.length;j<BATCH;j++)val[j*SEG]=1;
    const o=await s.run({roll:new ort.Tensor("float32",x,[BATCH,SEG,88]),valid:new ort.Tensor("bool",val,[BATCH,SEG])}),n=SEG/LABEL;
    return wins.map((w,j)=>({R:o.root.data.slice(j*n,(j+1)*n),Q:o.quality.data.slice(j*n,(j+1)*n),B:o.bass.data.slice(j*n,(j+1)*n)}))}
  let warmP=null;
  function warm(){return warmP||(warmP=session().then(s=>runBatch(s,window.ort,[{x:new Float32Array(SEG*88),L:SEG}])).then(()=>true,()=>false))}
  /* the time analysis's beats (ms) → beat positions; 6/8 counts dotted quarters, the model wants quarters */
  function clock(time,notes){const B=time&&time.beats&&time.beats.length>=2?time.beats:null,P=60000/((time&&time.bpm)||80),k=time&&time.sig==="6/8"?1.5:1;
    const toQ=t=>{let q;if(!B)q=t/P;else if(t<=B[0])q=(t-B[0])/(B[1]-B[0]);else{let lo=0,hi=B.length-1;if(t>=B[hi])q=hi+(t-B[hi])/(B[hi]-B[hi-1]);else{while(hi-lo>1){const m=(lo+hi)>>1;if(B[m]<=t)lo=m;else hi=m}q=lo+(t-B[lo])/(B[hi]-B[lo])}}return q*k};
    const toMs=q=>{q/=k;if(!B)return q*P;const n=B.length-1,i=Math.max(0,Math.min(n-1,Math.floor(q)));return B[i]+(q-i)*(B[i+1]-B[i])};
    const q0=Math.min(0,...notes.map(n=>toQ(n.t))),off=Math.ceil(-q0);return{toQ:t=>toQ(t)+off,toMs:q=>toMs(q-off)}}
  /* piano roll: 88 keys × 12 frames a beat, a key on from its press to its release (as BACHI's own reader builds it) */
  function roll(notes,toQ){const ev=notes.map(n=>[n.midi,toQ(n.t),toQ(n.t+Math.max(1,n.dur||0))]).filter(e=>e[0]>=21&&e[0]<=108);if(!ev.length)return null;
    const T=Math.ceil(Math.max(...ev.map(e=>e[2]))*RES),r=new Float32Array(T*88);for(const[m,a,b]of ev){const s=Math.max(0,Math.floor(a*RES)),e=Math.min(T,Math.ceil(b*RES));for(let f=s;f<e;f++)r[f*88+m-21]=1}return{r,T}}
  async function labels(notes,time){const s=await session(),ort=window.ort,c=clock(time,notes),pr=roll(notes,c.toQ);if(!pr)return{c,L:[]};const R=[],Q=[],Bs=[];
    const wins=[];for(let i=0;i<pr.T;i+=SEG){const x=new Float32Array(SEG*88),L=Math.min(SEG,pr.T-i);x.set(pr.r.subarray(i*88,(i+L)*88));wins.push({x,L})}
    for(let i=0;i<wins.length;i+=BATCH)for(const o of await runBatch(s,ort,wins.slice(i,i+BATCH))){R.push(...o.R);Q.push(...o.Q);Bs.push(...o.B)}
    const n=Math.ceil(pr.T/LABEL);return{c,L:Array.from({length:n},(_,k)=>[Number(R[k]),Number(Q[k]),Number(Bs[k])])}}
  /* chords: runs of the same root, quality and bass, as {t, e (ms), rootPc, bassPc, quality, name, words} */
  async function analyse(notes,time){const ns=(notes||[]).filter(n=>n&&n.midi!=null);if(ns.length<2)return{v:V,chords:[]};const t0=performance.now(),{c,L}=await labels(ns,time),out=[];
    L.forEach((l,k)=>{const x=out[out.length-1];if(x&&x.k===l.join())return x.e=k+1;out.push({k:l.join(),a:k,e:k+1,l})});
    const end=Math.max(...ns.map(n=>n.t+(n.dur||0)));
    const chords=out.map(x=>{const[r,q,b]=x.l,rp=RPC[r],bp=RPC[b],qs=QUAL[q];if(rp==null||qs==="N"||qs==="PAD")return null;
      const name=SHARP[rp]+QSYM[qs]+(bp!=null&&bp!==rp?"/"+SHARP[bp]:"");
      return{t:Math.round(c.toMs(x.a/2)),e:Math.round(Math.min(end,c.toMs(x.e/2))),rootPc:rp,bassPc:bp,quality:qs,name,words:SHARP[rp]+" "+QWORD[qs]+(bp!=null&&bp!==rp?", "+SHARP[bp]+" in the bass":"")}}).filter(x=>x&&x.e>x.t);
    return{v:V,chords,ms:Math.round(performance.now()-t0)}}
  const bachi={V,analyse,session,warm,get device(){return ep},get state(){return state},get error(){return err},get model(){return modelName()},modelUrl:null,modelBytes:null,wasmPaths:null,_roll:roll,_clock:clock,QUAL,ROOTS};
  window.bachi=bachi})();
