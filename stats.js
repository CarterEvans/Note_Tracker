/* Saved statistics, "Good job!" messages, overview screen and backup */
const stats=(()=>{
  const KEY="pianoStats";let data={songs:[],sight:[],intervals:[],improv:[]},saveFailed=false;
  try{data={...data,...JSON.parse(localStorage.getItem(KEY))}}catch(e){}
  /* note-by-note rows take the most room, so only recent tries keep them */
  function trim(){for(const[list,keep]of[[data.songs,200],[data.sight,100]])for(let i=0;i<list.length-keep;i++){delete list[i].notes;delete list[i].pat;delete list[i].pedal}}
  function save(){if(window.patternLib)patternLib.tally(data);trim();try{localStorage.setItem(KEY,JSON.stringify(data));saveFailed=false}catch(e){saveFailed=true}}
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,pct=v=>Math.round(v)+"%",day=t=>new Date(t).toLocaleDateString();
  const same=(a,b)=>a.piece===b.piece&&a.hand===b.hand&&a.from===b.from&&a.to===b.to&&a.repeats===b.repeats;
  const full=a=>!a.partial;

  function cheer(message){
    const d=document.createElement("div");d.className="cheer";d.setAttribute("role","status");d.innerHTML=`<b>🎉 Good job!</b><span>${esc(message)}</span>`;
    document.querySelectorAll(".cheer").forEach(x=>x.remove());document.body.appendChild(d);setTimeout(()=>d.remove(),4500);d.onclick=()=>d.remove();
  }
  /* Reasons to celebrate, comparing only attempts with the same section and hands */
  function judge(a,before){
    const prior=before.filter(x=>same(x,a)&&full(x)),atLeast=prior.filter(x=>x.speed<=a.speed);
    if(!full(a)||!prior.length)return null;
    if(atLeast.length&&a.accuracy>Math.max(...prior.filter(x=>x.speed>=a.speed).map(x=>x.accuracy),...atLeast.map(x=>x.accuracy)))return"New personal best: "+a.accuracy+"% note accuracy.";
    const atSpeed=prior.filter(x=>x.speed===a.speed);
    if(atSpeed.length&&a.accuracy>=80&&a.onTime>Math.max(...atSpeed.map(x=>x.onTime)))return"Your best timing yet at this speed: "+a.onTime+"% on time.";
    if(a.accuracy>=95&&prior.some(x=>x.accuracy>=95)&&a.speed>Math.max(...prior.filter(x=>x.accuracy>=95).map(x=>x.speed)))return"Clean at a new top speed: "+a.speed+"%.";
    const comp=[...atSpeed,a].map(x=>x.accuracy);
    if(comp.length>=10){const now=avg(comp.slice(-5)),then=avg(comp.slice(-10,-5)),was=comp.length>10?avg(comp.slice(-11,-6))-avg(comp.slice(-6,-1)):-99;
      if(now-then>=3&&!(comp.length>10&&-was>=3))return"Steady improvement: your last 5 tries average "+pct(now)+", up from "+pct(then)+"."}
    /* a trouble measure played clean three times running */
    const mine=[...prior,a];
    if(mine.length>=4)for(const m of a.measures){const hist=mine.filter(x=>x.measures.includes(m));if(hist.length>=4&&hist.slice(-3).every(x=>!x.bad[m])&&hist[hist.length-4].bad[m])return"Measure "+(m+1)+" is clean three times in a row."}
    return null;
  }
  function status(id){
    const all=data.songs.filter(a=>a.piece===id);if(!all.length)return"New";
    const whole=all.filter(a=>full(a)&&a.whole&&a.hand==="both");
    if(whole.filter(a=>a.accuracy>=95&&a.onTime>=80&&a.speed>=100).length>=3)return"Mastered";
    if(whole.some(a=>a.accuracy>=90))return"Solid";
    return"Learning";
  }
  function addSong(piece,s,r){
    if(!r.correct&&!r.extra&&!r.wrong)return{html:"<p>Nothing was played, so this try wasn't saved.</p>"};
    const a={date:Date.now(),piece:piece.id,name:piece.name,...s,...r};
    const praise=judge(a,data.songs);data.songs.push(a);if(data.songs.length>1500)data.songs.shift();save();
    const prior=data.songs.filter(x=>same(x,a)&&full(x)).slice(-6);
    return{praise,html:(saveFailed?"<p>Couldn't save: browser storage is full or blocked.</p>":"")+(prior.length>1?"<p>Recent accuracy for this section: "+prior.map(x=>x.accuracy+"% @"+x.speed+"%").join(" → ")+"</p>":"")};
  }
  function addSight(s,r){
    if(!r.correct&&!r.extra&&!r.wrong)return{html:"<p>Nothing was played, so this try wasn't saved.</p>"};
    const prior=data.sight.filter(x=>x.label===s.label&&x.cat===s.cat&&!x.partial),a={date:Date.now(),...s,...r};data.sight.push(a);if(data.sight.length>1500)data.sight.shift();save();
    let praise=null;if(!r.partial&&prior.length){if(r.accuracy>Math.max(...prior.map(x=>x.accuracy)))praise="Your best sight read yet with these settings: "+r.accuracy+"%.";
      else if(r.accuracy>=90&&prior.length>=2&&prior.slice(-2).every(x=>x.accuracy>=90)&&!(prior.length>2&&prior[prior.length-3].accuracy>=90))praise="Three strong reads in a row with these settings."}
    return{praise,html:""};
  }
  const trend=(vals,n,lowerIsBetter,margin)=>{if(vals.length<2*n)return"not enough data";const now=avg(vals.slice(-n)),then=avg(vals.slice(-2*n,-n)),d=(now-then)*(lowerIsBetter?-1:1);return d>margin?"▲ improving":d<-margin?"▼ slipping":"─ steady"};
  const table=(head,rows)=>rows.length?"<div class='tw'><table><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr>"+rows.map(r=>"<tr>"+r.map(c=>"<td>"+c+"</td>").join("")+"</tr>").join("")+"</table></div>":"<p>Nothing yet.</p>";

  const group=(list,key)=>{const g=new Map();for(const x of list){const k=key(x);if(!g.has(k))g.set(k,[]);g.get(k).push(x)}return[...g]};
  /* name a strength and a weakness only once there are enough tries to mean something */
  function standouts(rows,min){const r=rows.filter(x=>x.n>=min).sort((a,b)=>b.score-a.score);if(r.length<2||r[0].score===r[r.length-1].score)return"<p><small>Strongest and weakest appear once at least two of these have "+min+" or more tries.</small></p>";
    return"<p>💪 <b>Strongest:</b> "+r[0].name+" ("+pct(r[0].score)+")<br>🎯 <b>Needs work:</b> "+r[r.length-1].name+" ("+pct(r[r.length-1].score)+")</p>"}
  function songHTML(id){
    const all=data.songs.filter(a=>a.piece===id),last=all[all.length-1],done=all.filter(full),bad={};
    for(const a of all.slice(-10))for(const[m,c]of Object.entries(a.bad))bad[m]=(bad[m]||0)+c;
    const top=Object.entries(bad).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([m])=>+m+1).join(", ");
    const clean=done.filter(a=>a.accuracy>=95).map(a=>a.speed),comparable=done.filter(a=>same(a,last)&&a.speed===last.speed);
    const parts=group(all,a=>a.hand+"|"+a.from+"–"+a.to+"|"+a.speed).map(([k,a])=>{const[hand,m,sp]=k.split("|"),r=analysis.level(a,x=>x.accuracy);return{n:a.length,name:hand+" hand"+(hand==="both"?"s":"")+", measures "+m+" at "+sp+"%",score:avg(r.map(x=>x.accuracy)),row:[m,hand,sp+"%",a.length,Math.max(...a.map(x=>x.accuracy))+"%",pct(avg(r.map(x=>x.accuracy))),pct(avg(r.map(x=>x.onTime))),trend(a.filter(full).map(x=>x.accuracy),5,false,2)]}});
    return`<div class="card"><b>${esc(last.name)}</b> · ${status(id)}<br>${all.length} tries · ${Math.round(all.reduce((s,a)=>s+a.seconds,0)/60)} min · ${new Set(all.map(a=>day(a.date))).size} day(s)<br>Best full try: ${done.length?Math.max(...done.map(a=>a.accuracy))+"%":"–"} · Latest: ${last.accuracy}% notes, ${last.onTime}% on time<br>Top clean speed: ${clean.length?Math.max(...clean)+"%":"–"} · Trend (same settings): ${trend(comparable.map(a=>a.accuracy),5,false,2)}<br>Trouble measures (last 10 tries): ${top||"none"}</div>
    <div id="songPanel"></div>
    <h4>Graphs</h4><div class="gwrap">${graphs.song(all)}</div><h4>By hand and measures</h4>${standouts(parts,3)}${table(["Measures","Hand","Speed","Tries","Best","Current notes","Current on time","Trend"],parts.map(p=>p.row))}
    <h4>Timing and hands, latest try</h4>${metrics.html(last.hands||(last.notes&&metrics.of(last.notes)))||'<p>Nothing yet.</p>'}
    <h4>Recent tries</h4>${table(["Date","Measures","Hands","Speed","Notes","On time"],all.slice(-10).reverse().map(a=>[day(a.date),a.from+"–"+a.to+(a.partial?" (stopped)":""),a.hand,a.speed+"%",a.accuracy+"%",a.onTime+"%"]))}`;
  }
  function sightHTML(cat){
    const list=data.sight.filter(a=>(a.cat||"old")===cat);if(!list.length)return"<p>Nothing yet.</p>";
    const rows=group(list,a=>a.label||"Level "+a.level).map(([label,a])=>{const f=a.filter(full),r=analysis.level(a,x=>x.accuracy);return{n:a.length,name:esc(label),score:avg(r.map(x=>x.accuracy)),row:[esc(label),a.length,Math.max(...a.map(x=>x.accuracy))+"%",pct(avg(r.map(x=>x.accuracy))),pct(avg(r.map(x=>x.onTime))),trend(f.map(x=>x.accuracy),5,false,2)]}});
    const by=(title,key)=>{const g=group(list.filter(key),key);return g.length?"<h4>By "+title+"</h4>"+table([title,"Tries","Notes","On time"],g.map(([k,a])=>[k,a.length,pct(avg(analysis.level(a,x=>x.accuracy).map(x=>x.accuracy))),pct(avg(analysis.level(a,x=>x.accuracy).map(x=>x.onTime)))])):""};
    const charts=group(list,a=>a.label||"Level "+a.level).slice(-6).reverse().map(([label,a])=>"<details><summary>Graphs: "+esc(label)+" ("+a.length+")</summary><div class='gwrap'>"+graphs.sight(a)+"</div></details>").join("");
    return standouts(rows,3)+"<div id='sightPanel'></div><h4>Graphs</h4><div class='gwrap'>"+graphs.sight(list)+"</div>"+charts+"<h4>By exact settings</h4>"+table(["Settings","Tries","Best","Current notes","Current on time","Trend"],rows.map(r=>r.row))+by("hand",a=>a.hand)+by("key",a=>a.key);
  }
  function intervalsHTML(){
    if(!data.intervals.length)return"<p>Nothing yet.</p>";
    const share=a=>100*avg(a.map(x=>x.clean?1:0));
    const sets=group(data.intervals,x=>x.label),each=group(data.intervals.flatMap(x=>x.ivs||[]),v=>v[0]).map(([n,a])=>({n:a.length,name:n,score:100*avg(a.map(v=>v[1]?1:0))}));
    return"<div id='ivPanel'></div>"+graphs.intervals(data.intervals)+"<h4>Each interval</h4>"+(each.length?standouts(each,5)+table(["Interval","Asked","First try (last 20)"],each.sort((a,b)=>a.score-b.score).map(e=>{const a=data.intervals.flatMap(x=>x.ivs||[]).filter(v=>v[0]===e.name).slice(-20);return[e.name,e.n,pct(100*avg(a.map(v=>v[1]?1:0)))]})):"<p>This fills in from your next interval session.</p>")+
    "<h4>By set and settings</h4>"+sets.map(([label,list])=>"<div class='card'><b>"+label+"</b>"+table(["Style","Answers","Starting notes","Answered","First try (last 20)","Avg time (last 20)","Speed trend"],group(list,x=>(x.split?"one at a time":"both")+"|"+(x.mic?"voice":"no mic")+"|"+(x.roots||"–")).map(([k,a])=>{const[st,m,roots]=k.split("|"),r=a.slice(-20);return[st,m,roots,a.length,pct(share(r)),(avg(r.filter(x=>x.ms!=null).map(x=>x.ms))/1000).toFixed(1)+"s",trend(a.filter(x=>x.ms!=null).map(x=>x.ms),20,true,200)]}))+"</div>").join("");
  }
  function addImprov(x){
    const prior=data.improv.filter(a=>a.prog===x.prog&&!a.partial),a={date:Date.now(),...x};data.improv.push(a);if(data.improv.length>500)data.improv.shift();save();
    let praise=null;if(!a.partial&&prior.length){const v=[...prior,a].map(p=>p.overall);
      if(a.overall>Math.max(...prior.map(p=>p.overall)))praise="Your best "+a.name+" score yet: "+a.overall+".";
      else if(v.length>=10&&avg(v.slice(-5))-avg(v.slice(-10,-5))>=4&&!(v.length>10&&avg(v.slice(-6,-1))-avg(v.slice(-11,-6))>=4))praise="Your "+a.name+" improv is steadily improving."}
    return{praise};
  }
  function improvHTML(){const g={};for(const a of data.improv)(g[a.name]=g[a.name]||[]).push(a);
    return table(["Progression","Takes","Best","Timing","Harmony","Phrasing","Variety","Trend"],Object.entries(g).map(([n,a])=>{const r=a.slice(-5),m=k=>Math.round(avg(r.map(x=>x[k]))),f=a.filter(full);return[n,a.length,f.length?Math.max(...f.map(x=>x.overall)):"–",m("timing"),m("harmony"),m("phrasing"),m("variety"),trend(f.map(x=>x.overall),5,false,3)]}))+(data.improv.length?"<p><small>Timing, harmony, phrasing and variety average your last 5 takes.</small></p>":"")}
  const view={tab:"songs",song:null,cat:null,plevel:2,phand:"both",psrc:"all",pkey:0};
  function show(){
    const body=$("statsBody"),tabs=(list,on,kind)=>"<div class='tabs'>"+list.map(([k,t])=>`<button data-${kind}="${k}"${k===on?" class='sel'":""}>${t}</button>`).join("")+"</div>";
    let html=tabs([["weak","🎯 What to practice"],["songs","Songs"],["sight","Sight reading"],["patterns","🧩 Patterns"],["cover","🗺 Matrix coverage"],["intervals","Intervals"],["improv","Jazz improv"],["filter","🔍 Filter"]],view.tab,"tab");
    if(view.tab==="weak")html+="<div id='weakBox'></div>";
    else if(view.tab==="songs"){const ids=[...new Set(data.songs.map(a=>a.piece))];
      if(view.song&&ids.includes(view.song))html+="<button data-all='1'>‹ All songs</button>"+songHTML(view.song);
      else html+=ids.map(id=>{const a=data.songs.filter(x=>x.piece===id);return`<button class="pick" data-song="${esc(id)}"><b>${esc(a[a.length-1].name)}</b><small>${status(id)} · ${a.length} tries</small></button>`}).join("")||"<p>No song attempts yet.</p>"}
    else if(view.tab==="sight"){const names={...(window.sightGen?sightGen.CATS:{}),old:"Earlier levels"},have=[...new Set(data.sight.map(a=>a.cat||"old"))],cats=Object.keys(names).filter(c=>c!=="old"||have.includes("old"));
      if(!cats.includes(view.cat))view.cat=have[have.length-1]||cats[0];html+=tabs(cats.map(c=>[c,names[c]]),view.cat,"cat")+sightHTML(view.cat)}
    else if(view.tab==="patterns")html+=window.patternLib?patternLib.statsHTML(data,view.plevel,view.phand,view.psrc,!!view.pkey):"";
    else if(view.tab==="cover")html+="<div id='covBox'>"+(window.mxCoverage?mxCoverage.html(data):"")+"</div>";else if(view.tab==="intervals")html+=intervalsHTML();else if(view.tab==="filter")html+="<div id='filterBox'></div>";else html+=improvHTML()+graphs.improv(data.improv);
    body.innerHTML=html;
    body.querySelectorAll("button").forEach(b=>b.onclick=()=>{const d=b.dataset;if(d.tab){view.tab=d.tab;view.song=null}else if(d.cat)view.cat=d.cat;else if(d.plevel)view.plevel=+d.plevel;else if(d.phand)view.phand=d.phand;else if(d.psrc)view.psrc=d.psrc;else if(d.pkey)view.pkey=+d.pkey;else if(d.song)view.song=d.song;else if(d.all)view.song=null;show()});
    if(view.tab==="cover"&&window.mxCoverage)mxCoverage.bind($("covBox"),show);
    if(view.tab==="weak")weak.mount($("weakBox"),data);
    if(view.tab==="filter")statFilter.mount($("filterBox"),data);
    if($("songPanel"))analysis.songPanel($("songPanel"),data.songs.filter(a=>a.piece===view.song));
    if($("sightPanel"))analysis.sightPanel($("sightPanel"),data.sight.filter(a=>(a.cat||"old")===view.cat));
    if($("ivPanel"))analysis.intervalPanel($("ivPanel"),data.intervals);
    deleters(body);storageNote();
  }

  /* deleting: always asks, and offers a backup first */
  function remove(kind,items,what){
    document.querySelectorAll(".ask").forEach(x=>x.remove());
    const d=document.createElement("div");d.className="ask";d.setAttribute("role","dialog");
    d.style.cssText="position:fixed;inset:0;z-index:50;background:#000b;display:flex;align-items:center;justify-content:center";
    d.innerHTML=`<div class="card" style="background:#1c1c1f;color:#eee;max-width:360px;margin:16px"><h3>Delete ${esc(what)}?</h3><p>This can't be undone unless you have a backup.</p><button data-a="backup">Download backup, then delete</button><button data-a="yes">Delete without backup</button><button data-a="no">Cancel</button></div>`;
    document.body.appendChild(d);
    d.querySelectorAll("button").forEach(b=>b.onclick=async()=>{const a=b.dataset.a;if(a!=="no"){if(a==="backup")await backup();
      const gone=new Set(items);if(kind!=="all"&&window.patternLib)patternLib.untally(data,kind,items);for(const k of kind==="all"?Object.keys(data):[kind])data[k]=kind==="all"?[]:data[k].filter(x=>!gone.has(x));if(kind==="all")localStorage.removeItem("pianoLearn");save();show()}d.remove()});
  }
  /* delete buttons under the statistics: the exercise on screen, or everything */
  function deleters(body){
    const add=(text,kind,items,what)=>{if(kind!=="all"&&!items.length)return;const b=document.createElement("button");b.textContent="🗑 "+text;b.dataset.rm=kind;b.onclick=()=>remove(kind,items(),what);body.appendChild(b)};
    const each=(kind,key,noun)=>{const names=[...new Set(data[kind].map(key))];if(!names.length)return;const w=document.createElement("div");w.innerHTML=`<label>Delete one ${noun}: <select><option value="">choose…</option>${names.map((n,i)=>`<option value="${i}">${esc(String(n))}</option>`).join("")}</select></label>`;body.appendChild(w);
      w.querySelector("select").onchange=e=>{if(e.target.value==="")return;const n=names[+e.target.value];e.target.value="";remove(kind,data[kind].filter(x=>key(x)===n),"all statistics for “"+n+"”")}};
    if(view.tab==="songs"&&view.song){const l=data.songs.filter(a=>a.piece===view.song);if(l.length)add("Delete this piece's statistics","songs",()=>l,"all statistics for “"+l[0].name+"”")}
    else if(view.tab==="sight")each("sight",a=>a.label||"Level "+a.level,"set of settings");
    else if(view.tab==="intervals")each("intervals",a=>a.label,"interval set");
    else if(view.tab==="improv")each("improv",a=>a.name,"progression");
    if(Object.values(data).some(l=>l.length))add("Delete all statistics","all",()=>[],"ALL statistics");
  }

  /* backup: statistics, library, saved recordings and preferences */
  const EXTRA=["pianoTimingLog","pianoLearn","pianoSpots","ivPrefs","prPrefs","srPrefs","statViews","myPatterns","myPatternsSync","mxPlayed","mxLinks","mxPassages","mxAutoTempo","srMatrix","mxVel"];
  /* recordings are in their own database (recordings.js) but go into the backup under their old name, so old and new backups match */
  async function backupFile(name){
    const local={};for(const k of EXTRA){try{local[k]=localStorage.getItem(k)}catch(e){}}
    const rec=window.recStore&&await recStore.snapshot();if(rec)local.pianoTakes=JSON.stringify(rec);
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({app:"piano-practice",version:1,saved:Date.now(),stats:data,pieces:library.list(),local})],{type:"application/json"}));
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }
  async function backup(){
    await library.ready();await backupFile("piano-practice-backup-"+new Date().toISOString().slice(0,10)+".json");
    try{localStorage.setItem("lastBackup",String(Date.now()))}catch(e){}
    $("backupMsg").textContent="Backup downloaded.";storageNote();
  }
  async function restore(file){
    let b;try{b=JSON.parse(await file.text());if(b.app!=="piano-practice"||!b.stats||!Array.isArray(b.stats.songs))throw Error()}catch(e){$("backupMsg").textContent="That file isn't a Piano Practice backup.";return}
    if(!confirm("Replace the statistics, recordings, Learn history and settings on this device with the backup"+(b.saved?" from "+day(b.saved):"")+"?\n\nSongs in the backup are added to your library. Songs that are only on this device are kept.\n\nA copy of what's on this device now downloads first, in case you want it back."))return;
    try{await library.ready();await backupFile("piano-practice-before-restore-"+new Date().toISOString().slice(0,10)+".json");
      await library.restore((b.pieces||[]).filter(p=>p&&p.id&&typeof p.xml==="string"));
      data={songs:[],sight:[],intervals:[],improv:[],...b.stats};save();
      /* a key the backup didn't have is cleared, so the device matches the backup */
      /* the timing log joined the backup on 2026-12-18, so an older backup without it leaves the one here alone */
      for(const k of EXTRA)if(b.local&&typeof b.local[k]==="string")localStorage.setItem(k,b.local[k]);else if(k!=="pianoTimingLog")localStorage.removeItem(k);
      let tk=null;try{tk=JSON.parse(b.local&&b.local.pianoTakes)}catch(e){}
      await recStore.replace(tk&&Array.isArray(tk.takes)?tk.takes:[],tk&&tk.count);localStorage.removeItem("pianoTakes");
      if(saveFailed)throw Error("full");
      location.reload();
    }catch(e){$("backupMsg").textContent=e.message==="full"?"The backup is too big for this browser's storage. Some of it wasn't restored. The copy that just downloaded has what was here before.":"That file couldn't be fully restored. The copy that just downloaded has what was here before."}
  }
  /* browser storage (localStorage) holds about 5 million characters; the music library is stored separately */
  function storageNote(){
    const el=$("storageNote");if(!el)return;let used={},total=0;
    try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),n=k.length+(localStorage.getItem(k)||"").length;total+=n;used[k]=n}}catch(e){el.textContent="Browser storage is blocked, so nothing is saved between visits.";return}
    const LIMIT=5e6,share=Math.round(100*total/LIMIT),part=k=>Math.round(100*(used[k]||0)/LIMIT)+"%";
    let last=0;try{last=+localStorage.getItem("lastBackup")||0}catch(e){}
    const old=Date.now()-last>14*864e5,warn=share>=80||saveFailed||window.takesSaveFailed;
    el.innerHTML="<p"+(warn?" class='warn'":"")+">Browser storage: about "+share+"% used (statistics "+part("pianoStats")+", Learn "+part("pianoLearn")+"). Recordings and songs are kept separately, with much more room.</p>"
      +(saveFailed?"<p class='warn'>Your latest statistics couldn't be saved because storage is full.</p>":"")
      +(window.takesSaveFailed?"<p class='warn'>Your latest recording couldn't be saved because storage is full.</p>":"")
      +(share>=80?"<p class='warn'>Storage is nearly full. Download a backup, then delete old recordings or tries.</p>":"")
      +"<p>"+(last?"Last backup: "+day(last)+".":"No backup yet on this device.")+(old?" A backup every couple of weeks keeps your progress safe.":"")+"</p>";
  }
  $("backup").onclick=backup;$("restore").onchange=e=>{if(e.target.files[0])restore(e.target.files[0]);e.target.value=""};
  /* patterns spotted while playing freely */
  function addPlays(list){data.plays=data.plays||[];data.plays.push(...list);if(data.plays.length>4000)data.plays.splice(0,data.plays.length-4000);save()}
  return{addSong,addSight,addImprov,addPlays,status,cheer,show,judge,remove,
    addInterval(x){data.intervals.push({date:Date.now(),...x});if(data.intervals.length>4000)data.intervals.shift();save();return data.intervals[data.intervals.length-1]},
    intervals:()=>data.intervals,data:()=>data,save};
})();
window.stats=stats;
