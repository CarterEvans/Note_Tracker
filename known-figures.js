/* ---- Known figures (Carter, spec doc "Known figures", decided 2026-12-08) ----
   "Carter created patterns" is now "Known figures". It holds:
     - the built-in pattern library, converted into the figure code (figures.js): the cell in semitones from its first note,
       the chord tone it starts on, and its chord reading (chord slots: Alberti = 0 2 1 2). Name, hand, styles and source are kept.
     - Carter's own recorded figures (as before, ids and statistics unchanged)
     - discovered patterns from your playing (figures.js, read after each piece), which sit beside them until named
   The library's rhythms are known rhythms, written as rhythm units (value @ place in the beat, as the matrix writes them).
   Sight reading leans toward the known figures you actually play (weight()).
   Until Carter has checked the translations, sight reading still writes figures from the old number code; the figure
   code is worked out from it (over a C major chord) and shown beside it. */
const knownFigures=(()=>{
  const PL=window.patternLib,F=()=>window.figures;
  const C_MAJ={root:0,tones:[0,4,7],degs:["1","3","5"]};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  /* ---------------- library code → figure code ---------------- */
  const cache=new Map();
  function figOf(p){if(!p||!p.code)return null;const k=p.id+"|"+p.code+"|"+!!p.exact;if(cache.has(k))return cache.get(k);let out=null;
    try{const G=PL.midisOf(p.code,60,0,!!p.exact).map(g=>[...g].sort((a,b)=>a-b)),main=g=>p.hand==="right"?g[g.length-1]:g[0],first=main(G[0]);
      const S=F()&&F().slotOf;const sl=m=>S?S(m,C_MAJ):null,base=sl(first);
      const chrom=G.map(g=>g.length>1?"["+g.map(m=>m-first).join(" ")+"]":String(g[0]-first)).join(" ");
      const txt=s=>s?String(s.slot-base.slot)+(s.off?(s.off>0?"+":"−")+Math.abs(s.off):""):"?";
      const start=base?(base.off?"("+(base.off>0?"+":"−")+Math.abs(base.off)+") ":"")+C_MAJ.degs[C_MAJ.tones.indexOf((((first-base.off)%12)+12)%12)]:null;
      out={chrom,start,slots:base?G.map(g=>txt(sl(main(g)))).join(" "):null,rootOff:((first%12)+12)%12,notes:G.length,span:Math.max(...G.flat())-Math.min(...G.flat())}}catch(e){out=null}
    cache.set(k,out);return out}
  const figText=f=>f?f.chrom+(f.slots?" (slots "+f.slots+(f.start?", from the "+f.start:"")+")":""):"";
  /* ---------------- library rhythm → rhythm units ---------------- */
  const VAL={8:"w",6:"h.",4:"h",3:"q.",2:"q",1.5:"e.",[4/3]:"q3",1:"e",[2/3]:"e3",.5:"s"};
  const PLACE=f=>{const six=[[0,"1"],[.25,"e"],[.5,"&"],[.75,"a"]],tri=[[0,"1"],[1/3,"la"],[2/3,"li"]],n=g=>g.reduce((a,x)=>Math.abs(x[0]-f)<Math.abs(a[0]-f)?x:a);const s=n(six),t=n(tri);return Math.abs(t[0]-f)+1e-6<Math.abs(s[0]-f)?t[1]:s[1]};
  function unitsOf(code){try{const R=PL.parseRhythm(code);let at=0;return R.map(x=>{const v=Object.entries(VAL).reduce((a,e)=>Math.abs(+e[0]-x.len)<Math.abs(+a[0]-x.len)?e:a)[1],pos=at/2;at+=x.len;return(x.rest?"r":"")+v+"@"+PLACE(pos%1)}).join(" ")}catch(e){return null}}
  /* ---------------- discovered in your playing ---------------- */
  /* every stretch from the kept pieces, grouped by hand + chord reading (or chromatic cell) + rhythm */
  function discovered(){const ps=window.matrixTag&&matrixTag.passages?matrixTag.passages():[],g=new Map();
    /* the same figure in two pieces = the same code on every reading (form, chord slots or cell, rhythm, hand): merged */
    /* takes recorded on the Known figures page are played on purpose, so they stay out of Discovered and habits */
    /* figures from written music (Music library, s "xml") are listed so you can name them, but only your own pieces make a habit */
    /* plus every Music library piece read in the background (matrixTag.scoreFigs), unless it's also open as a full piece */
    if(window.matrixTag&&matrixTag.scoreFigs){const have=new Set(ps.map(p=>p.id));for(const s of matrixTag.scoreFigs())if(!have.has(s.id))ps.push(s)}
    for(const p of ps){const f=p.figures;if(!f||p.s==="mypat")continue;const xml=p.s==="xml";const list=f.figs?f.figs.map(x=>({...x,h:x.hand})):["R","L"].flatMap(h=>(f[h]||[]).map(x=>({...x,h})));
      for(const x of list){const h=x.h,key=h+"|"+(x.form||"")+"|"+(x.cell.slots||x.cell.chrom)+"|"+x.cell.rhythm;
        const o=g.get(key)||{hand:h,cell:x.cell,form:x.form,name:x.name,known0:x.known,count:0,pieces:new Set(),scores:new Set(),last:0};o.count++;(xml?o.scores:o.pieces).add(xml?p.name||p.id:p.id);o.last=Math.max(o.last,p.d||0);g.set(key,o)}}
    const H=F()&&F().SET?F().SET.HABIT:3;
    return[...g.values()].map(o=>{const known=match(o),fm=F()&&F().familyOf?F().familyOf({name:o.name,form:o.form,cell:o.cell,known:known?{name:known.path.slice(-1)[0]}:o.known0}):{family:"",specific:"",label:""};
      return{...o,pieces:o.pieces.size,scores:[...o.scores],habit:o.pieces.size>=H,known,family:fm.family,specific:fm.specific,label:fm.label}}).sort((a,b)=>b.habit-a.habit||b.pieces-a.pieces||b.count-a.count)}
  /* the known figure a discovered cell is (same chord reading, a hand that fits), if any */
  /* same rules as matchCell (exact intervals, else the chord slots around the cycle, only plain chord tones, no block
     chords, 3+ notes): a melody fragment like "1+2" or a progression of block chords no longer matches loosely */
  function match(o){const m=matchCell(o.cell,o.hand);return m?PL.NOTES.find(p=>p.id===m.id)||null:null}
  /* the known figure a cycle of played notes is (figures.js): the exact intervals first (your own figures are kept exact), then
     the chord slots around the cycle. Indexed once, again after the library changes */
  let IDX=null;
  const canon=sl=>{const A=sl.split(" ");if(A.some(x=>!/^-?\d+$/.test(x)))return null;const out=[];for(let k=0;k<A.length;k++){const r=[...A.slice(k),...A.slice(0,k)].map(x=>parseInt(x,10)),m=r[0];out.push(r.map(y=>y-m).join(" "))}return out.sort()[0]};
  function index(){if(IDX)return IDX;IDX={chrom:new Map(),slots:new Map()};for(const p of PL.NOTES){const f=figOf(p);if(!f||f.notes<2)continue;const hs=p.hand==="any"?["R","L"]:[p.hand==="right"?"R":"L"];
      for(const h of hs){const k1=h+"|"+f.chrom;if(!IDX.chrom.has(k1)||p.mine)IDX.chrom.set(k1,p);if(f.slots&&!/\[/.test(f.chrom)){const c=canon(f.slots);if(c){const k2=h+"|"+c;if(!IDX.slots.has(k2)||p.mine)IDX.slots.set(k2,p)}}}}
    return IDX}
  function matchCell(cell,h){if(!cell)return null;const I=index();let p=I.chrom.get(h+"|"+cell.chrom);
    if(!p&&cell.slots&&!/\[/.test(cell.chrom)){const c=canon(cell.slots);if(c&&c.split(" ").length>=3)p=I.slots.get(h+"|"+c)}
    return p?{id:p.id,name:p.path[p.path.length-1],family:p.path[0]}:null}
  /* the same cell started at another point of its cycle still counts (0 2 1 2 = 1 2 0 2 shifted) */
  const rot=(a,b)=>{if(a===b)return true;const A=a.split(" "),B=b.split(" ");if(A.length!==B.length)return false;
    const n=x=>{const v=x.map(s=>parseInt(s,10));if(v.some(isNaN))return null;const m=v[0];return v.map(y=>y-m).join(" ")};
    for(let k=1;k<A.length;k++){const r=n([...A.slice(k),...A.slice(0,k)]);if(r&&r===n(B))return true}return false};
  /* how often you play a known figure (pieces it turned up in), for sight reading to lean toward */
  let playCache=null,playAt=0,playKey="";
  function played(){const key=String((localStorage.getItem("mxPassages")||"").length);if(playCache&&key===playKey&&Date.now()-playAt<30000)return playCache;playKey=key;const m=new Map();for(const d of discovered())if(d.known)m.set(d.known.id,(m.get(d.known.id)||0)+d.pieces);playCache=m;playAt=Date.now();return m}
  const weight=id=>1+Math.min(3,(played().get(id)||0)*.5);
  const playCount=id=>played().get(id)||0;
  /* ---------------- naming a discovered pattern: it becomes one of your known figures ---------------- */
  const DEG={0:"1",1:"b2",2:"2",3:"b3",4:"3",5:"4",6:"#4",7:"5",8:"b6",9:"6",10:"b7",11:"7"};
  const tok=s=>{const o=Math.floor(s/12),d=((s%12)+12)%12;return DEG[d]+(o>0?"'".repeat(o):o<0?",".repeat(-o):"")};
  function codeOf(cell){if(cell.rootOff==null)return null;const out=[];for(const m of cell.chrom.match(/\[[^\]]*\]|\S+/g)||[]){
      if(m[0]==="["){out.push("["+m.slice(1,-1).trim().split(/\s+/).map(x=>tok(cell.rootOff+(+x))).join(" ")+"]")}else out.push(tok(cell.rootOff+(+m)))}
    const code=out.join(" ");try{PL.parseNotes(code);return code}catch(e){return null}}
  function rhythmOf(cell){const r=cell.rhythm.split(" ").map(u=>u.split("@")[0].split("/")[0]);if(r.some(x=>!/^[whqes]\.?3?$/.test(x)))return null;const c=r.join(" ");try{PL.parseRhythm(c);return c}catch(e){return null}}
  function nameIt(d,name){const code=codeOf(d.cell);if(!code||!name)return null;const rhythm=rhythmOf(d.cell);
    return PL.mine.add({name,group:"Discovered",code,hand:d.hand==="R"?"right":"left",exact:true,...(rhythm?{rhythm}:{}),desc:"Found in your playing: "+figText(d.cell)})}
  /* ---------------- on the Known figures page ---------------- */
  function mount(){const page=document.getElementById("mypatpage");if(!page||document.getElementById("kf-box"))return;
    page.insertAdjacentHTML("beforeend",`<div id="kf-box" style="text-align:left;margin-top:14px"><h3>All known figures</h3>
<p style="color:#aaa;font-size:13px">Each figure in the figure code: the cell in semitones from its first note, its chord reading (chord slots) and the chord tone it starts on, worked out over a C major chord.</p>
<details id="kf-disc"><summary>🔎 Discovered in your playing (habits first: a figure in 3 or more pieces)</summary><div class="kfb"></div></details>
<details id="kf-lib"><summary>📚 Library figures</summary><div class="kfb"></div></details>
<details id="kf-rhy"><summary>🥁 Known rhythms</summary><div class="kfb"></div></details></div>`);
    const box=id=>document.querySelector("#"+id+" .kfb");
    document.getElementById("kf-disc").addEventListener("toggle",e=>{if(e.target.open)drawDisc()});
    document.getElementById("kf-lib").addEventListener("toggle",e=>{if(!e.target.open)return;const fams=[...new Set(PL.NOTES.filter(p=>!p.mine).map(p=>p.path[0]))];
      box("kf-lib").innerHTML=fams.map(f=>`<details style="margin-left:10px"><summary>${esc(f)} (${PL.NOTES.filter(p=>!p.mine&&p.path[0]===f).length})</summary>${PL.NOTES.filter(p=>!p.mine&&p.path[0]===f).map(p=>`<div style="margin:2px 0 2px 12px">${esc(p.path.slice(1).join(" › "))} · <code>${esc(figText(figOf(p)))}</code> · ${esc(p.hand==="any"?"either hand":p.hand+" hand")}${p.genres?" · "+esc(p.genres.join(", ")):""}${p.from?" · <small>"+esc(p.from)+"</small>":""}${p.rhythm?" · rhythm <code>"+esc(unitsOf(p.rhythm)||p.rhythm)+"</code>":""}</div>`).join("")}</details>`).join("")});
    document.getElementById("kf-rhy").addEventListener("toggle",e=>{if(!e.target.open)return;
      box("kf-rhy").innerHTML=PL.RHYTHMS.map(r=>`<div style="margin:2px 0 2px 12px">${esc(r.path.join(" › "))} · <code>${esc(unitsOf(r.code)||r.code)}</code>${r.genres?" · "+esc(r.genres.join(", ")):""}</div>`).join("")+"<p style='color:#aaa;font-size:12px'>Any figure can keep its usual rhythm or be crossed with any of these in Sight reading.</p>"});
    /* grouped by family, with how often each family and each specific figure in it was found */
    function drawDisc(){const D=discovered().slice(0,60),fams=[...new Set(D.map(d=>d.family))];
      const row=(d,i)=>`<div style="margin:3px 0 3px 12px">${d.hand==="R"?"RH":"LH"} · ${d.specific?"<b>"+esc(d.specific)+"</b> · ":""}${d.habit?'<b style="color:#ffd27a">habit</b> · ':""}${d.form?esc(d.form)+" · ":""}<code>${esc(figText(d.cell))}</code> · <code>${esc(d.cell.rhythm.replace(/\/\d+/g,""))}</code> · ${d.pieces?`in ${d.pieces} piece${d.pieces>1?"s":""}`:""}${d.scores&&d.scores.length?`${d.pieces?" · ":""}in written music: ${esc(d.scores.slice(0,3).join(", "))}${d.scores.length>3?" +"+(d.scores.length-3):""}`:""}${d.known?` · = <i>${esc(d.known.path.slice(-1)[0])}</i> (${esc(d.known.path[0])})`:codeOf(d.cell)?` <input type="text" data-kfn="${i}" placeholder="name it" maxlength="80" style="width:12em"> <button data-kfs="${i}">Save as a known figure</button>`:""}</div>`;
      box("kf-disc").innerHTML=D.length?fams.map(fm=>{const ds=D.map((d,i)=>[d,i]).filter(([d])=>d.family===fm),n=ds.reduce((s,[d])=>s+d.count,0),sp=new Map();for(const[d]of ds)if(d.specific)sp.set(d.specific,(sp.get(d.specific)||0)+d.count);
        return`<div class="kfFam" style="margin-top:6px"><b>${esc(fm||"Other")}</b> ×${n}${sp.size?" · of which "+[...sp].map(([k,c])=>esc(k)+" ×"+c).join(", "):""}</div>`+ds.map(([d,i])=>row(d,i)).join("")}).join("")
        :"<i>Nothing yet. Play a piece on Home (it's read 8 s after you stop), or use ↻ Re-read past playing there to read your older playing.</i>";
      box("kf-disc").querySelectorAll("[data-kfs]").forEach(b=>b.onclick=()=>{const d=D[+b.dataset.kfs],inp=box("kf-disc").querySelector(`[data-kfn="${b.dataset.kfs}"]`),nm=inp&&inp.value.trim();
        if(!nm){if(inp)inp.focus();return}const p=nameIt(d,nm);b.textContent=p?"Saved ✓":"Couldn't save";b.disabled=true;playCache=null})}
    addEventListener("patternlib-change",()=>{playCache=null;IDX=null;if(document.getElementById("kf-disc").open)drawDisc()})}
  addEventListener("patternlib-change",()=>{IDX=null});
  if(document.readyState==="loading")addEventListener("DOMContentLoaded",mount);else mount();
  return{figOf,figText,unitsOf,discovered,match,matchCell,weight,playCount,codeOf,nameIt};
})();
window.knownFigures=knownFigures;
