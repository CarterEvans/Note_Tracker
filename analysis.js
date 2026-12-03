/* Current level, and the sight-reading, song and interval breakdowns */
const analysis=(()=>{
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,pct=v=>v===null||v===undefined?"–":Math.round(v)+"%",ms=v=>v===null||v===undefined?"–":Math.round(v)+" ms";
  const NAMES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],noteName=m=>NAMES[m%12]+(Math.floor(m/12)-1);
  const groups=(list,key)=>{const g=new Map();for(const x of list){const k=key(x);if(k===undefined||k===null)continue;if(!g.has(k))g.set(k,[]);g.get(k).push(x)}return[...g]};
  const table=(head,rows)=>rows.length?"<div class='tw'><table><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr>"+rows.map(r=>"<tr>"+r.map(c=>"<td>"+c+"</td>").join("")+"</tr>").join("")+"</table></div>":"<p>Nothing matches yet.</p>";
  /* The tries that describe how you play now. If results clearly jumped or dropped (by "gap" points or more,
     with at least "min" tries since), everything before the change is left out. Oldest first in, newest kept. */
  function current(list,value,min=5,gap=20){
    let l=list;
    for(;;){let best=null;const v=l.map(value);
      for(let i=3;i<=l.length-min;i++){const d=Math.abs(avg(v.slice(i))-avg(v.slice(0,i))),w=d*Math.sqrt(i*(l.length-i)/l.length);if(d>=gap&&(!best||w>best.w))best={i,w}}
      if(!best)return l;l=l.slice(best.i)}
  }
  const level=(list,value,min,gap)=>current(list,value,min,gap).slice(-20);

  const rowsOf=a=>a.notes||[];
  /* hand measurements pooled over tries; each try keeps its own beats so hands-together isn't mixed between tries */
  const pool=(tries,keep=()=>true)=>metrics.of(tries.flatMap((a,i)=>rowsOf(a).filter(x=>keep(x,a)).map(x=>[x[0]+i*10000,...x.slice(1)])));
  const handRows=h=>[["Right",h.R],["Left",h.L],["Both",h.R&&h.L?h.B:null]].filter(x=>x[1]);
  const cells=x=>[x.n,pct(x.notes),ms(x.off),x.spread===null?"–":"±"+ms(x.spread)];
  const HEAD=["Notes written","Note accuracy","Timing accuracy","Consistency (spread)"];

  /* minutes into a sitting: a break of ten minutes or more starts a new one */
  function sitting(list){const m=new Map();let start=0,end=0;for(const a of[...list].sort((x,y)=>x.date-y.date)){const began=a.date-(a.seconds||0)*1000;if(began-end>600000)start=began;end=a.date;m.set(a,Math.max(0,(began-start)/60000))}return m}
  const range=r=>r?noteName(white(r[0]))+"–"+noteName(white(r[1])):"–",white=d=>12*(Math.floor(d/7)+1)+[0,2,4,5,7,9,11][d%7];
  const rangeOf=a=>{const o=a.opts;if(!o)return;return[o.hand!=="left"?"R "+range(o.right):"",o.hand!=="right"?"L "+range(o.left):""].filter(Boolean).join(", ")};
  const SIGHT=[["Hands",a=>({right:"right only",left:"left only",both:"both hands"})[a.hand]],["Key",a=>a.key],["Time signature",a=>a.opts&&a.opts.beats+"/4"],["Note range",rangeOf],["Jump setting",a=>a.opts&&String(a.opts.jump)],["Speed (BPM)",a=>a.bpm],["Look-first (s)",a=>a.look===undefined?undefined:String(a.look)]];
  /* distance from the previous written note in the same hand */
  function jumps(tries){const out=[];tries.forEach(a=>{const last=[null,null];[...rowsOf(a)].sort((x,y)=>x[0]-y[0]||x[6]-y[6]).forEach(x=>{const p=last[x[2]];if(p!==null){const d=Math.abs(x[1]-p);out.push({x,k:d===0?"0 repeat":d<=2?"1 step":d<=4?"2 third":d<=7?"3 fourth–fifth":d<=12?"4 sixth–octave":"5 over an octave"})}last[x[2]]=x[1]})});return out}
  const picked={};
  function sightPanel(box,list){
    const tries=list.filter(rowsOf).filter(a=>a.notes),when=sitting(list);
    const fields=[...SIGHT,["Minutes into sitting",a=>{const m=when.get(a);return m<5?"0–5":m<15?"5–15":m<30?"15–30":"30+"}]];
    const draw=()=>{
      const l=tries.filter(a=>fields.every(([n,g])=>!picked[n]||String(g(a))===picked[n]));
      const by=(title,key)=>{const g=groups(l,key).sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}));
        return g.length?"<h4>By "+title.toLowerCase()+"</h4>"+table([title,"Hand","Tries",...HEAD],g.flatMap(([k,a])=>handRows(pool(a)).map(([h,x])=>[k,h,a.length,...cells(x)]))):""};
      const byNote=(title,items)=>{const g=groups(items,i=>i.k).sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}));
        return g.length?"<h4>By "+title.toLowerCase()+"</h4>"+table([title,"Hand",...HEAD],g.flatMap(([k,a])=>handRows(metrics.of(a.map(i=>i.x))).filter(r=>r[0]!=="Both").map(([h,x])=>[String(k).replace(/^\d /,""),h,...cells(x)]))):""};
      const all=pool(l);
      box.querySelector(".out").innerHTML="<p><b>"+l.length+"</b> first reads match.</p>"+table(["Hand",...HEAD],all.B?handRows(all).map(([h,x])=>[h,...cells(x)]):[])+
        fields.map(([n,g])=>"<details><summary>By "+n.toLowerCase()+"</summary>"+by(n,g)+"</details>").join("")+
        "<details><summary>By jump length before the note</summary>"+byNote("Jump",jumps(l))+"</details><details><summary>By octave of the note</summary>"+byNote("Octave",l.flatMap(rowsOf).map(x=>({x,k:"C"+(Math.floor(x[1]/12)-1)+" octave"})))+"</details>";
    };
    box.innerHTML="<h4>Breakdown and filters</h4><div>"+fields.map(([n,g])=>{const v=[...new Set(tries.map(g).filter(x=>x!==undefined&&x!==null).map(String))].sort();if(picked[n]&&!v.includes(picked[n]))delete picked[n];return"<label>"+n+" <select data-f=\""+n+"\"><option value=''>any</option>"+v.map(x=>"<option"+(picked[n]===x?" selected":"")+">"+esc(x)+"</option>").join("")+"</select></label> "}).join("")+"</div><div class='out'></div><p><small>Look-first time is only known for reads made from today on.</small></p>";
    box.querySelectorAll("select").forEach(s=>s.onchange=()=>{picked[s.dataset.f]=s.value;draw()});draw();
  }

  /* share of a measure played correctly in one try */
  const mScore=(a,m,h)=>{const d=a.detail&&a.detail[m];if(!d)return null;let n=0,ok=0;for(const k of h?[h]:["R","L"])if(d[k]){n+=d[k][0];ok+=d[k][1]}return n?100*ok/n:null};
  const measuresIn=tries=>[...new Set(tries.flatMap(a=>Object.keys(a.detail||{}).map(Number)))].sort((a,b)=>a-b);
  function spots(tries,hand){return measuresIn(tries).map(m=>{const l=tries.filter(a=>mScore(a,m,hand)!==null),c=level(l,a=>mScore(a,m,hand));return{m,n:c.length,score:avg(c.map(a=>mScore(a,m,hand)))}}).filter(x=>x.n)}
  /* plain findings: neighbouring measures that hold at one speed and struggle at a faster one */
  function findings(tries){
    const found=[];
    for(const m of measuresIn(tries)){const by=groups(tries.filter(a=>mScore(a,m)!==null),a=>a.speed).map(([s,l])=>{const c=level(l,a=>mScore(a,m));return{s:+s,n:c.length,v:avg(c.map(a=>mScore(a,m)))}}).filter(x=>x.n>=2).sort((a,b)=>a.s-b.s);
      const hi=by.find(x=>x.v<75&&by.some(y=>y.s<x.s&&y.v>=85));if(hi){const lo=[...by].reverse().find(y=>y.s<hi.s&&y.v>=85);found.push({m,lo,hi})}}
    const out=[];for(const f of found){const p=out[out.length-1];if(p&&f.m===p.to+1&&f.lo.s===p.lo&&f.hi.s===p.hi){p.to=f.m;p.a.push(f.lo.v);p.b.push(f.hi.v)}else out.push({from:f.m,to:f.m,lo:f.lo.s,hi:f.hi.s,a:[f.lo.v],b:[f.hi.v]})}
    return out.map(o=>({from:o.from+1,to:o.to+1,lo:o.lo,hi:o.hi,text:(o.from===o.to?"Measure "+(o.from+1)+" holds":"Measures "+(o.from+1)+"–"+(o.to+1)+" hold")+" up at "+o.lo+"% speed ("+pct(avg(o.a))+") but "+(o.from===o.to?"struggles":"struggle")+" at "+o.hi+"% ("+pct(avg(o.b))+")."}));
  }
  const songPick={};
  function songPanel(box,tries){
    const nums=measuresIn(tries);if(!nums.length){box.innerHTML="";return}
    const p=songPick[tries[0].piece]||(songPick[tries[0].piece]={hand:"",from:nums[0]+1,to:nums[nums.length-1]+1,speed:""});
    const speeds=[...new Set(tries.map(a=>a.speed))].sort((a,b)=>a-b);
    const draw=()=>{
      const l=tries.filter(a=>(!p.hand||a.hand===p.hand)&&(!p.speed||a.speed===+p.speed)),inside=m=>m+1>=p.from&&m+1<=p.to;
      const h=pool(l,x=>inside(x[0])),sp=spots(l).filter(x=>inside(x.m)),good=sp.filter(x=>x.score>=90),bad=sp.filter(x=>x.score<75).sort((a,b)=>a.score-b.score),f=findings(l.filter(a=>!p.hand||a.hand===p.hand));
      box.querySelector(".out").innerHTML=(h.B?table(["Hand",...HEAD],handRows(h).map(([n,x])=>[n,...cells(x)])):"<p>No note detail for these tries.</p>")+
        (h.C?"<p>Hand congruency: "+h.C.gap+" ms apart on average, "+h.C.close+"% within 50 ms ("+h.C.n+" shared beats).</p>":"")+
        "<h4>Spots at your current level</h4><div>"+sp.map(x=>"<span title='"+x.n+" tries' style='display:inline-block;min-width:44px;margin:2px;padding:4px;border-radius:6px;text-align:center;color:#fff;background:"+(x.score>=90?"#1a7f4b":x.score>=75?"#8a6d1a":"#a83238")+"'>"+(x.m+1)+"<br><small>"+pct(x.score)+"</small></span>").join("")+"</div>"+
        "<p>🎯 Problem spots: "+(bad.length?bad.slice(0,6).map(x=>"measure "+(x.m+1)).join(", "):"none")+"<br>💪 Good spots: "+(good.length?good.length+" measure(s): "+good.slice(0,12).map(x=>x.m+1).join(", "):"none yet")+"</p>"+
        "<h4>Speed findings</h4>"+(f.length?"<ul>"+f.map(x=>"<li>"+x.text+"</li>").join("")+"</ul>":"<p><small>These appear once the same measures have been tried a couple of times at two different speeds, and the faster one is clearly worse.</small></p>");
    };
    box.innerHTML="<h4>By hand, measures and speed</h4><label>Hands tried <select data-k='hand'><option value=''>any</option>"+["both","right","left"].map(v=>"<option"+(p.hand===v?" selected":"")+">"+v+"</option>").join("")+"</select></label> <label>Measures <input data-k='from' type='number' min='1' value='"+p.from+"' style='width:70px'> to <input data-k='to' type='number' min='1' value='"+p.to+"' style='width:70px'></label> <label>Speed <select data-k='speed'><option value=''>any</option>"+speeds.map(v=>"<option value='"+v+"'"+(+p.speed===v?" selected":"")+">"+v+"%</option>").join("")+"</select></label><div class='out'></div>";
    box.querySelectorAll("[data-k]").forEach(e=>e.onchange=()=>{p[e.dataset.k]=e.value;draw()});draw();
  }

  /* every answered interval with where it was played: {name, ok, low, high, ms} */
  const answers=list=>list.flatMap(x=>(x.ivs||[]).map(v=>({name:v[0],ok:v[1]?1:0,low:v[2]!=null?Math.min(v[2],v[3]):null,high:v[2]!=null?Math.max(v[2],v[3]):null,ms:v[4],date:x.date,set:x.set})));
  function keyboard(stat){
    const black=m=>[1,3,6,8,10].includes(m%12),colour=m=>{const s=stat.get(m);return!s?null:s>=90?"#2fbf71":s>=70?"#e0b13c":"#e5484d"};
    let x=0,w="",b="";for(let m=21;m<=108;m++){const tip="<title>"+noteName(m)+(stat.has(m)?": "+pct(stat.get(m)):": not tried")+"</title>";
      if(black(m))b+="<rect x='"+(x-3.5)+"' y='0' width='7' height='38' fill='"+(colour(m)||"#222")+"' stroke='#000'>"+tip+"</rect>";else{w+="<rect x='"+x+"' y='0' width='10' height='62' fill='"+(colour(m)||"#eee")+"' stroke='#555'>"+tip+"</rect>"+(m%12===0?"<text x='"+(x+1)+"' y='73' font-size='7' fill='currentColor'>C"+(m/12-1)+"</text>":"");x+=10}}
    return"<div class='tw'><svg viewBox='0 0 520 76' style='width:100%;min-width:480px' role='img' aria-label='Accuracy by lower note of the interval'>"+w+b+"</svg></div>";
  }
  let pickedIv="";
  function intervalPanel(box,list){
    const a=answers(list),each=groups(a,x=>x.name);if(!each.length){box.innerHTML="";return}
    if(!each.some(e=>e[0]===pickedIv))pickedIv=each[0][0];
    const stats_=l=>{const c=level(l,x=>100*x.ok,8,30),t=c.filter(x=>x.ms!=null);return[l.length,pct(100*avg(c.map(x=>x.ok))),t.length?(avg(t.map(x=>x.ms))/1000).toFixed(1)+"s":"–"]};
    const draw=()=>{const l=a.filter(x=>x.name===pickedIv&&x.low!==null),places=groups(l,x=>x.low).sort((x,y)=>x[0]-y[0]);
      box.querySelector(".out").innerHTML=keyboard(new Map(places.map(([m,v])=>[+m,100*avg(level(v,x=>100*x.ok,8,30).map(x=>x.ok))])))+"<p><small>Keys are coloured by the lower note of the interval: green strong, yellow shaky, red weak.</small></p>"+table(["Placement","Asked","First try (current)","Time to answer"],places.map(([m,v])=>[noteName(+m)+" – "+noteName(v[v.length-1].high),...stats_(v)]))};
    box.innerHTML="<h4>Exact intervals</h4>"+table(["Interval","Asked","First try (current)","Time to answer"],each.map(([n,l])=>[n,...stats_(l)]))+"<h4>Where on the keyboard</h4><label>Interval <select>"+each.map(([n])=>"<option"+(n===pickedIv?" selected":"")+">"+esc(n)+"</option>").join("")+"</select></label><div class='out'></div><p><small>Placement and time per interval are only known for answers from today on.</small></p>";
    box.querySelector("select").onchange=e=>{pickedIv=e.target.value;draw()};draw();
  }
  return{current,level,sightPanel,songPanel,intervalPanel,findings,spots,answers,pool,noteName};
})();
window.analysis=analysis;
