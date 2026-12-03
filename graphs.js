/* Automatic graphs, drawn as inline SVG */
const graphs=(()=>{
  const COL=["#6ea8fe","#ffb020","#4caf7d","#e5779b","#b793f5","#5ed0d0"];
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
  const group=(list,key)=>{const g=new Map();for(const x of list){const k=key(x);if(!g.has(k))g.set(k,[]);g.get(k).push(x)}return[...g]};
  /* series: [{name,points:[[x,y]]}]; x values are positions, labels name them */
  function chart(title,series,{xName,labels,max=100,unit="%",bars=false,trend=false}={}){
    series=series.filter(s=>s.points.length);if(!series.length)return"";
    const W=560,H=210,L=40,R=10,T=10,B=34,xs=[...new Set(series.flatMap(s=>s.points.map(p=>p[0])))].sort((a,b)=>a-b);
    max=max||Math.max(1,...series.flatMap(s=>s.points.map(p=>p[1])))*1.1;
    const X=x=>{const i=xs.indexOf(x);return bars?L+(W-L-R)*(i+.5)/xs.length:xs.length<2?(L+W-R)/2:L+8+(W-L-R-16)*i/(xs.length-1)},Y=v=>T+(H-T-B)*(1-Math.min(v,max)/max);
    let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">`;
    for(const f of[0,.25,.5,.75,1])s+=`<line x1="${L}" x2="${W-R}" y1="${Y(f*max)}" y2="${Y(f*max)}" stroke="#ffffff22"/><text x="${L-4}" y="${Y(f*max)+3}" text-anchor="end">${Math.round(f*max)}${unit}</text>`;
    const every=Math.ceil(xs.length/16);xs.forEach((x,i)=>{if(i%every===0)s+=`<text x="${X(x)}" y="${H-18}" text-anchor="middle">${esc(String(labels?labels(x):x))}</text>`});
    s+=`<text x="${(L+W)/2}" y="${H-4}" text-anchor="middle">${esc(xName||"")}</text>`;
    const slot=(W-L-R)/xs.length*.8/series.length;
    series.forEach((r,k)=>{const c=COL[k%COL.length],pts=[...r.points].sort((a,b)=>a[0]-b[0]);
      if(!bars&&pts.length>1)s+=`<polyline fill="none" stroke="${c}" stroke-width="2" points="${pts.map(p=>X(p[0])+","+Y(p[1])).join(" ")}"/>`;
      for(const[x,v]of pts){const tip=`<title>${esc(r.name)} · ${esc(xName||"")} ${esc(String(labels?labels(x):x))}: ${Math.round(v*10)/10}${unit}</title>`;
        s+=bars?`<rect x="${X(x)-slot*series.length/2+slot*k}" y="${Y(v)}" width="${slot}" height="${Math.max(1,Y(0)-Y(v))}" fill="${c}">${tip}</rect>`:`<circle cx="${X(x)}" cy="${Y(v)}" r="3.5" fill="${c}">${tip}</circle>`}});
    let word="";
    if(trend&&series.length===1&&series[0].points.length>=4){const p=series[0].points,n=p.length,mx=avg(p.map(a=>a[0])),my=avg(p.map(a=>a[1])),slope=p.reduce((t,a)=>t+(a[0]-mx)*(a[1]-my),0)/p.reduce((t,a)=>t+(a[0]-mx)**2,0),at=x=>Math.max(0,Math.min(max,my+slope*(x-mx))),change=at(p[n-1][0])-at(p[0][0]),limit=unit==="%"?5:max*.05,lower=unit!=="%";
      s+=`<line x1="${X(p[0][0])}" y1="${Y(at(p[0][0]))}" x2="${X(p[n-1][0])}" y2="${Y(at(p[n-1][0]))}" stroke="#fff9" stroke-dasharray="5 4"/>`;
      word=Math.abs(change)<limit?"steady":(change>0)!==lower?"improving":"slipping";word=` · trend: ${word} (${change>0?"+":""}${Math.round(change*10)/10}${unit})`}
    return`<div class="graph"><b>${esc(title)}</b><small>${word}</small>${s}</svg><div class="key">${series.map((r,k)=>`<span><i style="background:${COL[k%COL.length]}"></i>${esc(r.name)}</span>`).join("")}</div></div>`;
  }
  const overTries=(title,values,name,o={})=>chart(title,[{name,points:values.map((v,i)=>[i+1,v])}],{xName:"attempt",trend:true,...o});
  /* % of written notes correct in one try for one hand ("R","L" or both) */
  function handPct(a,hands){let n=0,ok=0;for(const m of Object.values(a.detail||{}))for(const h of hands)if(m[h]){n+=m[h][0];ok+=m[h][1]}return n?100*ok/n:null}
  /* left, right and both-hands sections, by measure and by speed or BPM */
  function sections(list,speedKey,speedName,byMeasure){
    let out="";
    for(const[title,pick,hands]of[["Left hand",a=>a.hand==="left",["L"]],["Right hand",a=>a.hand==="right",["R"]],["Both hands",a=>a.hand==="both",["L","R"]]]){
      const tries=list.filter(pick);if(!tries.length)continue;
      let h=overTries(title+": correct, attempt by attempt",tries.map(a=>a.accuracy),title);
      const speeds=group(tries.filter(a=>a[speedKey]),a=>a[speedKey]).sort((a,b)=>a[0]-b[0]);
      h+=chart(title+": average correct by "+speedName,[{name:title,points:speeds.map(([s,a])=>[+s,avg(a.map(x=>x.accuracy))])}],{xName:speedName,bars:true});
      if(byMeasure){const used=speeds.slice(-4).map(([s,a])=>({s,a})),series=(hands.length>1?[["both hands",hands],["left within both",["L"]],["right within both",["R"]]].map(([name,hs])=>({name,tries,hs})):used.map(u=>({name:u.s+"% speed",tries:u.a,hs:hands}))).map(r=>{const t={};for(const a of r.tries)for(const[m,d]of Object.entries(a.detail||{}))for(const k of r.hs)if(d[k]){const c=t[m]||(t[m]=[0,0]);c[0]+=d[k][0];c[1]+=d[k][1]}return{name:r.name,points:Object.entries(t).map(([m,c])=>[+m+1,100*c[1]/c[0]])}});
        h+=chart(title+": average correct in each measure",series,{xName:"measure",bars:true})||"<p><small>The by-measure graph fills in with new attempts.</small></p>";
        if(hands.length>1)for(const[s,a]of speeds.slice(-4)){const t={};for(const x of a)for(const[m,d]of Object.entries(x.detail||{}))for(const k of hands)if(d[k]){const c=t[m]||(t[m]=[0,0]);c[0]+=d[k][0];c[1]+=d[k][1]}h+=chart("Both hands at "+s+"% speed, each measure",[{name:s+"% speed",points:Object.entries(t).map(([m,c])=>[+m+1,100*c[1]/c[0]])}],{xName:"measure",bars:true})}}
      out+="<h4>"+title+"</h4><div class='gwrap'>"+h+"</div>";
    }
    return out;
  }
  const song=list=>overTries("Total: note accuracy",list.map(a=>a.accuracy),"accuracy")+overTries("Total: on time",list.map(a=>a.onTime),"on time")+sections(list,"speed","speed %",true);
  const sight=list=>overTries("Note accuracy",list.map(a=>a.accuracy),"accuracy")+overTries("On time",list.map(a=>a.onTime),"on time")+sections(list,"bpm","BPM",false);
  function intervals(data){
    return group(data,x=>x.label).map(([label,list])=>{let h="";
      for(const[voice,l]of group(list,x=>x.mic?"voice":"no mic")){
        /* blocks of five answers keep single misses from swinging the line */
        const blocks=[];for(let i=0;i<l.length;i+=5)blocks.push(l.slice(i,i+5));
        h+=overTries(voice+": first-try % (per 5 answers)",blocks.map(b=>100*avg(b.map(x=>x.clean?1:0))),"first try",{xName:"group of 5"})+overTries(voice+": answer time (per 5 answers)",blocks.map(b=>avg(b.filter(x=>x.ms!=null).map(x=>x.ms/1000))||0),"seconds",{xName:"group of 5",max:0,unit:"s"});
        const each=group(l.flatMap(x=>x.ivs||[]),v=>v[0]);h+=chart(voice+": first-try % for each interval",[{name:voice,points:each.map(([n,a],i)=>[i,100*avg(a.map(v=>v[1]?1:0))])}],{labels:i=>each[i][0],bars:true,xName:"interval"})}
      return"<h4>"+esc(label)+"</h4><div class='gwrap'>"+h+"</div>"}).join("");
  }
  function improv(data){return group(data,a=>a.name).map(([n,l])=>"<h4>"+esc(n)+"</h4><div class='gwrap'>"+["overall","timing","harmony","phrasing","variety"].map(k=>overTries(k,l.map(a=>a[k]),k)).join("")+chart("Overall by tempo",[{name:"overall",points:group(l.filter(a=>a.bpm),a=>a.bpm).map(([b,a])=>[+b,avg(a.map(x=>x.overall))])}],{xName:"BPM",bars:true})+"</div>").join("")}
  return{chart,song,sight,intervals,improv};
})();
window.graphs=graphs;
