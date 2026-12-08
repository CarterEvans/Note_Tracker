/* Known figures (renamed from Carter created patterns, 2026-12-08): play a figure on the piano, see exactly which keys were pressed (per hand), then name it
   and save it into the pattern library (patternLib.mine). Saved patterns are offered in Sight reading under their own
   family and are spotted in Free play and Jazz improv like the library's own.

   How a played figure becomes a pattern code (see the top of patternlib.js):
   - notes struck within 50 ms of each other count as played together, written [ ]
   - each note is counted from the chosen root, at or below the lowest note; plain numbers follow the chosen key, so
     the figure fits whichever chord it is used on, and notes outside the key get b or # from the root's major scale
   - the rhythm is read against the BPM box, one length per step, the last step from how long its keys were held
   - Metronome (Carter, 2026-12-08): clicks at the BPM box (accent on 1); while it runs the tempo is not guessed, and each
     step's start is placed on the click grid (to a twelfth of a beat) before the lengths are read */
const myPatterns=(()=>{
  const PL=window.patternLib,M=PL.mine,$$=id=>document.getElementById("mp-"+id);
  const PC=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"],nm=n=>PC[n%12]+(Math.floor(n/12)-1);
  const KEYS=[];for(let f=-6;f<=6;f++){const t=((f*7)%12+12)%12;KEYS.push({f,name:PC[t]+" major"})}
  const GAP=50,CHORD_MAX=150,NEW_TAKE=3000;
  let take=[],held=new Map(),last=0,hearing=null,keyTouched=false,bpmOver=0,groupTouched=false;
  /* one save card per hand (r, l) or for the whole take (a); each remembers which of its boxes you changed by hand */
  const CARDS={r:"right",l:"left",a:"all"},fresh=()=>({name:false,root:false,code:false,desc:false,hand:false,use:false,rhy:false,rcode:false});let touched={r:fresh(),l:fresh(),a:fresh()};

  /* ---- the page ---- */
  const page=document.createElement("div");page.id="mypatpage";page.hidden=true;
  page.innerHTML=`<style>#mypatpage{max-width:1100px;margin:0 auto}#mypatpage[hidden],#mypatpage [hidden]{display:none!important}#mypatpage .chips{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-height:38px;justify-content:flex-start}
#mypatpage .step{border:1px solid #555;border-radius:8px;padding:4px 8px;background:#1d2029;cursor:pointer}#mypatpage .step.off{opacity:.35;text-decoration:line-through}#mypatpage .step small{display:block;color:#9fc3ff}
#mypatpage .hkey{border:1px solid #555;border-radius:6px;padding:1px 6px;cursor:pointer;background:#1d2029}#mypatpage .hkey b{color:#9fc3ff}#mypatpage .hkey.lh b{color:#ffb86b}
#mypatpage .hrow{display:grid;grid-template-columns:90px 1fr;gap:8px;align-items:center;text-align:left;border-bottom:1px solid #333;padding:6px 0}
#mypatpage fieldset{text-align:left;border:1px solid #444;border-radius:10px;margin:10px 0}#mypatpage label{display:inline-block;margin:4px 12px 4px 0;line-height:2}#mypatpage input[type=text],#mypatpage input[type=number],#mypatpage select{font:inherit;padding:4px}
#mypatpage .mpcode{width:16em;font-family:ui-monospace,monospace}#mypatpage .mpcard{border:1px solid #3a3f4d;border-radius:8px;padding:6px 10px;margin:8px 0}#mp-msg{min-height:22px;color:#9fc3ff}#mp-msg.bad{color:#ffb020}#mp-list td{vertical-align:middle}#mp-list code{white-space:nowrap}</style>
<button class="back" id="mp-back">‹ Home</button><h2>Known figures</h2>
<p>Play a figure on the piano. Every key you press shows up below, split into hands (for chords, by how far apart the keys are). Click a step to leave it out. Both hands are saved as separate patterns from the same take (untick a hand to save only the other). Then name it and save it. Saved patterns appear in Sight reading under <b>Known figures</b> and are spotted while you play in Free play.</p>
<div id="mp-take"></div>
<div><button id="mp-clear">Start over</button><button id="mp-hear">🔊 Hear it</button>
<label><input type="checkbox" id="mp-auto" checked> Start a new take when I play after a 3 second pause</label>
<label>Hands <select id="mp-split"><option value="gap">chords split by how far apart the keys are</option><option value="60">split at middle C</option><option value="0">one hand only (no split)</option></select></label><label id="mp-reachBox">One hand reaches <select id="mp-reach"><option value="12">an octave</option><option value="13">a 9th (minor)</option><option value="14">a 9th</option><option value="16">a 10th</option></select></label></div>
<div id="mypatPiano"></div>
<fieldset><legend>Save as patterns</legend>
<label>Name for both hands (optional) <input type="text" id="mp-name" maxlength="160" placeholder="each hand can have its own name below"></label>
<label>Group (optional) <input type="text" id="mp-group" maxlength="40" list="mp-groups" placeholder="e.g. Left hand grooves"></label><datalist id="mp-groups"></datalist><br>
<label><input type="checkbox" id="mp-exact" checked> Same intervals in every key</label> <label id="mp-keyBox">Key <select id="mp-key">${KEYS.map(k=>`<option value="${k.f}">${k.name}</option>`).join("")}</select></label>
<label><input type="checkbox" id="mp-detect" checked> Find the tempo from my playing</label> <label>BPM <input type="number" id="mp-bpm" min="30" max="240" value="80" style="width:5em"></label> <small id="mp-bpmNote"></small>
<label title="A click at the BPM while you play, so the rhythm is read against the beat"><input type="checkbox" id="mp-metro"> Metronome</label> <label id="mp-beatsBox">Beats in a bar <select id="mp-beats"><option>2</option><option>3</option><option selected>4</option><option value="6">6 (6/8, click on each eighth)</option></select></label>
<div class="mpcards">${Object.entries({r:"Right hand",l:"Left hand",a:"Everything"}).map(([k,t])=>`<div class="mpcard" id="mp-${k}-card"><label><input type="checkbox" id="mp-${k}-use" checked> <b>Save the ${t.toLowerCase()} part</b></label> <span id="mp-${k}-steps"></span><br>
<label>Name <input type="text" id="mp-${k}-name" maxlength="160" style="width:26em" placeholder="filled in from the chords"></label><br>
<label>Root <select id="mp-${k}-root">${PC.map((p,i)=>`<option value="${i}">${p}</option>`).join("")}</select></label>
<label>Code <input type="text" id="mp-${k}-code" class="mpcode" spellcheck="false"></label> <span id="mp-${k}-codeNote"></span><br>
<label>Description <input type="text" id="mp-${k}-desc" maxlength="120" style="width:22em" placeholder="filled in from the chord and inversion"></label>
<label>Played by <select id="mp-${k}-hand"><option value="right">right hand</option><option value="left">left hand</option><option value="any">either hand</option></select></label><br>
<label>Rhythm <input type="text" id="mp-${k}-rcode" class="mpcode" spellcheck="false" placeholder="e.g. q e e"></label> <span id="mp-${k}-rhy"></span> <label><input type="checkbox" id="mp-${k}-saveRhy" checked> Save its rhythm too</label><div id="mp-${k}-sheet"></div></div>`).join("")}</div>
<button id="mp-save" class="big">Save</button><div id="mp-msg"></div>
<small>Pattern code: numbers count from the root (1 root, 3 third, 5 fifth, 8 the root an octave up), [ ] are notes played together, ' raises a note an octave. With “Same intervals in every key” ticked, the pattern is moved as a whole to any key or chord: same inversion, same distances between the keys you pressed (C E G becomes D F# A on D). Unticked, plain numbers follow the key instead (on D in C major, 1 3 5 becomes D F A) and only b and # stay fixed. You can edit the code before saving.</small></fieldset>
<h3>Your patterns</h3><details id="mp-syncBox" style="text-align:left;margin:6px 0"><summary>☁ Same patterns in every browser: <span id="mp-syncState"></span></summary>
<p><small>Type the same sync code in each browser you play in (piano computer, laptop, phone) and your saved patterns and rhythms stay the same in all of them. Keep the code to yourself: anyone with it can see and change the library.</small></p>
<label>Sync code <input type="text" id="mp-syncCode" spellcheck="false" autocomplete="off" style="width:22em;font-family:ui-monospace,monospace"></label>
<button id="mp-syncUse">Use this code</button><button id="mp-syncNew">Make a new code</button><button id="mp-syncOff">Stop syncing here</button><button id="mp-syncNow">Sync now</button><div id="mp-syncMsg"></div></details><div class="tabs" id="mp-logTabs"><button data-log="notes">Note patterns</button><button data-log="rhythms">Rhythm patterns</button><button data-log="both">Notes + rhythm</button></div><label>🔊 plays them in <select id="mp-hearKey">${PC.map((p,i)=>`<option value="${i}">${p} major</option>`).join("")}</select></label><div><button id="mp-renameAll" title="Name every recorded chord progression the way we decided: the progression as the group, each chord with its type, inversion and figure as the name">Rename all in the progression style</button> <button id="mp-renameUndo" hidden>Undo the rename</button> <small id="mp-renameMsg"></small></div><div id="mp-list"></div>`;
  document.body.insertBefore(page,document.getElementById("saveBox"));
  $$("back").onclick=()=>go("home");

  /* ---- metronome: clicks scheduled ahead on the performance clock, so they line up with the note times ---- */
  const MET={ac:null,t0:0,n:0,timer:0};
  const metroOn=()=>$$("metro").checked&&!page.hidden;
  const beatMs=()=>60000/Math.min(240,Math.max(30,+$$("bpm").value||80));
  function metroStart(){metroStop();if(!metroOn())return;
    try{MET.ac=MET.ac||new (window.AudioContext||window.webkitAudioContext)();MET.ac.resume()}catch(e){MET.ac=null}
    MET.t0=performance.now()+150;MET.n=0;metroTick();MET.timer=setInterval(metroTick,50)}
  function metroTick(){if(!metroOn()){metroStop();return}const q=beatMs(),B=+$$("beats").value||4;
    while(MET.t0+MET.n*q<performance.now()+200){if(typeof clickAt==="function")try{clickAt(MET.ac,MET.t0+MET.n*q,MET.n%B===0)}catch(e){}MET.n++}}
  function metroStop(){clearInterval(MET.timer);MET.timer=0}
  /* a time placed on the click grid (a twelfth of a beat), or left as played when the metronome is off */
  const onGrid=t=>{if(!MET.timer)return t;const q=beatMs()/12;return MET.t0+Math.round((t-MET.t0)/q)*q};

  /* ---- plays of your saved figures (Carter, 2026-12-08): when a take's hand plays a saved figure's exact intervals,
     the play is counted, and with the metronome on each note's distance from the nearest sixteenth or triplet eighth of
     the click is kept. localStorage "kfPlays": id → [{d, bpm, offs:[ms per step], mean}], newest 50 per figure ---- */
  const PLAYS="kfPlays",plays=()=>{try{return JSON.parse(localStorage.getItem(PLAYS)||"{}")}catch(e){return{}}};
  const shape=st=>{const lo=Math.min(...st.flatMap(s=>s.map(m=>m)));return st.map(s=>[...new Set(s)].sort((a,b)=>a-b).map(m=>m-lo).join(".")).join(" ")};
  function savedShape(p){if(!p.played||!p.played.length)return null;const out=[];let t=-1e9,t0=-1e9;
    for(const[m,at]of p.played){if(at-t<GAP&&at-t0<CHORD_MAX&&out.length)out[out.length-1].push(m);else{out.push([m]);t0=at}t=at}return shape(out)}
  function offOf(t){if(!MET.timer)return null;const q=beatMs(),x=t-MET.t0,near=g=>{const k=Math.round(x/g);return x-k*g},a=near(q/4),b=near(q/3);return Math.round(Math.abs(a)<=Math.abs(b)?a:b)}
  function logTake(){const on=take.filter(x=>x.on);if(on.length<3)return;let ps;try{ps=parts()}catch(e){return}
    const all=M.list().notes,P=plays();let hit=false;
    for(const p of ps){if(p.steps.length<2)continue;const sh=shape(p.steps.map(s=>s.notes.map(x=>x.midi)));
      for(const f of all){if(f.hand&&f.hand!=="any"&&p.hand!=="any"&&f.hand!==p.hand)continue;if(savedShape(f)!==sh)continue;
        const offs=MET.timer?p.steps.map(s=>s.off??offOf(s.t)):null,mean=offs?Math.round(offs.reduce((a,b)=>a+b,0)/offs.length):null;
        (P[f.id]=P[f.id]||[]).push({d:Date.now(),bpm:MET.timer?Math.round(60000/beatMs()):null,offs,mean});P[f.id]=P[f.id].slice(-50);hit=true}}
    if(hit)try{localStorage.setItem(PLAYS,JSON.stringify(P))}catch(e){}}
  /* what you see beside a saved figure: how often you played it, and how far off the click you usually are per BPM */
  function playsText(id){const l=plays()[id];if(!l||!l.length)return"";const by={};for(const x of l)if(x.bpm&&x.mean!=null)(by[x.bpm]=by[x.bpm]||[]).push(x.mean);
    const tm=Object.entries(by).map(([b,v])=>{const m=Math.round(v.reduce((a,c)=>a+c,0)/v.length);return(Math.abs(m)<10?"on the beat":Math.abs(m)+" ms "+(m>0?"late":"early"))+" at "+b+" BPM"});
    return"played "+l.length+" time"+(l.length>1?"s":"")+" here"+(tm.length?" · usually "+tm.join(", "):"")}

  /* ---- capturing ---- */
  function play(n,v){
    if(hearing)return;const t=typeof noteTime==="function"?noteTime():performance.now();
    if($$("auto").checked&&take.length&&!held.size&&t-last>NEW_TAKE)reset(false);
    const x={midi:n,v,t,end:null,on:true};take.push(x);held.set(n,x);last=t;
    /* every take is read like a piece on Home (Carter, 2026-12-08): chords, figures, tempo and pattern stats, kept as a
       piece marked "Known figures" (src "mypat"); it stays out of Discovered and habits */
    if(PL.hear)try{PL.hear(n,"mypat",{bpm:+$$("bpm").value||80,beats:MET.timer?(+$$("beats").value===6?6:+$$("beats").value):undefined,metro:!!MET.timer,grid:MET.timer?MET.t0:null},v)}catch(e){}
    draw();
  }
  function off(n){const x=held.get(n);if(!x)return;x.end=performance.now();held.delete(n);last=Math.max(last,x.end);draw()}
  function reset(redraw=true){logTake();take=[];held.clear();keyTouched=false;groupTouched=false;touched={r:fresh(),l:fresh(),a:fresh()};if(redraw)draw()}

  /* the take split into hands: each a list of steps, a step being the keys struck together */
  const split=()=>$$("split").value;
  function steps(notes){const out=[];
    /* a key joins the chord when it goes down within 50 ms of the chord's last key (and within 150 ms of its first),
       so a chord rolled a little from the bass up stays one chord */
    for(const x of [...notes].sort((a,b)=>a.t-b.t)){const s=out[out.length-1];if(s&&x.t-s.last<GAP&&x.t-s.t<CHORD_MAX){s.notes.push(x);s.last=x.t}else out.push({t:x.t,last:x.t,notes:[x]})}
    out.forEach(s=>s.notes.sort((a,b)=>a.midi-b.midi));return out}
  /* which hand played each key, from how far apart the keys of a chord are (Carter, 2026-12-04; chords only for now).
     A chord wider than one hand can reach is split at its widest gap where both halves fit in a hand (the widest gap
     overall if none does). A chord that fits in one hand goes to the hand that last played nearest to it, or by middle C
     before either hand has played a chord. Single notes are split at middle C. Marks each note's x.h as "r" or "l". */
  /* which hand played each key, from how far apart the keys of a chord are (patternLib.hands); marks x.h "r" or "l" */
  function handsByGap(notes,reach){const st=steps(notes),H=PL.hands(st.map(s=>s.notes.map(x=>x.midi)),reach);st.forEach((s,i)=>s.notes.forEach((x,k)=>x.h=H[i][k]))}
  function parts(){
    const S=split(),on=take.filter(x=>x.on);
    /* one hand only: the keys still get a staff (treble or bass) by how far apart they are, for the notation */
    if(S==="0"){handsByGap(on,12);return[{id:"all",name:"Everything",hand:"any",steps:steps(on)}]}
    if(S==="gap")handsByGap(on,+$$("reach").value);else on.forEach(x=>x.h=x.midi>=60?"r":"l");
    /* a key you moved to the other hand by clicking it under "Order pressed" stays there (the guess can't always tell,
       such as one bottom note taken by the left hand under a right-hand chord that fits in one hand) */
    on.forEach(x=>{if(x.hSet)x.h=x.hSet});
    return[{id:"right",name:"Right hand",hand:"right",steps:steps(on.filter(x=>x.h==="r"))},{id:"left",name:"Left hand",hand:"left",steps:steps(on.filter(x=>x.h==="l"))}];
  }

  /* ---- turning the played keys into a code ---- */
  const MAJ=[0,2,4,5,7,9,11];
  /* one played note as a code token, or null when this key can't write it. Plain numbers follow the key (from the
     root's place in it, or the root's major scale when the root isn't in the key); b and # count from the root's major scale */
  function degree(m,R,fifths){
    const d=m-R,sc=PL.scaleOf(fifths),i=sc.findIndex(x=>x%12===R%12),c=[];
    for(let k=0;k<7;k++)c.push([k,"",i>=0?sc[(i+k)%7]+12*Math.floor((i+k)/7)-sc[i]:MAJ[k]]);
    const acc=[];for(let k=0;k<7;k++){acc.push([k,"b",MAJ[k]-1]);acc.push([k,"#",MAJ[k]+1])}
    /* flats read more easily, except the raised fourth */
    acc.sort((x,y)=>(x[2]===6?(x[1]==="#"?-1:1):x[1]==="b"?-1:1)-(y[2]===6?(y[1]==="#"?-1:1):y[1]==="b"?-1:1));
    const hit=[...c,...acc].find(([k,a,v])=>((d-v)%12+12)%12===0);if(!hit)return null;
    const[k,a,v]=hit,o=(d-v)/12;let num=k+1,marks="";
    /* notes above the first octave are marked with ' (3' = the third an octave up), except the root, written 8 */
    if(o>=1){if(k===0){num=8;marks="'".repeat(o-1)}else marks="'".repeat(o)}else if(o<0)marks=",".repeat(-o);
    return a+num+marks;
  }
  const rootOf=(p,pc)=>{const lo=Math.min(...p.steps.flatMap(s=>s.notes.map(x=>x.midi)));return lo-((lo-pc)%12+12)%12};
  /* the code for a part from root pitch class pc in a key, or null when some note can't be written in that key */
  function codeFor(p,pc,fifths){
    if(!p.steps.length)return"";const R=rootOf(p,pc);let ok=true;
    const code=p.steps.map(s=>{const t=[...new Set(s.notes.map(x=>x.midi))].map(m=>{const d=degree(m,R,fifths);if(d===null)ok=false;return d});return t.length>1?"["+t.join(" ")+"]":t[0]}).join(" ");
    return ok?code:null;
  }
  /* the root's own major key, where plain numbers are the major scale from the root (exact patterns are written in it) */
  const rootKey=pc=>{const f=PL.fifthsOf(pc);return KEYS.some(x=>x.f===f)?f:f-12*Math.sign(f)};
  /* the chord root the keys most likely spell: the note with a third and a fifth (or a seventh) above it among the notes
     played, so an inversion such as E G C keeps C as its root and is written 3 5 8. Ties go to the lowest note */
  function guessRoot(ms){
    const pcs=new Set(ms.map(m=>m%12)),lo=Math.min(...ms);let best=lo%12,bs=-1;
    for(const r of[...new Set(ms.slice().sort((a,b)=>a-b).map(m=>m%12))]){const h=i=>pcs.has((r+i)%12);
      const s=(h(3)||h(4)?3:0)+(h(7)?3:h(6)||h(8)?1:0)+(h(10)||h(11)?1:0)+(r===lo%12?.5:0);if(s>bs){bs=s;best=r}}
    return best;
  }
  /* a description from the chords played, using Free play's chord namer (identify, inversion in note-tracker.html):
     each chord struck together is named with its inversion; a figure played one note at a time (a broken chord) is
     named from all its notes, its inversion from its lowest note */
  function describeChords(p){
    if(typeof identify!=="function"||typeof inversion!=="function"||!p.steps.length)return"";
    /* e.g. "C major, 1st inversion (E in the bass)" */
    const one=ms=>{const c=identify(ms),inv=inversion(ms);if(!c||c==="Unknown chord"||!inv)return"";
      const[nm,bass]=c.split("/"),full=/^[A-G][#b]?$/.test(nm)?nm+" major":nm;return full+", "+inv+(bass?" ("+bass+" in the bass)":"")};
    const blocks=[...new Set(p.steps.map(s=>s.notes.map(x=>x.midi)).filter(ms=>new Set(ms.map(m=>m%12)).size>=3).map(one).filter(Boolean))];
    if(blocks.length)return(blocks.length>1?"Chords: ":"Chord: ")+blocks.join("; ");
    const all=one(p.steps.flatMap(s=>s.notes.map(x=>x.midi)));
    return all?"Broken chord: "+all:"";
  }
  const INV={"root position":"Root","1st inversion":"1st","2nd inversion":"2nd","3rd inversion":"3rd","9th in the bass":"9th"};
  /* chord types in Carter's words ("minor 7th dom 7th major 7th minor 7th"; a triad says triad and its type), from Free play's chord-name suffixes */
  const KIND={"":"major triad",m:"minor triad",dim:"diminished triad",aug:"augmented triad",sus2:"sus2",sus4:"sus4","7":"dom 7th",maj7:"major 7th",m7:"minor 7th","m7♭5":"half-dim 7th",dim7:"dim 7th","6":"major 6th",m6:"minor 6th",add9:"major add9",madd9:"minor add9",add4:"major add4",madd4:"minor add4","6add9":"major 6/9","m6add9":"minor 6/9","add9(no5)":"major add9 (no 5th)","madd9(no5)":"minor add9 (no 5th)","9":"dom 9th",maj9:"major 9th",m9:"minor 9th"};
  const TONE={0:"Root",1:"b2nd",2:"2nd",3:"3rd",4:"3rd",5:"4th",6:"b5th",7:"5th",8:"#5th",9:"6th",10:"7th",11:"7th"};
  /* names in Carter's format for a right-hand chord progression (Carter, 2026-12-04):
     "<left hand>, <triad|7th|…|mixed> <Roman numerals> > <each chord: type + inversion>", e.g.
     "Octave root in base, triad ii V I > minor triad 2nd, major triad 1st, major triad Root".
     A chord can be struck together (block) or spread over a measure as an arpeggio, broken chord, Alberti figure…:
     those still name the progression, with the figure as the chord's format ("triad I IV V, arpeggio up > …";
     a figure that changes from chord to chord is written after each chord). Right hand only for now. */
  const LOWER=/^(minor|diminished|half-dim|dim )/;
  function numeral(root,tonic,kind){
    const d=(root-tonic+12)%12,DEG={0:"I",1:"bII",2:"II",3:"bIII",4:"III",5:"IV",6:"#IV",7:"V",8:"bVI",9:"VI",10:"bVII",11:"VII"}[d];
    const lo=LOWER.test(kind),n=lo?DEG.replace(/[IV]+/,m=>m.toLowerCase()):DEG;
    return n+(/^diminished|^dim /.test(kind)?"°":/^half-dim/.test(kind)?"ø":/^augmented/.test(kind)?"+":"")}
  /* how a chord's notes are laid out in time */
  function format(st){
    if(st.length===1)return"block";
    const m=st.map(s=>s.notes.map(x=>x.midi));if(m.some(x=>x.length>1))return"broken chord";
    const n=m.map(x=>x[0]),up=n.every((x,i)=>!i||x>n[i-1]),down=n.every((x,i)=>!i||x<n[i-1]);
    if(up)return"arpeggio up";if(down)return"arpeggio down";
    const top=n.indexOf(Math.max(...n));if(top>0&&top<n.length-1&&n.slice(0,top+1).every((x,i)=>!i||x>n[i-1])&&n.slice(top).every((x,i)=>!i||x<n[top+i-1]))return"arpeggio up and down";
    /* Alberti: low, high, middle, high (and repeats) */
    if(n.length%4===0&&n.every((x,i)=>x===n[i%4])&&n[0]<n[2]&&n[2]<n[1]&&n[1]===n[3])return"Alberti";
    return"broken chord";
  }
  function autoName(ps){
    if(typeof identify!=="function")return{};
    const R=ps.find(p=>p.id==="right")||ps.find(p=>p.id==="all"),L=ps.find(p=>p.id==="left");
    if(!R||!R.steps.length)return{};
    const Ls=L?L.steps:[];
    /* the left-hand step sounding with a right-hand chord: struck with it, or struck before it and still held then */
    const lhAt=t=>{let x=null;for(const s of Ls)if(Math.abs(s.t-t)<=CHORD_MAX||(s.t<t&&s.notes.some(n=>(n.end??Infinity)>t+CHORD_MAX)))x=s;return x};
    const name=(st)=>{const ms=st.flatMap(s=>s.notes.map(x=>x.midi));if(new Set(ms.map(m=>m%12)).size<3)return null;
      /* the chord is named with the left hand's bass under it (C E G A over an A is A minor 7th, not C 6th);
         the inversion is how the right hand's own lowest note sits in that chord */
      const l=Ls.length?lhAt(st[0].t):null,lo=l?Math.min(...l.notes.map(x=>x.midi)):null;
      let c=lo!==null?identify([lo,...ms]):"";if(!c||c==="Unknown chord"||c.includes("/"))c=identify(ms);
      if(!c||c==="Unknown chord")return null;
      const nm=c.split("/")[0],r=nm.match(/^[A-G][♯♭]?/)[0],kind=KIND[nm.slice(r.length)],root=N.indexOf(r);
      const d=(Math.min(...ms)-root+120)%12,inv=d===0?"Root":d<=2?"9th":d<=4?"1st":d===5?"4th":d<=8?"2nd":"3rd";
      /* three neighbouring notes (C D Eb) played one at a time are a scale run, not an add9 chord without its 5th */
      const fmt=format(st);if(/no 5th/.test(kind)&&fmt!=="block")return null;
      return kind&&root>=0?{t:st[0].t,inv,kind,root,fmt,ms,pcs:new Set(ms.map(m=>m%12)).size}:null};
    /* the chords: keys struck together that make a chord are one; notes in between are read a measure at a time
       (4 beats at the BPM, from your first note), then half a measure, then a beat, until each part spells a chord */
    const beat=60000/(bpmOver||+$$("bpm").value||80),t0=R.steps[0].t,ch=[];let run=[];
    /* notes in between are cut into the fewest parts that each spell a chord; ties go to parts that start on a beat
       and to plain chords over add/sus/6th readings (so C E G C F A C is I then IV, not Cadd4 and a leftover) */
    /* a figure repeated the same length for each chord (4 notes a chord, 8 for an Alberti bar…) is cut there: the
       shortest equal length that spells a chord in every part. A chord whose figure takes two parts counts once */
    /* (only chords of up to 4 different notes: two triads in a row also spell a 9th chord). Of the lengths that work,
       the one giving the fewest chords wins, and the longer length on a tie, so a figure that goes up and back down
       is one chord, not two */
    const same=(x,y)=>x.root===y.root&&x.kind===y.kind;
    const even=st=>{const n=st.length;let best=null;for(let k=3;k<=Math.min(n,16);k++){if(n%k)continue;const out=[];
        for(let i=0;i<n;i+=k){const part=st.slice(i,i+k),c=new Set(part.flatMap(s=>s.notes.map(x=>x.midi%12))).size<=4&&name(part);if(!c){out.length=0;break}if(!(out.length&&same(out[out.length-1],c)))out.push(c)}
        if(out.length&&(!best||out.length<=best.length))best=out}return best};
    const split=st=>{const ev=even(st);if(ev)return ev;const n=st.length,best=[0],from=[0],got=[null];
      for(let j=1;j<=n;j++){best[j]=Infinity;
        for(let i=Math.max(0,j-24);i<j;i++){if(best[i]===Infinity)continue;const c=name(st.slice(i,j));if(!c)continue;
          const off=((st[i].t-t0)/(2*beat))%1,cost=best[i]+10+(/add|sus|6th|6\/9|no 5th/.test(c.kind)?4:0)+(/9th|6\/9|7th/.test(c.kind)&&j-i>4?8:0)+(c.pcs>4?15:0)+Math.min(off,1-off)*2;
          if(cost<best[j]){best[j]=cost;from[j]=i;got[j]=c}}}
      if(best[n]===Infinity)return[null];const out=[];for(let j=n;j>0;j=from[j])out.unshift(got[j]);return out};
    const flush=()=>{if(run.length)ch.push(...split(run));run=[]};
    for(const s of R.steps){if(new Set(s.notes.map(x=>x.midi%12)).size>=3&&name([s])){flush();ch.push(name([s]))}else run.push(s)}flush();
    if(!ch.length||ch.some(c=>!c))return{};
    /* the left hand under them */
    let bass="",prefix="";
    if(Ls.length){
      const at=t=>{let c=ch[0];for(const x of ch)if(x.t<=t+CHORD_MAX)c=x;return c};
      const bs=Ls.map(s=>{const ms=[...new Set(s.notes.map(x=>x.midi))],pcs=new Set(ms.map(m=>m%12));
        return{oct:ms.length===2&&pcs.size===1,one:pcs.size===1,tone:TONE[(ms[0]-at(s.t).root+120)%12]}});
      if(bs.every(b=>b.one)){
        const same=bs.every(b=>b.tone===bs[0].tone),k=bs.every(b=>b.oct)?"Octave ":bs.some(b=>b.oct)?"Octave/single ":"";
        bass=same?k+bs[0].tone+" in base"+(bs.length>=ch.length?" all":""):(k?k+"in base ":"In base ")+bs.map(b=>b.tone).join(", ");
        bass=bass.charAt(0).toUpperCase()+bass.slice(1);
        /* Carter's own wording in the right-hand name: "Octave root in base" */
        prefix=(same?k+bs[0].tone.toLowerCase()+" in base":bass.replace(/(Root|\d\w\w)/g,x=>x.toLowerCase())).replace(/^./,x=>x.toUpperCase())+", ";
      }
    }
    /* chord type group and Roman numerals in the key the notes fit best */
    const grp=k=>/triad$/.test(k)?"triad":/7th$/.test(k)?"7th":/9th$/.test(k)?"9th":/6th$|6\/9$/.test(k)?"6th":/add/.test(k)?"add":/sus/.test(k)?"sus":"other";
    const gs=new Set(ch.map(c=>grp(c.kind))),group=gs.size===1?[...gs][0]:"mixed";
    const all=[...ch.flatMap(c=>c.ms),...Ls.flatMap(s=>s.notes.map(x=>x.midi))],f=guessKey(all),tonic=((f*7)%12+12)%12;
    const nums=ch.map(c=>numeral(c.root,tonic,c.kind)).join(" ");
    /* Carter (from a real take): the progression ("triad I IV V I") is the group, and the name lists each chord with
       its figure after it ("major triad Root arpeggio up, …"; nothing after a block chord) */
    const chords=ch.map(c=>c.kind+" "+c.inv+(c.fmt==="block"?"":" "+c.fmt)).join(", ");
    const r=prefix+chords;
    /* one chord, not a progression: its group is the chord's name (Carter), e.g. "major triad" */
    const prog=ch.length>1;
    /* and its name is how it was played: the inversion and the figure ("1st arpeggio up", "Root block") */
    /* the description, chord by chord with its letter name: "D minor triad, 2nd inversion; G major triad, 1st inversion (arpeggio up)" */
    const INVW={Root:"root position","1st":"1st inversion","2nd":"2nd inversion","3rd":"3rd inversion","9th":"9th in the bass","4th":"4th in the bass"};
    const d=(prog?"Chords: ":"Chord: ")+ch.map(c=>PC[c.root]+" "+c.kind+", "+INVW[c.inv]+(c.fmt==="block"?"":" ("+c.fmt+")")).join("; ");
    if(!prog){const one=prefix+ch[0].inv+" "+ch[0].fmt;return{r:one,l:bass,a:one,g:ch[0].kind,prog,d}}
    return{r,l:bass,a:r,g:group+" "+nums,prog,d};
  }
  /* the key the notes fit best, preferring fewer sharps and flats */
  function guessKey(ms){let best=0,bs=-1;for(let f=-6;f<=6;f++){const sc=PL.scaleOf(f).map(x=>x%12),s=ms.filter(m=>sc.includes(m%12)).length*10-Math.abs(f);if(s>bs){bs=s;best=f}}return best}
  const TOK=[[8,"w"],[6,"h."],[4,"h"],[3,"q."],[2,"q"],[1.5,"e."],[4/3,"q3"],[1,"e"],[2/3,"e3"],[0.5,"s"]];
  /* the tempo you played at, from the gaps between the moments keys went down (both hands together): the eighth-note
     length that makes the gaps the simplest written lengths. Plain eighths, quarters, halves cost nothing extra,
     dotted values a little, sixteenths and triplets more, so the simplest reading wins; 60-140 BPM is preferred */
  const LENS=[[.5,.6],[2/3,.6],[1,0],[4/3,.6],[1.5,.3],[2,0],[3,.3],[4,0],[6,.3],[8,0]];
  function detectBpm(){
    const on=steps(take.filter(x=>x.on)).map(s=>s.t),gaps=[];for(let i=1;i<on.length;i++)if(on[i]-on[i-1]>60)gaps.push(on[i]-on[i-1]);
    if(gaps.length<2)return null;let best=null,bc=Infinity;
    for(let bpm=40;bpm<=200;bpm++){const u=30000/bpm;let c=0;
      for(const g of gaps){const x=g/u;let m=Infinity;for(const[v,w]of LENS)m=Math.min(m,Math.abs(x-v)/v*4+w);c+=m}
      c=c/gaps.length+(bpm<60?(60-bpm)/40:bpm>140?(bpm-140)/60:0);if(c<bc-1e-9){bc=c;best=bpm}}
    return best;
  }
  /* a rhythm code named after the library or your own rhythm it is, or repeats (longest first) */
  function identifyRhythm(code){
    const toks=code.split(" ");let hit=null;
    for(const r of PL.RHYTHMS){if(/r/.test(r.code))continue;const T=r.code.split(" ");if(toks.length%T.length||!toks.every((t,k)=>t===T[k%T.length]))continue;if(!hit||T.length>hit.code.split(" ").length)hit=r}
    return hit;
  }
  function rhythmFor(p){
    if(!p.steps.length)return null;const unit=30000/Math.min(240,Math.max(30,+$$("bpm").value||80));
    /* the last step has nothing after it, so it lasts as long as its keys were held, but at least as long as the step before */
    const lens=p.steps.map((s,k)=>{const nx=p.steps[k+1];if(nx)return(onGrid(nx.t)-onGrid(s.t))/unit;const end=Math.max(...s.notes.map(x=>x.end??performance.now())),held=(end-s.t)/unit*1.15;   /* keys are let go a little early, so the held time is stretched slightly */
      return k?Math.max(held,(s.t-p.steps[k-1].t)/unit):Math.max(.5,held)});
    const toks=lens.map((l,k)=>{const[v,t]=TOK.reduce((a,b)=>Math.abs(b[0]-l)<Math.abs(a[0]-l)?b:a);
      /* the last step only counts as long as it was held, so it is allowed to be rounded more loosely */
      return Math.abs(v-l)<=Math.max(.15,v*(k===lens.length-1?.35:.15))?t:"~"});
    return toks.join(" ");
  }

  /* ---- notation: the keys on a small grand staff, in the order played (chords stacked), like Free play's staff.
     groups: [[{midi, h:"r"|"l"}, …], …]; right-hand keys on the treble staff, left-hand keys on the bass staff ---- */
  const ACCS=["","♯","","♭","","","♯","","♭","","♭",""],stepOf=n=>(Math.floor(n/12)-1)*7+[0,0,1,2,2,3,3,4,5,5,6,6][n%12];
  function staffSVG(groups,{h=110}={}){
    if(!groups.length)return"";const W=70+groups.length*38,Y=(st,tr)=>(tr?110:170)-(st-(tr?30:18))*5,line=(y,x1,x2)=>`<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="#000"/>`;
    let o="",lo=60,hi=180;
    for(const tr of[true,false]){const b=tr?30:18;for(let i=0;i<5;i++)o+=line(Y(b+i*2,tr),4,W-4);
      o+=`<text x="8" y="${tr?Y(b,tr)+6:Y(b+4,tr)+12}" font-size="${tr?46:36}">${tr?"𝄞":"𝄢"}</text>`}
    o+=`<line x1="4" x2="4" y1="70" y2="170" stroke="#000"/><line x1="${W-4}" x2="${W-4}" y1="70" y2="170" stroke="#000"/>`;
    groups.forEach((g,i)=>{const cx=62+i*38;
      for(const tr of[true,false]){let prev=-99,shift=false,acc=0,ax=-99;const b=tr?30:18;
        for(const x of g.filter(x=>(x.h==="r")===tr).sort((a,c)=>a.midi-c.midi)){const n=x.midi,st=stepOf(n),y=Y(st,tr);shift=st-prev===1&&!shift;prev=st;const nx=cx+(shift?11:0);
          for(let l=b-2;l>=st;l-=2)o+=line(Y(l,tr),nx-9,nx+9);for(let l=b+10;l<=st;l+=2)o+=line(Y(l,tr),nx-9,nx+9);
          o+=`<ellipse cx="${nx}" cy="${y}" rx="6" ry="4.5" fill="#000" transform="rotate(-20 ${nx} ${y})"/>`;
          if(ACCS[n%12]){acc=st-ax<6?(acc+1)%3:0;ax=st;o+=`<text x="${cx-13-acc*8}" y="${y+5}" font-size="14" text-anchor="middle">${ACCS[n%12]}</text>`}
          lo=Math.min(lo,y-10);hi=Math.max(hi,y+10)}}});
    const vh=hi-lo+10;return`<svg class="mpstaff" viewBox="0 ${lo-5} ${W} ${vh}" height="${h}" width="${Math.round(W*h/vh)}" style="background:#fff;border-radius:6px;vertical-align:middle;max-width:100%" role="img" aria-label="notation">${o}</svg>`;
  }
  /* a saved pattern's notation: the keys as they were pressed, or (saved before that) its code from C */
  function savedGroups(p){
    if(p.played&&p.played.length){const out=[];let t=-1e9,t0=-1e9;for(const[m,at,,,h]of p.played){if(at-t<GAP&&at-t0<CHORD_MAX&&out.length)out[out.length-1].push({midi:m,h});else{out.push([{midi:m,h}]);t0=at}t=at}return out}
    const R=p.hand==="left"?48:60;return PL.midisOf(p.code,R,0,!!p.exact).map(g=>g.map(m=>({midi:m,h:p.hand==="left"?"l":p.hand==="right"?"r":m>=60?"r":"l"})));
  }

  /* ---- drawing ---- */
  const kOf=p=>p.id[0];   /* right → r, left → l, all → a */
  function draw(){
    if(page.hidden)return;
    const ps=parts(),offs=take.filter(x=>!x.on),order=take.filter(x=>x.on).sort((a,b)=>a.t-b.t);
    const rowOf=p=>`<div class="hrow"><b>${p.name}</b><div class="chips">${p.steps.length?p.steps.map(s=>`<span class="step" data-t="${s.t}" title="Click to leave this out">${s.notes.map(x=>nm(x.midi)).join(" + ")}<small title="how hard each key was struck (velocity)">${s.notes.map(x=>x.v).join("/")}</small></span>`).join(""):"<i>nothing yet</i>"}</div></div>`;
    /* the whole take on one grand staff: right hand on the treble, left hand on the bass, as played together */
    const sheet=order.length?`<div class="hrow"><b>Notation</b><div>${staffSVG(steps(order).map(st=>st.notes.map(x=>({midi:x.midi,h:x.h||(x.midi>=60?"r":"l")}))),{h:150})}</div></div>`:"";
    $$("take").innerHTML=(take.length?ps.map(rowOf).join("")+`<div class="hrow"><b>Order pressed</b><div class="chips" style="gap:2px 10px">${order.map((x,i)=>`<span class="hkey${x.h==="l"?" lh":""}" data-i="${take.indexOf(x)}" title="Played by the ${x.h==="l"?"left":"right"} hand. Click to move it to the other hand">${i+1}. ${nm(x.midi)} <b>${x.h==="l"?"L":"R"}</b></span>`).join("")}</div><small style="grid-column:2">Click a key to move it to the other hand.</small></div>`+sheet:"<p><i>Waiting for you to play…</i></p>")+(offs.length?`<div class="hrow"><b>Left out</b><div class="chips">${steps(offs).map(s=>`<span class="step off" data-t="${s.t}" title="Click to put it back">${s.notes.map(x=>nm(x.midi)).join(" + ")}</span>`).join("")}</div></div>`:"");
    if(split()!=="0")$$("take").querySelectorAll(".hkey").forEach(el=>el.onclick=()=>{const x=take[+el.dataset.i];if(!x)return;x.hSet=x.h==="l"?"r":"l";for(const k in touched)touched[k].code=false;draw()});
    $$("take").querySelectorAll(".step").forEach(el=>el.onclick=()=>{const t=+el.dataset.t,back=el.classList.contains("off");
      for(const s of steps(take.filter(x=>x.on===back)))if(s.t===t)s.notes.forEach(x=>x.on=!back);for(const k in touched)touched[k].code=false;draw()});
    const exact=$$("exact").checked;$$("keyBox").hidden=exact;
    const auto=autoName(ps);if(!groupTouched)$$("group").value=auto.g||"";
    if(!keyTouched&&order.length)$$("key").value=String(guessKey(order.map(x=>x.midi)));
    if(MET.timer)$$("bpmNote").textContent="metronome on: the rhythm is read against its clicks";
    else if($$("detect").checked){const b=detectBpm();if(b){$$("bpm").value=b;$$("bpmNote").textContent="found from your playing"}else $$("bpmNote").textContent="play a few more notes to find the tempo"}else $$("bpmNote").textContent="";
    for(const k in CARDS){const f=id=>$$(k+"-"+id),p=ps.find(x=>kOf(x)===k),T=touched[k];
      f("card").hidden=!p;if(!p)continue;const all=p.steps.flatMap(s=>s.notes.map(x=>x.midi));
      f("steps").textContent=p.steps.length?"("+p.steps.length+" steps)":"(nothing played)";
      if(!T.use)f("use").checked=!!p.steps.length;
      if(all.length){
        if(!T.name)f("name").value=auto[k]||"";
        if(!T.root)f("root").value=String(guessRoot(all));
        if(!T.code){const pc=+f("root").value;let c=codeFor(p,pc,exact?rootKey(pc):+$$("key").value);
          /* a note the key can't write (such as a major 2nd above a root whose 2nd is minor in the key): read this hand
             in the root's own major key, where every note can be written */
          if(c===null)c=codeFor(p,pc,rootKey(pc));f("code").value=c||""}
        if(!T.hand)f("hand").value=p.hand;
        if(!T.desc)f("desc").value=(k!=="l"&&auto.d)||describeChords(p);
      }else{if(!T.name)f("name").value="";if(!T.code)f("code").value="";if(!T.desc)f("desc").value=""}
      checkCode(k);
      if(!T.rcode)f("rcode").value=rhythmFor(p)||"";
      showRhythm(k,p);
      f("sheet").innerHTML=p.steps.length&&k!=="a"?staffSVG(p.steps.map(st=>st.notes.map(x=>({midi:x.midi,h:k==="l"?"l":"r"}))),{h:90}):"";}
  }
  /* the rhythm box: read from your playing until you type in it; checked and drawn as you type */
  function rhythmCode(k){const r=$$(k+"-rcode").value.trim().replace(/\s+/g," ");if(!r||r.includes("~"))return null;try{PL.parseRhythm(r);return r}catch(e){return null}}
  function showRhythm(k,p){
    const f=id=>$$(k+"-"+id),T=touched[k],raw=f("rcode").value.trim(),r=rhythmCode(k);let h="";
    if(!raw)h="<i>none yet</i>";
    else if(raw.includes("~"))h="<small>(~ is a length that doesn't match a written note at this BPM: type the right one in its place, or untick “Find the tempo” and type the BPM you played at)</small>";
    else if(!r){try{PL.parseRhythm(raw)}catch(e){h="<span class='warn'><small>"+esc(e.message)+". Use w h q e s, a dot for dotted, 3 for triplets, r for a rest.</small></span>"}}
    else{const idr=identifyRhythm(r),n=PL.parseRhythm(r).filter(x=>!x.rest).length,steps=p?p.steps.length:0;
      h=PL.rhythmSVG(r)+" <small>"+(idr?(idr.mine?"your rhythm ":"library rhythm ")+"“"+esc(idr.path.join(" › "))+"”"+(idr.code!==r?" (repeated)":""):"a new rhythm")+(steps&&n!==steps?" · "+n+" notes for "+steps+" steps (it "+(n<steps?"repeats":"is cut")+" to fit)":"")+"</small>"}
    f("rhy").innerHTML=h;f("saveRhy").disabled=!r;if(!r)f("saveRhy").checked=false;else if(!T.rhy)f("saveRhy").checked=true;
  }
  function checkCode(k){
    const c=$$(k+"-code").value.trim();let msg="";
    if(c){try{PL.parseNotes(c);const same=PL.NOTES.find(p=>p.code===c);if(same)msg="Same notes as "+esc(PL.name(same))+". You can still save it under your own name."}catch(e){msg="<span class='warn'>"+esc(e.message)+"</span>"}}
    $$(k+"-codeNote").innerHTML=msg?"<small>"+msg+"</small>":"";
  }
  /* three logs: note patterns on their own, rhythm patterns on their own, and the two together as played */
  let log="notes";
  function list(){
    const m=M.list(),groups=[...new Set(m.notes.map(p=>p.path.length>2?p.path[1]:"").filter(Boolean))];
    $$("groups").innerHTML=groups.map(g=>`<option value="${esc(g)}">`).join("");
    $$("logTabs").querySelectorAll("button").forEach(b=>b.classList.toggle("sel",b.dataset.log===log));
    const hand={right:"right",left:"left",any:"either"},btns=(p,hear)=>`${hear?`<button data-hear="${esc(p.id)}" data-how="${hear}" title="${p.pair?"Play both hands together":"Play it"}">🔊${p.pair?" both":""}</button>`:""}<button data-edit="${esc(p.id)}">Rename</button>${p.level===undefined?`<button data-desc="${esc(p.id)}">Describe</button>`:""}<button data-rhy="${esc(p.id)}">${p.level===undefined?(p.rhythm?"Edit rhythm":"Add rhythm"):"Edit rhythm"}</button>${p.level===undefined?`<button data-needs="${esc(p.id)}">${p.needs?"✓ Practiced":"⚑ Needs practice"}</button><button data-drill="${esc(p.id)}">Practice in Sight reading ›</button>`:""}<button data-del="${esc(p.id)}">Delete</button>`;
    const name=p=>(p.needs?"<b style='color:#ffb020'>⚑ Needs practice</b> ":"")+esc(p.path.slice(1).join(" › "))+(p.desc?"<br><small>"+esc(p.desc)+"</small>":"");
    let h="";
    /* right hand and left hand patterns are listed apart (Carter); two hands saved from one take still show what they
       were played with, and 🔊 both plays them together */
    const withOf=p=>{if(!p.pair)return"";const o=m.notes.filter(x=>x.pair===p.pair&&x.id!==p.id);return o.length?"<br><small>Played together with: "+o.map(x=>"“"+esc(x.path[x.path.length-1])+"” ("+(hand[x.hand]||x.hand)+" hand)").join(", ")+"</small>":""};
    const row=p=>`<tr><td>${name(p)}${withOf(p)}${p.played?"<br><small>Pressed: "+p.played.map(x=>nm(x[0])).join(" ")+"</small>":""}${playsText(p.id)?"<br><small class='kfPlays'>"+esc(playsText(p.id))+"</small>":""}${window.matrixTag?matrixTag.mineHTML(p):""}<br>${staffSVG(savedGroups(p),{h:80})}</td><td><code>${esc(p.code)}</code></td><td>${hand[p.hand]||p.hand}${p.exact?"<br><small>same intervals</small>":"<br><small>follows the key</small>"}</td><td>${btns(p,"notes")}</td></tr>`;
    if(log==="notes")h=m.notes.length?[["right","Right hand patterns"],["left","Left hand patterns"],["any","Either hand"]].map(([hd,t])=>{const l=m.notes.filter(p=>(p.hand||"any")===hd);return l.length?`<h4>${t}</h4><table><tr><th>Note pattern</th><th>Code</th><th>Hand</th><th></th></tr>${l.map(row).join("")}</table>`:""}).join(""):"<p><i>No note patterns saved yet.</i></p>";
    else if(log==="rhythms"){
      /* your own rhythms, and library rhythms your patterns were played in */
      const used=[...new Set(m.notes.map(p=>p.rhythmId).filter(Boolean))].map(id=>PL.rhythm(id)).filter(r=>r&&!r.mine);
      const rows=[...m.rhythms.map(r=>({r,own:true})),...used.map(r=>({r,own:false}))];
      h=rows.length?"<table><tr><th>Rhythm pattern</th><th>Rhythm</th><th>Used by</th><th></th></tr>"+rows.map(({r,own})=>`<tr><td>${esc(r.path.slice(own?1:0).join(" › "))}${own?"":"<br><small>library rhythm</small>"}</td><td>${PL.rhythmSVG(r.code,{h:24})} <code>${esc(r.code)}</code></td><td><small>${m.notes.filter(p=>p.rhythmId===r.id).map(p=>esc(p.path[p.path.length-1])).join("<br>")||"—"}</small></td><td>${own?btns(r):""}</td></tr>`).join("")+"</table>":"<p><i>No rhythm patterns yet. Save a pattern with “Save its rhythm too” ticked.</i></p>";
    }else{const l=m.notes.filter(p=>p.rhythm);
      h=l.length?"<table><tr><th>Notes + rhythm</th><th>Code @ rhythm</th><th>Hand</th><th></th></tr>"+l.map(p=>{const R=p.rhythmId&&PL.rhythm(p.rhythmId);return`<tr><td>${name(p)}<br>${staffSVG(savedGroups(p),{h:80})}</td><td><code>${esc(p.code)}</code> @ ${PL.rhythmSVG(p.rhythm,{h:24})} <code>${esc(p.rhythm)}</code>${R?"<br><small>rhythm: "+esc(R.path.slice(R.mine?1:0).join(" › "))+"</small>":""}${p.bpm?"<br><small>played at "+p.bpm+" BPM</small>":""}</td><td>${hand[p.hand]||p.hand}</td><td>${btns(p,"both")}</td></tr>`}).join("")+"</table>":"<p><i>No patterns saved with their rhythm yet.</i></p>"}
    $$("list").innerHTML="<div class='tw'>"+h+"</div>";
    const find=id=>m.notes.find(x=>x.id===id)||m.rhythms.find(x=>x.id===id);
    $$("list").querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{const p=find(b.dataset.del);if(p&&confirm("Delete “"+p.path[p.path.length-1]+"”? Its statistics stay in your history."))M.remove(p.id)});
    $$("list").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const p=find(b.dataset.edit);if(!p)return;const n=prompt("New name",p.path[p.path.length-1]);if(n&&n.trim())M.edit(p.id,{name:n.trim()})});
    $$("list").querySelectorAll("[data-needs]").forEach(b=>b.onclick=()=>{const p=find(b.dataset.needs);if(p)M.edit(p.id,{needs:!p.needs})});
    $$("list").querySelectorAll("[data-drill]").forEach(b=>b.onclick=()=>{if(window.sight&&sight.drill){go("sight");sight.drill(b.dataset.drill)}});
    $$("list").querySelectorAll("[data-desc]").forEach(b=>b.onclick=()=>{const p=find(b.dataset.desc);if(!p)return;const n=prompt("Description",p.desc||"");if(n!==null)M.edit(p.id,{desc:n.trim()})});
    /* a pattern's rhythm can be typed in later (it links to the matching rhythm, or a new one goes in the rhythm log);
       editing one of your rhythms changes it for every pattern that uses it */
    $$("list").querySelectorAll("[data-rhy]").forEach(b=>b.onclick=()=>{const p=find(b.dataset.rhy);if(!p)return;const isR=p.level!==undefined;
      let n=prompt(isR?"Rhythm (w h q e s, a dot for dotted, 3 for triplets, r for a rest)":"Rhythm for “"+p.path[p.path.length-1]+"” (w h q e s, . dotted, 3 triplet, r rest; empty to remove)",isR?p.code:p.rhythm||"");if(n===null)return;n=n.trim().replace(/\s+/g," ");
      if(n)try{PL.parseRhythm(n)}catch(e){alert(e.message);return}
      if(isR){if(n)M.edit(p.id,{code:n});return}
      if(!n){M.edit(p.id,{rhythm:""});return}
      const known=identifyRhythm(n),rid=known?known.id:(M.addRhythm({name:p.path[p.path.length-1],code:n,level:/[s3]/.test(n)?3:/\./.test(n)?2:1})||{}).id;M.edit(p.id,{rhythm:n,rhythmId:rid})});
    $$("list").querySelectorAll("[data-hear]").forEach(b=>b.onclick=()=>{const p=find(b.dataset.hear);if(p)hearSaved(p,b.dataset.how==="both")});
  }


  /* ---- renaming patterns saved before the progression style (Carter, 2026-12-04: "take all existing patterns and
     name them the way we decided on") ----
     Each recorded pattern is read again from the keys it kept (played), both hands of a pair together, and gets the
     progression as its group ("triad I IV V I") and its chords as its name; a left hand of a pair gets the bass name.
     Patterns that don't spell a chord progression, and measures saved from pieces, keep their names. The old names
     are kept so the rename can be undone. */
  const UNDO_KEY="myPatternsRenameUndo";
  function stepsFromPlayed(q){return steps((q.played||[]).map(([midi,at,held,v,h])=>({midi,t:at,end:at+held,v,h,on:true})))}
  function renameAll(dry){
    const all=M.list().notes,todo=[],seen=new Set();
    for(const p of all){if(seen.has(p.id)||p.src||!p.played||!p.played.length)continue;
      const grp=p.pair?all.filter(x=>x.pair===p.pair&&!x.src&&x.played&&x.played.length):[p];grp.forEach(x=>seen.add(x.id));
      const side=x=>x.hand==="left"?"left":x.hand==="right"?"right":"all";
      const ps=grp.map(x=>({id:side(x),steps:stepsFromPlayed(x)}));
      /* a left hand on its own is read for its chords, as there is no right hand over it */
      if(ps.length===1&&ps[0].id==="left")ps[0].id="all";
      bpmOver=+(grp.find(x=>x.bpm)||{}).bpm||80;let an={};try{an=autoName(ps)||{}}catch(e){}bpmOver=0;
      if(!an.r||!an.g)continue;
      for(const x of grp){const lh=side(x)==="left"&&ps.length>1,name=lh?an.l:an.r;if(!name)continue;
        /* the right hand's description is rewritten chord by chord too */
        const old=x.path.slice(1),desc=lh?undefined:an.d;
        if(old[old.length-1]===name&&(old.length>1?old[0]:"")===an.g&&(desc===undefined||x.desc===desc))continue;
        todo.push({id:x.id,name,group:an.g,old,desc,oldDesc:x.desc||""})}}
    if(dry)return todo;
    /* names stay unique within a group */
    const used=new Set(all.filter(x=>!todo.some(t=>t.id===x.id)).map(x=>x.path.slice(1).join("\u0001")));
    for(const t of todo){let n=t.name,i=2;while(used.has(t.group+"\u0001"+n))n=t.name+" "+(i++);used.add(t.group+"\u0001"+n);t.name=n}
    try{localStorage.setItem(UNDO_KEY,JSON.stringify(todo.map(t=>({id:t.id,old:t.old,oldDesc:t.oldDesc}))))}catch(e){}
    for(const t of todo)M.edit(t.id,{name:t.name,group:t.group,desc:t.desc});
    return todo;
  }
  function undoRename(){
    let u=[];try{u=JSON.parse(localStorage.getItem(UNDO_KEY)||"[]")}catch(e){}
    for(const{id,old,oldDesc}of u)M.edit(id,{name:old[old.length-1],group:old.length>1?old[0]:"",desc:oldDesc??undefined});
    try{localStorage.removeItem(UNDO_KEY)}catch(e){}return u.length;
  }
  function renameView(){let u=null;try{u=localStorage.getItem(UNDO_KEY)}catch(e){}$$("renameUndo").hidden=!u}

  /* ---- listening back ---- */
  function playTimeline(notes,len,msq){
    if(!window.learn||!learn.listen)return;stopHear();
    hearing=learn.listen({length:len,notes},{msq,noPedal:true,onEnd:()=>{hearing=null;$$("hear").textContent="🔊 Hear it"}});
    if(hearing)$$("hear").textContent="■ Stop";
  }
  function stopHear(){if(hearing){const h=hearing;hearing=null;h.stop()}$$("hear").textContent="🔊 Hear it"}
  /* what you played, as you played it (every key kept, both hands) */
  function hearTake(){
    if(hearing){stopHear();return}const kept=take.filter(x=>x.on);if(!kept.length)return;const t0=Math.min(...kept.map(x=>x.t));
    const notes=kept.map(x=>({midi:x.midi,at:x.t-t0,dur:Math.max(80,(x.end??performance.now())-x.t),m:0,rel:0,staff:x.h==="l"?2:1}));
    playTimeline(notes,Math.max(...notes.map(n=>n.at+n.dur))+200,1);
  }
  /* a saved pattern from C (middle C for the right hand, an octave lower for the left) in its rhythm, or quarters.
     Both hands saved from one take (same "pair") play together. */
  function hearSaved(p,withRhythm=true){
    const pc=+$$("hearKey").value,all=p.pair?M.list().notes.filter(x=>x.pair===p.pair):[p],notes=[];let end=0;
    for(const q of all){const R=(q.hand==="left"?48:60)+(pc>6?pc-12:pc),steps=PL.midisOf(q.code,R,rootKey(pc),!!q.exact),r=withRhythm&&q.rhythm?PL.parseRhythm(q.rhythm):null;let at=0,i=0,k=0;
      while(i<steps.length&&k<500){const L=r?r[k%r.length]:{len:2,rest:false},len=L.len/2;k++;
        if(!L.rest){steps[i].forEach(m=>notes.push({midi:m,at,dur:len,m:0,rel:at,staff:R>=60?1:2}));i++}at+=len}end=Math.max(end,at)}
    notes.sort((a,b)=>a.at-b.at);playTimeline(notes,end+.5,60000/((withRhythm&&p.bpm)||+$$("bpm").value||80));
  }


  /* ---- a measure from a piece saved as a pattern that needs practice (Learn mode's problem spotter) ----
     The measure's written notes become the steps, timed at the piece's tempo, so they are named exactly as if Carter
     had played them on this page: Carter's chord-progression name when the hand spells chords (autoName), its
     description, its code from the chord root (same intervals in every key) and its rhythm when it is a plain one.
     hand: "both" saves each hand that has notes (as a pair), "right"/"left" just that one. */
  const TOKS=[[8,"w"],[6,"h."],[4,"h"],[3,"q."],[2,"q"],[1.5,"e."],[4/3,"q3"],[1,"e"],[2/3,"e3"],[0.5,"s"]];
  function fromMeasure(score,mi,{hand="both",piece={}}={}){
    if(typeof buildTimeline!=="function")return{error:"The piece isn't loaded."};
    const tl=buildTimeline(score,{from:mi,to:mi,hand:"both"}),bpm=tl.base||score.tempo||80,msq=60000/bpm,end=tl.length;
    const side=h=>tl.notes.filter(n=>(n.staff>1?"left":"right")===h).map(n=>({midi:n.midi,t:n.at*msq,end:(n.at+n.dur)*msq,v:70,h:n.staff>1?"l":"r",on:true,at:n.at}));
    const ps=[["right","Right hand"],["left","Left hand"]].filter(([h])=>hand==="both"||hand===h).map(([h,nmH])=>({id:h,name:nmH,hand:h,steps:steps(side(h))})).filter(p=>p.steps.length);
    if(!ps.length)return{error:"Measure "+(mi+1)+" has no notes for that hand."};
    /* a left hand saved on its own is named like a right hand would be (its chords), as there is no right hand over it */
    bpmOver=bpm;let an={};try{an=autoName(ps.length===1&&ps[0].id==="left"?[{id:"all",steps:ps[0].steps}]:ps)||{}}catch(e){}bpmOver=0;
    const group=String(piece.name||"From my pieces").slice(0,60),pair=ps.length>1?"pair:"+Date.now().toString(36):undefined,out=[];
    const taken=n=>M.list().notes.some(y=>y.path[y.path.length-1]===n&&(y.path.length>2?y.path[1]:"")===group);
    for(const p of ps){
      /* the root is the chord the whole measure spells (both hands), so a melody counts from the harmony under it */
      const ms=p.steps.flatMap(s=>s.notes.map(x=>x.midi)),pc=guessRoot(tl.notes.map(n=>n.midi));
      let code=codeFor(p,pc,rootKey(pc));if(!code)code=codeFor(p,pc,guessKey(ms));if(!code)continue;
      /* rhythm: each step lasts until the next one (the last until the end of the measure), when every length is a plain one */
      const lens=p.steps.map((s,k)=>((k+1<p.steps.length?p.steps[k+1].notes[0].at:end)-s.notes[0].at)*2);
      const toks=lens.map(l=>{const t=TOKS.find(([v])=>Math.abs(v-l)<.02);return t?t[1]:null});
      const rhythm=toks.every(Boolean)?toks.join(" "):undefined;
      /* Carter's chord-progression name when the measure spells chords; otherwise the measure and hand */
      /* the group here is the piece, so the progression ("triad I IV V I") stays in front of the chords */
      let name=(p.id==="left"&&ps.length>1?an.l:an.r&&an.g?an.g+" > "+an.r:an.r)||"";name=name?name+" (m. "+(mi+1)+")":"Measure "+(mi+1)+" ("+p.name.toLowerCase()+")";
      if(taken(name)){let i=2;while(taken(name+" "+i))i++;name=name+" "+i}
      const notes=p.steps.flatMap(s=>s.notes),t0=notes[0].t;
      const desc=[describeChords(p),"from "+group+", measure "+(mi+1)].filter(Boolean).join(" · ");
      const saved=M.add({name,group,code,desc,hand:p.hand,rhythm,bpm:rhythm?bpm:undefined,exact:true,pair,needs:true,src:{piece:piece.id,name:piece.name,m:mi},
        played:notes.map(n=>[n.midi,Math.round(n.t-t0),Math.round(n.end-n.t),70,n.h])});
      if(saved)out.push(saved)}
    return out.length?{saved:out}:{error:"Couldn't save: browser storage is full or blocked."};
  }
  /* ---- saving ---- */
  /* every ticked hand is saved as its own pattern; two hands saved together share a "pair" id */
  function save(){
    const msg=(t,bad)=>{$$("msg").textContent=t;$$("msg").className=bad?"bad":""};
    const name=$$("name").value.trim(),group=$$("group").value.trim(),ps=parts();
    const todo=ps.map(p=>({p,k:kOf(p)})).filter(({p,k})=>$$(k+"-use").checked&&!$$(k+"-card").hidden).map(x=>({...x,code:$$(x.k+"-code").value.trim().replace(/\s+/g," ")})).filter(x=>x.code);
    if(!todo.length)return msg("Play something first (and tick a hand to save), or type a pattern code.",true);
    for(const x of todo)try{PL.parseNotes(x.code)}catch(e){return msg(CARDS[x.k]+" hand: "+e.message,true)}
    /* a hand's own name, or the name for both hands with the hand added when two are saved */
    const two=todo.length>1,taken=n=>M.list().notes.some(y=>y.path[y.path.length-1]===n&&(y.path.length>2?y.path[1]:"")===group);
    /* a name filled in from the chords that you already have (the same left hand under another progression) gets a number */
    const auto={};for(const x of todo)if(!touched[x.k].name){let n=$$(x.k+"-name").value.trim(),i=2;if(n&&taken(n)){while(taken(n+" "+i))i++;auto[x.k]=n+" "+i}}
    const nameOf=x=>auto[x.k]||$$(x.k+"-name").value.trim()||(name?(two?name+" ("+CARDS[x.k]+" hand)":name):"");
    for(const x of todo)if(!nameOf(x))return msg("Give the "+(x.k==="a"?"pattern":CARDS[x.k]+" hand")+" a name first.",true);
    for(const x of todo)if(M.list().notes.some(y=>y.path[y.path.length-1]===nameOf(x)&&(y.path.length>2?y.path[1]:"")===group))return msg("You already have a pattern called “"+nameOf(x)+"”"+(group?" in "+group:"")+". Pick another name.",true);
    const pair=two?"pair:"+Date.now().toString(36):undefined,done=[];
    for(const x of todo){const{p,k}=x,f=id=>$$(k+"-"+id),r=rhythmCode(k),withR=f("saveRhy").checked&&!!r;
      /* the keys exactly as pressed, in the order they went down: [MIDI, ms after the first key, ms held, velocity, hand] */
      const notes=p.steps.flatMap(s=>s.notes).sort((a,b)=>a.t-b.t||a.midi-b.midi),t0=notes.length?notes[0].t:0;
      const played=notes.map(n=>[n.midi,Math.round(n.t-t0),Math.round((n.end??performance.now())-n.t),n.v,n.h||(n.midi>=60?"r":"l")]);
      /* the rhythm goes in the rhythm log on its own (unless it already is one there or in the library) and the pattern
         links to it (a rhythm that repeats a known one links to that one), so notes, rhythm and the two together can each be looked at */
      let rid;if(withR){const known=identifyRhythm(r);rid=known?known.id:(M.addRhythm({name:nameOf(x),code:r,level:/[s3]/.test(r)?3:/\./.test(r)?2:1})||{}).id}
      const saved=M.add({name:nameOf(x),group,code:x.code,played,pair,desc:f("desc").value.trim(),hand:f("hand").value,rhythm:withR?r:undefined,rhythmId:rid,bpm:withR?+$$("bpm").value:undefined,exact:$$("exact").checked});
      if(!saved)return msg("Couldn't save: browser storage is full or blocked.",true);
      done.push("“"+nameOf(x)+"” as "+x.code)}
    msg("Saved "+done.join(" and ")+". Find "+(two?"them":"it")+" in Sight reading under Known figures.");
    $$("name").value="";
  }

  $$("clear").onclick=()=>{stopHear();reset();$$("msg").textContent=""};
  $$("hear").onclick=hearTake;
  $$("save").onclick=save;
  $$("split").onchange=$$("reach").onchange=()=>{for(const k in touched)touched[k].code=false;$$("reachBox").hidden=$$("split").value!=="gap";try{localStorage.setItem("mpHands",$$("split").value+"|"+$$("reach").value)}catch(e){}draw()};
  try{const [a,b]=(localStorage.getItem("mpHands")||"").split("|");if(a&&[...$$("split").options].some(o=>o.value===a))$$("split").value=a;if(b&&[...$$("reach").options].some(o=>o.value===b))$$("reach").value=b}catch(e){}
  $$("reachBox").hidden=$$("split").value!=="gap";
  for(const k in CARDS){const f=id=>$$(k+"-"+id),T=()=>touched[k];
    f("use").onchange=()=>T().use=true;f("rcode").oninput=()=>{T().rcode=true;showRhythm(k,parts().find(x=>kOf(x)===k))};f("saveRhy").onchange=()=>T().rhy=true;f("hand").onchange=()=>T().hand=true;f("desc").oninput=()=>T().desc=true;f("name").oninput=()=>T().name=!!f("name").value.trim();
    f("root").onchange=()=>{T().root=true;T().code=false;draw()};f("code").oninput=()=>{T().code=true;checkCode(k)}}
  $$("group").oninput=()=>groupTouched=!!$$("group").value.trim();
  $$("key").onchange=()=>{keyTouched=true;for(const k in touched)touched[k].code=false;draw()};
  $$("exact").onchange=()=>{for(const k in touched)touched[k].code=false;draw()};
  $$("bpm").oninput=()=>{$$("detect").checked=false;if(MET.timer)metroStart();draw()};$$("detect").onchange=draw;
  const saveMetro=()=>{try{localStorage.setItem("mpMetro",($$("metro").checked?1:0)+"|"+$$("beats").value)}catch(e){}};
  $$("metro").onchange=()=>{if($$("metro").checked){$$("detect").checked=false;metroStart()}else metroStop();$$("beatsBox").hidden=!$$("metro").checked;saveMetro();draw()};
  $$("beats").onchange=()=>{saveMetro();if(MET.timer)metroStart()};
  try{const[a,b]=(localStorage.getItem("mpMetro")||"").split("|");if(b)$$("beats").value=b;$$("metro").checked=a==="1"}catch(e){}$$("beatsBox").hidden=!$$("metro").checked;
  addEventListener("patternlib-change",list);
  /* sharing the library across browsers (pattern-sync.js) */
  const S=window.patternSync;
  function syncView(){if(!S){$$("syncBox").hidden=true;return}const st=S.status(),c=S.code();
    $$("syncState").textContent=c?(st.ok===false?"problem":"on"):"off";$$("syncMsg").textContent=st.msg;$$("syncMsg").className=st.ok===false?"warn":"";
    if(document.activeElement!==$$("syncCode"))$$("syncCode").value=c;$$("syncOff").hidden=$$("syncNow").hidden=!c}
  if(S){$$("syncUse").onclick=()=>{if(!S.use($$("syncCode").value)){$$("syncMsg").textContent="A sync code needs at least 12 characters.";return}syncView()};
    $$("syncNew").onclick=()=>{if(S.code()&&!confirm("Switch this browser to a new, empty shared library? Your patterns here are kept and copied into it."))return;S.use(S.newCode());syncView()};
    $$("syncOff").onclick=()=>{S.use("");syncView()};$$("syncNow").onclick=()=>S.sync();
    addEventListener("patternsync-status",syncView)}
  $$("renameAll").onclick=()=>{const t=renameAll(true);
    if(!t.length){$$("renameMsg").textContent="Nothing to rename: every recorded chord progression already has its progression name.";return}
    if(!confirm("Rename "+t.length+" pattern"+(t.length>1?"s":"")+"?\n\n"+t.slice(0,8).map(x=>"“"+x.old.join(" › ")+"” → "+x.group+" › "+x.name).join("\n")+(t.length>8?"\n…":"")+"\n\nYou can undo it."))return;
    const done=renameAll();$$("renameMsg").textContent="Renamed "+done.length+" pattern"+(done.length>1?"s":"")+".";renameView()};
  $$("renameUndo").onclick=()=>{const n=undoRename();$$("renameMsg").textContent="Put back the old names of "+n+" pattern"+(n===1?"":"s")+".";renameView()};
  renameView();
  $$("logTabs").onclick=e=>{const b=e.target.closest("button");if(b){log=b.dataset.log;list()}};

  function enter(){syncView();const b=document.getElementById("bpm");if(b&&+b.value)$$("bpm").value=b.value;if($$("metro").checked){$$("detect").checked=false;metroStart()}list();draw()}
  function leave(){logTake();stopHear();metroStop();held.clear()}
  return{play,off,enter,leave,reset,codeFor,degree,fromMeasure,staffSVG,logTake,plays,playsText,metro:()=>({on:!!MET.timer,t0:MET.t0,beat:beatMs()})};
})();
window.myPatterns=myPatterns;
