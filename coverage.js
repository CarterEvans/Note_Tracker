/* Pattern matrix part 3: the coverage map (Statistics → 🗺 Matrix coverage).
   What you've covered on each axis of the pattern matrix (matrix.js), and on any two axes together:
   - Sight reading: every Pattern matrix try keeps its cell (opts.mx) and its accuracy.
   - My playing: every chord matrix-tag.js read from Free play / Jazz improv (localStorage mxPlayed, k:"chord") keeps its cell.
   Each value shows how often it came up and, for sight reading, the average accuracy; values never met are marked "not yet". */
const mxCoverage=(()=>{
  const view={src:"all",a:"chord",b:"inv"};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const played=()=>{try{const x=JSON.parse(localStorage.getItem("mxPlayed"));return Array.isArray(x)?x:[]}catch(e){return[]}};
  /* every item: {cell, acc (sight reading accuracy, or null for playing), src} */
  function items(data,src){const out=[];
    if(src!=="play")for(const a of(data&&data.sight)||[])if(a.opts&&a.opts.mx&&typeof a.accuracy==="number")out.push({cell:a.opts.mx,acc:a.accuracy,src:"sight"});
    if(src!=="sight")for(const r of played())if(r.k==="chord"&&r.cell)out.push({cell:r.cell,acc:null,src:"play"});
    return out}
  const sum=list=>{const s=list.filter(x=>x.acc!==null);return{n:list.length,sight:s.length,acc:s.length?Math.round(s.reduce((t,x)=>t+x.acc,0)/s.length):null,play:list.length-s.length}};
  /* colour: not yet (grey), sight read weak / fair / strong, or only played */
  const col=c=>!c.n?"#2a2a2a":c.acc===null?"#1f4e79":c.acc<70?"#7a2a2a":c.acc<90?"#7a5a1a":"#2a6a35";
  const cellText=c=>!c.n?"not yet":(c.sight?c.sight+"× "+c.acc+"%":"")+(c.sight&&c.play?" · ":"")+(c.play?c.play+" played":"");
  const axes=()=>window.patternMatrix?patternMatrix.AXES.map(a=>({...a,values:patternMatrix.values(a)})):[];
  /* the values an axis can take (the generator's list), plus anything heard that isn't on it */
  function valuesOf(ax,list){const vs=ax.values.map(v=>v[0]);for(const x of list){const v=x.cell[ax.id];if(v!==undefined&&v!==null&&!vs.includes(String(v)))vs.push(String(v))}return vs}
  const lab=(ax,v)=>{const x=ax.values.find(y=>y[0]===v);return x?x[1]:v};
  /* ---- part 4: the gap finder ----
     Looks at pairs of axes that matter together and suggests combinations to practise:
     weak (sight read twice or more, under 75%), next step (never met, but each value alone is going well),
     and new (never met, next to something you've done). Only combinations the generator can make are suggested. */
  const PAIRS=[["chord","inv"],["chord","fig"],["fig","rhy"],["inv","move"],["prog","key"],["fig","hand"],["chord","space"],["rhy","feel"],["prog","lead"],["chord","key"]];
  function makeable(cell){const P=window.patternMatrix;if(!P)return false;const al={};for(const k in cell)al[k]=[cell[k]];
    for(let t=0;t<30;t++){const c=P.draw(al);if(Object.keys(cell).every(k=>String(c[k])===String(cell[k]))&&P.fitsCell(c))return true}return false}
  function gaps(data,max=8){const AX=axes();if(!AX.length)return[];const list=items(data,"all"),byId=Object.fromEntries(AX.map(a=>[a.id,a])),out=[];
    const alone=(id,v)=>sum(list.filter(i=>String(i.cell[id])===v));
    for(const[a,b]of PAIRS){const A=byId[a],B=byId[b];if(!A||!B)continue;const cand=[];
      for(const[x]of A.values)for(const[y]of B.values){const c=sum(list.filter(i=>String(i.cell[a])===x&&String(i.cell[b])===y)),sa=alone(a,x),sb=alone(b,y);let sev=0,kind,why;
        if(c.sight>=2&&c.acc<75){sev=100-c.acc;kind="Weak";why=c.sight+" tries, "+c.acc+"% on average."}
        else if(!c.n&&sa.sight>=2&&sb.sight>=2&&sa.acc>=80&&sb.acc>=80){sev=40+(sa.acc+sb.acc)/20;kind="Next step";why="Never together, but "+lab(A,x)+" ("+sa.acc+"%) and "+lab(B,y)+" ("+sb.acc+"%) are going well on their own."}
        else if(!c.n&&(sa.n||sb.n)){sev=15+Math.min(10,(sa.n+sb.n)/4);kind="New";why="Not met yet; you've done "+(sa.n?lab(A,x):lab(B,y))+" in other combinations."}
        if(sev)cand.push({severity:sev,kind,title:A.name+": "+lab(A,x)+" × "+B.name+": "+lab(B,y),why,mx:{[a]:x,[b]:y}})}
      cand.sort((p,q)=>q.severity-p.severity);let n=0;for(const c of cand){if(n>=2)break;if(makeable(c.mx)){out.push(c);n++}}}
    return out.sort((p,q)=>q.severity-p.severity).slice(0,max)}
  /* sets Sight reading's Pattern matrix tab to that combination (the other axes keep your ticks) */
  function drill(g){if(typeof go==="function")go("sight");if(window.sight)sight.preset({opts:{cat:"matrix",mx:g.mx}})}
  function html(data){const AX=axes();if(!AX.length)return"<p>The pattern matrix isn't loaded.</p>";const list=items(data,view.src);
    let h="<div class='tabs'>"+[["all","Everything"],["sight","Sight reading"],["play","My playing"]].map(([k,t])=>`<button data-covsrc="${k}"${k===view.src?" class='sel'":""}>${t}</button>`).join("")+"</div>";
    h+="<p style='font-size:13px;color:#aaa'>Each box: sight reading tries × average accuracy, and chords read from your playing. "+
      "<span style='background:#2a6a35;padding:0 4px'>90%+</span> <span style='background:#7a5a1a;padding:0 4px'>70-89%</span> <span style='background:#7a2a2a;padding:0 4px'>under 70%</span> <span style='background:#1f4e79;padding:0 4px'>played only</span> <span style='background:#2a2a2a;padding:0 4px'>not yet</span></p>";
    if(!list.length)h+="<p>Nothing yet. Sight read with the Pattern matrix tab, or play in Free play, and it shows up here.</p>";
    else{const g=gaps(data,6);view.gaps=g;if(g.length)h+="<h3>🎯 Gaps to work on</h3>"+g.map((x,i)=>`<div class="card"><small>${x.kind}</small><br><b>${esc(x.title)}</b><br>${esc(x.why)}<br><button data-covgap="${i}">Drill it ›</button></div>`).join("")}
    /* two axes together */
    const opt=sel=>AX.map(a=>`<option value="${a.id}"${a.id===sel?" selected":""}>${esc(a.name)}</option>`).join("");
    const A=AX.find(a=>a.id===view.a)||AX[0],B=AX.find(a=>a.id===view.b)||AX[1];
    h+=`<h3>Two axes together</h3><p><select id="covA">${opt(A.id)}</select> × <select id="covB">${opt(B.id)}</select></p>`;
    if(A.id===B.id)h+="<p>Pick two different axes.</p>";else{const va=valuesOf(A,list),vb=valuesOf(B,list);let covered=0;
      h+="<div style='overflow-x:auto'><table class='covGrid' style='border-collapse:collapse;font-size:12px'><tr><th></th>"+vb.map(v=>"<th style='padding:2px 4px;font-weight:normal;color:#aaa'>"+esc(lab(B,v))+"</th>").join("")+"</tr>";
      for(const x of va){h+="<tr><th style='text-align:right;padding:2px 6px;font-weight:normal;color:#aaa;white-space:nowrap'>"+esc(lab(A,x))+"</th>";
        for(const y of vb){const c=sum(list.filter(i=>String(i.cell[A.id])===x&&String(i.cell[B.id])===y));if(c.n)covered++;
          h+=`<td title="${esc(lab(A,x)+" × "+lab(B,y)+": "+cellText(c))}" style="background:${col(c)};border:1px solid #111;padding:2px 4px;min-width:34px;text-align:center;color:#ddd">${c.n?(c.sight?c.acc+"%":"✓"):""}</td>`}
        h+="</tr>"}
      h+="</table></div><p style='font-size:13px'>"+covered+" of "+va.length*vb.length+" combinations met.</p>"}
    /* each axis on its own */
    h+="<h3>Each axis</h3>";
    for(const ax of AX){const vs=valuesOf(ax,list),cs=vs.map(v=>[v,sum(list.filter(i=>String(i.cell[ax.id])===v))]),met=cs.filter(([,c])=>c.n).length;
      h+=`<details${ax.id===A.id?" open":""}><summary>${esc(ax.name)}: ${met} of ${vs.length} met</summary><div style="display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 8px">`+
        cs.map(([v,c])=>`<span style="background:${col(c)};padding:2px 6px;border-radius:4px;font-size:12px">${esc(lab(ax,v))}: ${cellText(c)}</span>`).join("")+"</div></details>"}
    /* melody, figures and form heard in your playing (not matrix axes yet) */
    if(view.src!=="sight"){const P=played(),tally=(f)=>{const t={};for(const r of P)for(const k of f(r)||[])t[k]=(t[k]||0)+1;return Object.entries(t).sort((a,b)=>b[1]-a[1])};
      const T=window.matrixTag,fn=k=>T&&T.FIG_NAMES[k]||k,fo=k=>T&&T.FORM_NAMES[k]||k;
      const groups=[["Scales in your lines",r=>r.k==="line"&&r.scale?[r.scale.name.replace(/^\S+\s/,"")]:[]],["Figures",r=>r.figures?Object.keys(r.figures).map(fn):r.k==="chord"&&r.hands?Object.values(r.hands).flatMap(h=>Object.keys(h.figures||{}).map(fn)):[]],
        ["Dynamics",r=>r.dynamics?[r.dynamics.level+(r.dynamics.shape!=="steady"?" "+r.dynamics.shape:"")]:[]],["Touch",r=>r.articulation?[r.articulation.kind]:[]],
        ["Form and hands",r=>r.k==="form"?[...r.motifs.flatMap(m=>Object.keys(m.uses).map(fo)),...r.ostinato.map(o=>fo(o.kind)),...(r.progression?[fo(r.progression.kind)]:[]),...(r.between?[r.between.texture,r.between.imitation&&r.between.imitation.kind,r.between.motion].filter(Boolean).map(fo):[])]:[]]];
      const rows=groups.map(([t,f])=>[t,tally(f)]).filter(([,x])=>x.length);
      if(rows.length)h+="<h3>Also heard in your playing</h3>"+rows.map(([t,x])=>"<p style='font-size:13px'><b>"+esc(t)+":</b> "+x.slice(0,15).map(([k,n])=>esc(k)+" "+n).join(", ")+"</p>").join("")}
    return h}
  function bind(box,redraw){box.querySelectorAll("[data-covgap]").forEach(b=>b.onclick=()=>drill(view.gaps[+b.dataset.covgap]));box.querySelectorAll("[data-covsrc]").forEach(b=>b.onclick=()=>{view.src=b.dataset.covsrc;redraw()});
    const a=box.querySelector("#covA"),b=box.querySelector("#covB");if(a)a.onchange=()=>{view.a=a.value;redraw()};if(b)b.onchange=()=>{view.b=b.value;redraw()}}
  return{html,bind,items,view,gaps,drill};
})();
window.mxCoverage=mxCoverage;
