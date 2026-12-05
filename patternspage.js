/* Patterns page (Carter, 2026-12-05): opened from ☰ → ⚙ Settings → 🎼 Patterns. One tab per set of library patterns.
   "Chord progressions" lists the right-hand progressions worked out from theory (patternlib.js), grouped by
   progression ("triad ii V I"), each drawn on a staff in C with a button to hear it and one to practice it in
   Sight reading; a whole group can be practiced at once. "Other library patterns" lists the rest of the built-in
   library by family. Carter's own recorded patterns stay on the Carter created patterns page. */
const patternsPage=(()=>{
  const PL=window.patternLib,FAM="Chord progressions",$$=id=>document.getElementById("pl-"+id);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  const page=document.createElement("div");page.id="patlibpage";page.hidden=true;
  page.innerHTML=`<style>#patlibpage{max-width:1100px;margin:0 auto;text-align:left}#patlibpage[hidden],#patlibpage [hidden]{display:none!important}
#patlibpage details{border:1px solid #3a3f4d;border-radius:8px;margin:6px 0;padding:4px 10px}#patlibpage summary{cursor:pointer;font-weight:600;padding:4px 0}
#patlibpage .plrow{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;border-top:1px solid #333;padding:8px 0}#patlibpage .plrow:first-of-type{border-top:0}
#patlibpage .plname{flex:1 1 260px}#patlibpage .plname small{display:block;opacity:.75}#patlibpage code{font-family:ui-monospace,monospace;font-size:12px}
#patlibpage .plfilters label{margin-right:14px}#patlibpage table{border-collapse:collapse;width:100%}#patlibpage td,#patlibpage th{border-top:1px solid #333;padding:4px 6px;text-align:left}</style>
<h2>Patterns</h2>
<div class="tabs" id="pl-tabs"><button data-tab="prog" class="sel">Chord progressions</button><button data-tab="lib">Other library patterns</button></div>
<div id="pl-prog"><p>Common progressions in the right hand, in triads and 7th chords, from every inversion of the first chord: either each chord moves to its nearest inversion, or every chord keeps the same inversion. "(octave on top)" doubles the lowest note an octave up. Shown in C major; in Sight reading they move to the key you pick.</p>
<div class="plfilters"><label>Chords <select id="pl-size"><option value="">triads and 7ths</option><option value="triad">triads</option><option value="7th">7ths</option></select></label>
<label>Progression <select id="pl-which"><option value="">all</option></select></label>
<label><input type="checkbox" id="pl-oct" checked> show "octave on top" versions</label></div>
<div id="pl-list"></div></div>
<div id="pl-lib" hidden></div>`;
  document.body.insertBefore(page,document.getElementById("saveBox"));
  const progs=()=>PL.NOTES.filter(p=>p.path[0]===FAM);
  const groups=()=>[...new Set(progs().map(p=>p.path[1]))];
  /* "triad ii V I" → "ii V I" */
  const prog=g=>g.replace(/^\S+ /,"");
  {const seen=[...new Set(groups().map(prog))];$$("which").innerHTML+=seen.map(g=>`<option>${esc(g)}</option>`).join("")}
  /* the chords in C: the right hand from around middle C */
  const midis=p=>{const r=p.root||0;return PL.midisOf(p.code,60+r-(r>6?12:0),0,true)};
  const staff=p=>{try{return window.myPatterns&&myPatterns.staffSVG?myPatterns.staffSVG(midis(p).map(g=>g.map(m=>({midi:m,h:"r"}))),{h:70}):""}catch(e){return""}};
  let hearing=null;
  function hear(p,btn){
    if(hearing){const h=hearing;hearing=null;h.stop();document.querySelectorAll("#patlibpage [data-hear]").forEach(b=>b.textContent="🔊");if(h.btn===btn)return}
    if(!window.learn||!learn.listen)return;const ms=midis(p),len=800;
    const notes=ms.flatMap((g,i)=>g.map(m=>({midi:m,at:i*len,dur:len-60,m:0,rel:0,staff:1})));
    hearing=learn.listen({length:ms.length*len+200,notes},{msq:1,noPedal:true,onEnd:()=>{hearing=null;btn.textContent="🔊"}});
    if(hearing){hearing.btn=btn;btn.textContent="■"}
  }
  function drawProg(){
    const size=$$("size").value,which=$$("which").value,oct=$$("oct").checked;
    const gs=groups().filter(g=>(!size||g.startsWith(size+" "))&&(!which||prog(g)===which));
    $$("list").innerHTML=gs.map(g=>{const l=progs().filter(p=>p.path[1]===g&&(oct||!/\(octave on top\)$/.test(p.path[2])));
      return`<details${gs.length<=2?" open":""}><summary>${esc(g)} <small>(${l.length})</small></summary><button data-group="${esc(g)}">Practice the whole group in Sight reading ›</button>`+
        l.map(p=>`<div class="plrow"><div class="plname">${esc(p.path[2])}<small>${esc(p.desc||"")}</small><code>${esc(p.code)}</code></div>${staff(p)}<span><button data-hear="${esc(p.id)}" title="Hear it in C">🔊</button> <button data-drill="${esc(p.id)}">Practice ›</button></span></div>`).join("")+"</details>"}).join("")||"<p>None match.</p>";
  }
  function drawLib(){
    const fams=[...new Set(PL.NOTES.filter(p=>!p.mine&&p.path[0]!==FAM).map(p=>p.path[0]))];
    $$("lib").innerHTML="<p>The rest of the built-in pattern library. Your own recorded patterns are on the Carter created patterns page.</p>"+fams.map(f=>{const l=PL.NOTES.filter(p=>!p.mine&&p.path[0]===f);
      return`<details><summary>${esc(f)} <small>(${l.length})</small></summary><table><tr><th>Pattern</th><th>Code</th><th>Hand</th><th></th></tr>`+
        l.map(p=>`<tr><td>${esc(p.path.slice(1).join(" › ")||f)}${p.from?`<br><small>Heard in: ${esc(p.from)}</small>`:""}</td><td><code>${esc(p.code)}</code></td><td>${p.hand==="any"?"either":p.hand}</td><td><button data-drill="${esc(p.id)}">Practice ›</button></td></tr>`).join("")+"</table></details>"}).join("");
  }
  const practice=ids=>{if(window.sight&&sight.drill){go("sight");sight.drill(ids)}};
  page.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.tab){$$("tabs").querySelectorAll("button").forEach(x=>x.classList.toggle("sel",x===b));$$("prog").hidden=b.dataset.tab!=="prog";$$("lib").hidden=b.dataset.tab!=="lib";if(b.dataset.tab==="lib")drawLib()}
    else if(b.dataset.hear){const p=PL.note(b.dataset.hear);if(p)hear(p,b)}
    else if(b.dataset.drill)practice(b.dataset.drill);
    else if(b.dataset.group){const oct=$$("oct").checked;practice(progs().filter(p=>p.path[1]===b.dataset.group&&(oct||!/\(octave on top\)$/.test(p.path[2]))).map(p=>p.id))}});
  for(const k of["size","which","oct"])$$(k).onchange=drawProg;
  return{enter(){drawProg()}};
})();
window.patternsPage=patternsPage;
