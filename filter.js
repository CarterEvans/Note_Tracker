/* Statistics filter: any recorded stat, any order */
const statFilter=(()=>{
  const day=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  const F=(label,kind,get)=>({label,kind,get});
  const date=F("Date","date",a=>a.date),yes=v=>v===undefined?undefined:v?"yes":"no";
  const hv=(a,k,p)=>{const h=a.hands||(a.notes&&window.metrics&&metrics.of(a.notes));return h&&h[k]?h[k][p]:undefined};
  const notes=[F("Note accuracy %","num",a=>a.accuracy),F("On time %","num",a=>a.onTime),F("Timing distance ms","num",a=>a.offBy),...[["R","Right"],["L","Left"],["B","Both"]].flatMap(([k,n])=>[F(n+" note accuracy %","num",a=>hv(a,k,"notes")),F(n+" timing accuracy ms","num",a=>hv(a,k,"off")),F(n+" timing spread ms","num",a=>hv(a,k,"spread"))]),F("Hands apart ms","num",a=>hv(a,"C","gap")),F("Early(−)/late ms","num",a=>a.bias),F("Correct","num",a=>a.correct),F("Wrong","num",a=>a.wrong),F("Missed","num",a=>a.missed),F("Extra","num",a=>a.extra),F("Seconds","num",a=>a.seconds),F("Stopped early","cat",a=>yes(!!a.partial))];
  const SOURCES={
    songs:{name:"Songs",fields:[date,F("Piece","cat",a=>a.name),F("Hand","cat",a=>a.hand),F("Measures","cat",a=>a.from+"–"+a.to),F("First measure","num",a=>a.from),F("Last measure","num",a=>a.to),F("Speed %","num",a=>a.speed),F("Whole piece","cat",a=>yes(a.whole)),F("Repeats","cat",a=>yes(a.repeats)),F("Metronome","cat",a=>yes(a.metronome)),...notes]},
    sight:{name:"Sight reading",fields:[date,F("Category","cat",a=>(window.sightGen&&sightGen.CATS[a.cat])||(a.level?"Level "+a.level:a.cat)),F("Hand","cat",a=>a.hand),F("Key","cat",a=>a.key),F("Settings","cat",a=>a.label),F("BPM","num",a=>a.bpm),...notes]},
    intervals:{name:"Intervals",fields:[date,F("Set","cat",a=>a.label),F("Style","cat",a=>a.split?"one at a time":"both"),F("Voice","cat",a=>yes(a.mic)),F("Starting notes","cat",a=>a.roots),F("First try","cat",a=>yes(a.clean)),F("Answer time s","num",a=>a.ms==null?undefined:Math.round(a.ms/100)/10)]},
    improv:{name:"Jazz improv",fields:[date,F("Progression","cat",a=>a.name),F("BPM","num",a=>a.bpm),F("Overall","num",a=>a.overall),F("Timing","num",a=>a.timing),F("Harmony","num",a=>a.harmony),F("Phrasing","num",a=>a.phrasing),F("Variety","num",a=>a.variety),F("Stopped early","cat",a=>yes(!!a.partial))]}
  };
  const blank=()=>({cats:{},min:{},max:{},after:"",before:"",measure:"",mhand:"any",below:"",sort:"Date",up:false});
  let source="songs",state=blank(),plot={x:"Attempt",y:[],split:"",smooth:"1"};
  const store=()=>{try{return JSON.parse(localStorage.getItem("statViews"))||[]}catch(e){return[]}},keep=v=>{try{localStorage.setItem("statViews",JSON.stringify(v))}catch(e){}};
  const has=v=>v!==undefined&&v!==null;
  /* plot rows: x is attempt number, date or any number; one line per measurement (and per group when comparing) */
  function series(rows,fields,p){
    const find=l=>fields.find(f=>f.label===l),by=find(p.split),xf=find(p.x),old=[...rows].sort((a,b)=>a.date-b.date),groups=new Map();
    for(const a of old){const k=by?String(by.get(a)??"–"):"";if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)}
    const days=[...new Set(old.map(a=>day(a.date)))],out=[];
    for(const[g,list]of[...groups].slice(0,6))for(const label of p.y){const f=find(label);if(!f)continue;let pts=[];
      list.forEach((a,i)=>{const v=f.get(a),x=p.x==="Attempt"?i+1:p.x==="Date"?days.indexOf(day(a.date)):xf&&xf.get(a);if(has(v)&&has(x))pts.push([x,v])});
      /* date and number axes show the average at each position */
      if(p.x!=="Attempt"){const m=new Map();for(const[x,v]of pts){if(!m.has(x))m.set(x,[]);m.get(x).push(v)}pts=[...m].map(([x,v])=>[x,v.reduce((s,n)=>s+n,0)/v.length]).sort((a,b)=>a[0]-b[0])}
      const n=+p.smooth||1;if(n>1)pts=pts.map((pt,i)=>{const w=pts.slice(Math.max(0,i-n+1),i+1);return[pt[0],w.reduce((s,q)=>s+q[1],0)/w.length]});
      out.push({name:[g,label].filter(Boolean).join(" · "),points:pts})}
    return{series:out,labels:p.x==="Date"?i=>days[i].slice(5):undefined}
  }
  function csv(rows,fields){const cell=v=>{v=has(v)?String(v):"";if(/^[=+@]|^-(?!\d)/.test(v))v="'"+v;return/[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
    return[fields.map(f=>cell(f.label)).join(","),...rows.map(a=>fields.map(f=>cell(f.kind==="date"?new Date(f.get(a)).toISOString():f.get(a))).join(","))].join("\n")}
  /* share of a measure's written notes played correctly in one try; null if that try didn't record it */
  function measureScore(a,m,hand){const d=a.detail&&a.detail[m-1];if(!d)return null;let n=0,ok=0;for(const h of hand==="any"?["R","L"]:[hand])if(d[h]){n+=d[h][0];ok+=d[h][1]}return n?100*ok/n:null}
  function apply(list,fields,s){
    const out=list.filter(a=>{
      for(const f of fields){const v=f.get(a);
        if(f.kind==="cat"&&s.cats[f.label]&&String(v)!==s.cats[f.label])return false;
        if(f.kind==="num"){const lo=s.min[f.label],hi=s.max[f.label];if((lo||hi)&&(v===undefined||v===null))return false;if(lo&&v<+lo)return false;if(hi&&v>+hi)return false}}
      if(s.after&&day(a.date)<s.after)return false;if(s.before&&day(a.date)>s.before)return false;
      if(s.measure){const x=measureScore(a,+s.measure,s.mhand);if(x===null||(s.below&&!(x<+s.below)))return false}
      return true});
    const f=fields.find(f=>f.label===s.sort)||fields[0],dir=s.up?1:-1,none=v=>v===undefined||v===null;
    return out.sort((a,b)=>{const x=f.get(a),y=f.get(b);if(none(x)||none(y))return none(x)-none(y);return(typeof x==="number"?x-y:String(x).localeCompare(String(y),undefined,{numeric:true}))*dir||b.date-a.date})
  }
  function mount(box,data){
    const src=SOURCES[source],list=data[source]||[],fields=src.fields,measures=source==="songs"||source==="sight";
    const opts=(vals,on,first)=>(first?`<option value="">${first}</option>`:"")+vals.map(v=>`<option value="${esc(String(v))}"${String(v)===on?" selected":""}>${esc(String(v))}</option>`).join("");
    const values=f=>[...new Set(list.map(f.get).filter(v=>v!==undefined&&v!==null).map(String))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    box.innerHTML=`<div class="cards"><fieldset><legend>Filter</legend><label>Data <select data-k="source">${Object.entries(SOURCES).map(([k,s])=>`<option value="${k}"${k===source?" selected":""}>${s.name}</option>`).join("")}</select></label><br>
    ${fields.filter(f=>f.kind==="cat").map(f=>`<label>${f.label} <select data-cat="${f.label}">${opts(values(f),state.cats[f.label],"any")}</select></label>`).join("")}<br>
    <label>From <input type="date" data-k="after" value="${state.after}"></label><label>To <input type="date" data-k="before" value="${state.before}"></label></fieldset>
    <fieldset><legend>Number ranges</legend>${fields.filter(f=>f.kind==="num").map(f=>`<div>${f.label} <input type="number" placeholder="min" data-min="${f.label}" value="${state.min[f.label]||""}"> <input type="number" placeholder="max" data-max="${f.label}" value="${state.max[f.label]||""}"></div>`).join("")}</fieldset>
    <fieldset><legend>Order${measures?" and measure":""}</legend><label>Sort by <select data-k="sort">${opts(fields.map(f=>f.label),state.sort)}</select></label><label><select data-k="up"><option value="">${state.sort==="Date"?"newest first":"high to low"}</option><option value="1"${state.up?" selected":""}>${state.sort==="Date"?"oldest first":"low to high"}</option></select></label><br>
    ${measures?`<label>Measure <input type="number" min="1" data-k="measure" value="${state.measure}"></label><label>Hand <select data-k="mhand"><option value="any">either</option><option value="R"${state.mhand==="R"?" selected":""}>right</option><option value="L"${state.mhand==="L"?" selected":""}>left</option></select></label><label>Correct below % <input type="number" data-k="below" value="${state.below}"></label><small>The measure filter only finds tries that recorded measure detail.</small>`:""}<br><button data-reset="1">Clear filters</button><button data-csv="1">Export spreadsheet</button></fieldset>
    <fieldset><legend>My graph</legend><label>Bottom axis <select data-p="x">${opts(["Attempt","Date",...fields.filter(f=>f.kind==="num").map(f=>f.label)],plot.x)}</select></label><label>Compare by <select data-p="split">${opts(fields.filter(f=>f.kind==="cat").map(f=>f.label),plot.split,"nothing")}</select></label><label>Smoothing <select data-p="smooth"><option value="1">none</option>${[3,5,10].map(n=>`<option value="${n}"${plot.smooth==n?" selected":""}>average of ${n}</option>`).join("")}</select></label><div><b>Plot</b><br>${fields.filter(f=>f.kind==="num").map(f=>`<label><input type="checkbox" data-y="${f.label}"${plot.y.includes(f.label)?" checked":""}> ${f.label}</label>`).join("")}</div></fieldset>
    <fieldset><legend>Saved views</legend><label>Name <input type="text" data-name="1" maxlength="40" style="font:inherit;padding:6px;width:150px"></label><button data-save="1">Save filter and graph</button><div>${store().map((v,i)=>`<div><button data-load="${i}">${esc(v.name)}</button><button data-drop="${i}" title="Delete">✕</button></div>`).join("")||"<small>None saved yet.</small>"}</div></fieldset></div><div class="myGraph"></div><div class="results"></div>`;
    const results=box.querySelector(".results");
    function drawPlot(rows){const p=series(rows,fields,plot),pct=plot.y.every(l=>l.includes("%")&&!l.startsWith("Speed")),same=plot.y.length===1;
      box.querySelector(".myGraph").innerHTML=plot.y.length?graphs.chart(plot.y.join(", ")+" by "+plot.x.toLowerCase(),p.series,{xName:plot.x,labels:p.labels,max:pct?100:0,unit:pct?"%":"",trend:same&&plot.x==="Attempt"})||"<p>No data for that graph.</p>":""}
    function draw(){
      const rows=apply(list,fields,state);drawPlot(rows);const nums=fields.filter(f=>f.kind==="num"&&!/measure/i.test(f.label));
      const avg=f=>{const v=rows.map(f.get).filter(x=>x!==undefined&&x!==null);return v.length?Math.round(10*v.reduce((a,b)=>a+b,0)/v.length)/10:"–"};
      const extra=state.measure?["Measure "+state.measure+" %"]:[];
      results.innerHTML=`<p><b>${rows.length}</b> of ${list.length} match.${rows.length?" Averages: "+nums.slice(0,4).map(f=>f.label+" "+avg(f)).join(" · "):""}</p>`+(rows.length?`<div class="tw"><table><tr>${fields.map(f=>`<th data-h="${f.label}">${f.label}${state.sort===f.label?(state.up?" ▲":" ▼"):""}</th>`).join("")}${extra.map(t=>"<th>"+t+"</th>").join("")}<th>Delete</th></tr>${rows.slice(0,200).map((a,ri)=>"<tr>"+fields.map(f=>{const v=f.get(a);return"<td>"+(v===undefined||v===null?"–":f.kind==="date"?new Date(v).toLocaleString([],{dateStyle:"short",timeStyle:"short"}):esc(String(v)))+"</td>"}).join("")+(state.measure?"<td>"+Math.round(measureScore(a,+state.measure,state.mhand))+"</td>":"")+"<td><button data-del='"+ri+"' title='Delete this try'>✕</button></td></tr>").join("")}</table></div>`+(rows.length>200?"<p><small>Showing the first 200.</small></p>":""):"");
      if(rows.length){const b=document.createElement("button");b.textContent="🗑 Delete these "+rows.length+" matching "+(rows.length===1?"try":"tries");b.dataset.delall=1;results.prepend(b);b.onclick=()=>stats.remove(source,rows,rows.length+" filtered "+SOURCES[source].name.toLowerCase()+" tries")}
      results.querySelectorAll("button[data-del]").forEach(b=>b.onclick=()=>stats.remove(source,[rows[+b.dataset.del]],"this one try"));
      results.querySelectorAll("th[data-h]").forEach(h=>h.onclick=()=>{state.up=state.sort===h.dataset.h?!state.up:false;state.sort=h.dataset.h;mount(box,data)});
    }
    box.querySelectorAll("input,select").forEach(e=>e.oninput=()=>{const d=e.dataset;
      if(d.name)return;if(d.p){plot[d.p]=e.value;return draw()}if(d.y){plot.y=[...box.querySelectorAll("[data-y]:checked")].map(x=>x.dataset.y);return draw()}
      if(d.k==="source"){source=e.value;state=blank();plot={x:"Attempt",y:[],split:"",smooth:"1"};return mount(box,data)}
      if(d.cat)state.cats[d.cat]=e.value;else if(d.min)state.min[d.min]=e.value;else if(d.max)state.max[d.max]=e.value;else state[d.k]=d.k==="up"?!!e.value:e.value;
      if(d.k==="sort")return mount(box,data);draw()});
    box.querySelector("[data-reset]").onclick=()=>{state=blank();mount(box,data)};
    box.querySelector("[data-csv]").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv(apply(list,fields,state),fields)],{type:"text/csv"}));a.download="piano-"+source+".csv";a.click()};
    box.querySelector("[data-save]").onclick=()=>{const name=box.querySelector("[data-name]").value.trim()||"View "+(store().length+1);keep([...store().filter(v=>v.name!==name),{name,source,state,plot}]);mount(box,data)};
    box.querySelectorAll("[data-load]").forEach(b=>b.onclick=()=>{const v=JSON.parse(JSON.stringify(store()[+b.dataset.load]));source=v.source;state=v.state;plot=v.plot;mount(box,data)});
    box.querySelectorAll("[data-drop]").forEach(b=>b.onclick=()=>{const v=store();if(!confirm('Delete "'+v[+b.dataset.drop].name+'"?'))return;v.splice(+b.dataset.drop,1);keep(v);mount(box,data)});
    draw();
  }
  return{series,csv,mount,apply,SOURCES};
})();
window.statFilter=statFilter;
