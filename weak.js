/* Weak points: looks at recent tries and suggests what to practice */
const weak=(()=>{
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,pct=v=>Math.round(v)+"%",L="CDEFGAB";
  const HAND={R:"right",L:"left"};
  const NAMES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],noteName=m=>NAMES[m%12]+(Math.floor(m/12)-1);
  const white=m=>(Math.floor(m/12)-1)*7+[0,0,1,2,2,3,3,4,5,5,6,6][m%12];
  const groups=(list,key)=>{const g=new Map();for(const x of list){const k=key(x);if(k===undefined)continue;if(!g.has(k))g.set(k,[]);g.get(k).push(x)}return g};
  const handScore=(tries,h)=>{let n=0,ok=0,count=0;for(const a of tries){let used=false;for(const m of Object.values(a.detail||{}))if(m[h]){n+=m[h][0];ok+=m[h][1];used=true}if(used)count++}return n?{score:100*ok/n,count}:null};
  function find(data){
    const out=[],add=(severity,kind,title,why,action)=>out.push({severity,kind,title,why,action});
    for(const[id,all]of groups(data.songs||[],a=>a.piece)){
      const name=all[all.length-1].name,recent=all.slice(-30),speed=Math.max(25,Math.round(all[all.length-1].speed*.8/5)*5);
      const song=o=>({type:"song",id,speed,loop:true,...o});
      /* weak measures: the last 8 tries that included each measure and hand */
      const seen={};for(const a of recent)for(const[m,hands]of Object.entries(a.detail||{}))for(const[h,c]of Object.entries(hands))(seen[m+h]||(seen[m+h]={m:+m,h,list:[]})).list.push(c);
      Object.values(seen).map(x=>{const l=analysis.level(x.list,c=>100*c[1]/c[0]).slice(-8),n=l.reduce((s,c)=>s+c[0],0);return{...x,tries:l.length,score:100*l.reduce((s,c)=>s+c[1],0)/n}}).filter(x=>x.tries>=3&&x.score<80).sort((a,b)=>a.score-b.score).slice(0,3)
        .forEach(x=>add(100-x.score,"Weak measure",name+": measure "+(x.m+1)+", "+HAND[x.h]+" hand",pct(x.score)+" of notes correct over the last "+x.tries+" tries.",song({hand:HAND[x.h],from:Math.max(1,x.m),to:x.m+2})));
      /* weak hand, and hands together against each hand alone */
      const r=handScore(recent,"R"),l=handScore(recent,"L");
      if(r&&l&&r.count>=3&&l.count>=3&&Math.abs(r.score-l.score)>=15){const h=r.score<l.score?"R":"L",lo=Math.min(r.score,l.score),hi=Math.max(r.score,l.score);
        const last=[...recent].reverse().find(a=>a.hand===HAND[h])||recent[recent.length-1];
        add(hi-lo+20,"Weak hand",name+": "+HAND[h]+" hand",pct(lo)+" correct, against "+pct(hi)+" for the other hand.",song({hand:HAND[h],from:last.from,to:last.to}))}
      const done=recent.filter(a=>!a.partial),both=done.filter(a=>a.hand==="both"),alone=done.filter(a=>a.hand!=="both");
      if(both.length>=3&&alone.length>=3){const b=avg(analysis.level(both,a=>a.accuracy).slice(-5).map(a=>a.accuracy)),s=avg(analysis.level(alone,a=>a.accuracy).slice(-5).map(a=>a.accuracy));if(s-b>=20){const last=both[both.length-1];
        add(s-b,"Hands together",name+": putting the hands together",pct(b)+" together, against "+pct(s)+" one hand at a time.",song({hand:"both",from:last.from,to:Math.min(last.to,last.from+3)}))}}
      /* where accuracy falls off as the speed goes up */
      for(const[k,list]of groups(done,a=>a.hand+"|"+a.from+"|"+a.to)){const by=[...groups(list,a=>a.speed)].filter(x=>x[1].length>=3).map(([s,a])=>[s,avg(analysis.level(a,x=>x.accuracy).slice(-5).map(x=>x.accuracy))]).sort((a,b)=>a[0]-b[0]);
        const i=by.findIndex((x,i)=>i&&by[i-1][1]>=85&&by[i-1][1]-x[1]>=15);if(i>0){const[hand,from,to]=k.split("|");add(by[i-1][1]-by[i][1],"Speed limit",name+": measures "+from+"–"+to+" above "+by[i-1][0]+"% speed",pct(by[i-1][1])+" at "+by[i-1][0]+"%, but "+pct(by[i][1])+" at "+by[i][0]+"%.",song({hand,from:+from,to:+to,speed:Math.min(120,by[i-1][0]+5)}));break}}
    }
    /* uneven timing, hands apart, and measures that only break down at speed */
    for(const[id,all]of groups(data.songs||[],a=>a.piece)){const last=all[all.length-1],now=analysis.level(all.filter(a=>a.notes&&a.speed===last.speed&&a.hand===last.hand),a=>a.accuracy).slice(-6);
      const song={type:"song",id,hand:last.hand,from:last.from,to:last.to,speed:last.speed,loop:true};
      if(now.length>=3){const h=analysis.pool(now);
        if(h.C&&h.C.n>=8&&h.C.gap>=60)add(h.C.gap/3,"Hands apart",last.name+": hands striking together","Your hands land "+h.C.gap+" ms apart on shared beats at "+last.speed+"% speed.",{...song,speed:Math.max(25,last.speed-15)});
        if(h.B&&h.B.spread>=80)add(h.B.spread/4,"Unsteady timing",last.name+": keeping steady","Your timing wanders by ±"+h.B.spread+" ms at "+last.speed+"% speed. Use the metronome.",song)}
      for(const f of analysis.findings(all.slice(-40)).slice(0,2))add(35,"Speed",last.name+": speed",f.text,{type:"song",id,hand:"both",from:f.from,to:f.to,speed:f.lo+5,loop:true})}
    /* intervals that are weak from one particular place */
    for(const[k,l]of groups(analysis.answers(data.intervals||[]).filter(x=>x.low!==null),x=>x.name+"|"+x.low)){const x=analysis.level(l,v=>100*v.ok,8,30).slice(-8);if(x.length>=4){const s=100*avg(x.map(v=>v.ok));if(s<60){const[n,low]=k.split("|");add(70-s,"Interval placement",n+" from "+analysis.noteName(+low),pct(s)+" right first try over the last "+x.length+" from there.",{type:"interval",set:x[x.length-1].set})}}}
    /* early or late */
    const timed=[...(data.songs||[]),...(data.sight||[])].filter(a=>a.correct>=4).sort((a,b)=>a.date-b.date).slice(-10);
    if(timed.length>=3){const b=avg(timed.map(a=>a.bias));if(Math.abs(b)>=60)add(Math.min(40,Math.abs(b)/5),"Timing","You tend to play "+(b<0?"early":"late"),"About "+Math.round(Math.abs(b))+" ms "+(b<0?"ahead of":"behind")+" the beat across your last "+timed.length+" tries. Practice with the metronome. If it feels on the beat, change Timing adjust instead.",null)}
    /* weak notes, from songs and sight reading */
    const rows=[...(data.songs||[]),...(data.sight||[])].filter(a=>a.notes).sort((a,b)=>a.date-b.date).slice(-60).flatMap(a=>a.notes);
    if(rows.length>=20){const base=100*avg(rows.map(n=>n[3]));
      [...groups(rows,n=>n[1]+"|"+n[2])].map(([k,l])=>{const[midi,left]=k.split("|").map(Number),x=l.slice(-30);return{midi,left,n:x.length,score:100*avg(x.map(n=>n[3])),played:x.map(n=>n[5]).filter(Boolean)}}).filter(x=>x.n>=6&&x.score<=70&&base-x.score>=15).sort((a,b)=>a.score-b.score).slice(0,3).forEach(x=>{
        const common=[...groups(x.played,p=>p)].sort((a,b)=>b[1].length-a[1].length)[0],d=white(x.midi),hand=x.left?"left":"right";
        add(base-x.score+10,"Weak note",noteName(x.midi)+" in the "+hand+" hand",pct(x.score)+" correct over "+x.n+" times, against "+pct(base)+" overall."+(common&&common[1].length>=2?" You often play "+noteName(common[0])+" instead.":""),{type:"sight",set:{cat:"single",hand,lo:Math.max(5,d-3),hi:Math.min(56,d+4)}})})}
    /* weak sight-reading settings */
    for(const[label,list]of groups((data.sight||[]).filter(a=>a.label&&!a.partial),a=>a.cat+"|"+a.label)){const x=analysis.level(list,a=>a.accuracy).slice(-5);if(x.length>=3){const s=avg(x.map(a=>a.accuracy));if(s<75){const[cat,text]=label.split("|");add(80-s,"Sight reading",(window.sightGen?sightGen.CATS[cat]:cat)+": "+text,pct(s)+" correct over the last "+x.length+" first reads.",{type:"sightSaved",label:text,cat})}}}
    /* weak intervals */
    for(const[n,list]of groups((data.intervals||[]).flatMap(x=>(x.ivs||[]).map(v=>({n:v[0],ok:v[1]?1:0,set:x.set}))),v=>v.n)){const x=analysis.level(list,v=>100*v.ok,8,30).slice(-10);if(x.length>=5){const s=100*avg(x.map(v=>v.ok));if(s<70)add(80-s,"Interval",n,pct(s)+" right first try over the last "+x.length+".",{type:"interval",set:x[x.length-1].set})}}
    return out.sort((a,b)=>b.severity-a.severity).slice(0,10);
  }
  function run(a,data){
    if(a.type==="song")music.goTo(a.id,a);
    else if(a.type==="sight"){go("sight");sight.preset(a.set)}
    else if(a.type==="sightPattern"){go("sight");sight.preset({opts:a.opts})}
    else if(a.type==="minePattern"){go("sight");sight.drill(a.id)}
    else if(a.type==="sightSaved"){const last=[...data.sight].reverse().find(x=>x.label===a.label&&x.cat===a.cat);go("sight");sight.preset(last&&last.opts?{opts:last.opts}:{cat:a.cat,hand:last.hand})}
    else{go("interval");document.querySelectorAll("#iv-sets input").forEach(b=>b.checked=b.value===a.set)}
  }
  /* problem measures saved as patterns from Learn mode (and any pattern marked "needs practice") */
  function needsPractice(){
    if(!window.patternLib||!patternLib.mine)return[];
    return patternLib.mine.list().notes.filter(p=>p.needs).slice(-5).map(p=>({severity:30,kind:"Needs practice",title:p.path[p.path.length-1]+", "+(p.hand==="left"?"left":"right")+" hand",
      why:(p.src&&p.src.name?"A problem spot in "+p.src.name+", measure "+(p.src.m+1)+". ":"")+"Drill it as a pattern in sight reading. Mark it practiced under Carter created patterns once it's easy.",action:{type:"minePattern",id:p.id}}));
  }
  async function mount(box,data){
    await library.ready();if(!box.isConnected)return;
    const pat=patterns.results(data,library.list()),list=[...find(data),...patterns.suggestions(data,library.list()),...(window.patternLib?patternLib.weakest(data):[]),...needsPractice(),...(window.mxCoverage?mxCoverage.gaps(data,2).map(g=>({severity:g.kind==="Weak"?g.severity:g.severity/2,kind:"Pattern matrix: "+g.kind.toLowerCase(),title:g.title,why:g.why,action:{type:"sightPattern",opts:{cat:"matrix",mx:g.mx}}})):[])].sort((a,b)=>b.severity-a.severity).slice(0,10);
    box.innerHTML=list.length?list.map((r,i)=>`<div class="card"><small>${r.kind}</small><br><b>${esc(r.title)}</b><br>${esc(r.why)}${r.action?`<br><button data-i="${i}">Set it up ›</button>`:""}</div>`).join("")+"<p><small>Based on recent tries. A suggestion disappears once your results improve.</small></p>":"<p>Nothing stands out yet. A weak point needs at least three tries (five for an interval). Note and measure detail comes from tries made after today's update.</p>";
    const seen=pat.list.filter(x=>x.n>=4);if(seen.length)box.insertAdjacentHTML("beforeend","<h4>Playing patterns in your pieces</h4><div class='tw'><table><tr><th>Pattern</th><th>Notes played</th><th>Correct</th></tr>"+seen.map(x=>"<tr><td>"+x.name+"</td><td>"+x.n+"</td><td>"+pct(x.score)+"</td></tr>").join("")+"</table></div>");
    box.querySelectorAll("button[data-i]").forEach(b=>b.onclick=()=>run(list[b.dataset.i].action,data));
  }
  return{find,mount};
})();
window.weak=weak;
