/* Raw timeline (Carter, 2026-12-13): every key exactly as the machine logged it, to check what the app receives.
   Up the side: a grand staff, each note on its own line or space (black keys written with ♯, middle C and above on the
   treble staff, by pitch alone). Across: real time only, 1 to 1, with a mark every 100 ms and a number every second, and a red line where each quarter note would land at 60 BPM in 4/4 (thicker each measure).
   No bars, beats, note values, hands, chords, rolls or names: nothing the app decides about the notes is shown.
   Each note stretches right (a bar the height of the notehead) for as long as the key was held; the strip at the bottom = sustain pedal down.
   Shows what is being played now (Live) or any saved piece (matrixTag.passages(), your own playing only). */
(function(){
  const SET={BPM:60,BEATS:4,PX:0.4,ZOOMS:[0.1,0.2,0.4,0.8,1.6],IDLE:8000,MAX:3000};/* PX = pixels per ms (100 ms = 40 px) */
  let px=SET.PX,live={t0:null,last:0,notes:[],ped:[]},sel="live",el=null,timer=null,pend=false;
  /* ---- the live log: presses, releases and pedal moves at the MIDI event time ---- */
  function fresh(t){if(live.t0==null||t-live.last>SET.IDLE&&!live.notes.some(n=>n.dur==null)){live={t0:t,last:t,notes:[],ped:live.pedDown?[[0,1]]:[],pedDown:live.pedDown}}}
  function on(midi,v,t){fresh(t);live.last=t;if(live.notes.length<SET.MAX)live.notes.push({t:t-live.t0,midi,v:v||0,dur:null});later()}
  function off(midi,t){if(live.t0==null)return;for(let i=live.notes.length-1;i>=0;i--){const n=live.notes[i];if(n.midi===midi&&n.dur==null){n.dur=Math.max(0,t-live.t0-n.t);break}}live.last=Math.max(live.last,t);later()}
  function pedal(d,t){live.pedDown=!!d;if(live.t0==null)return;live.ped.push([Math.max(0,t-live.t0),d?1:0]);later()}
  function later(){if(!el||el.hidden||sel!=="live"||pend)return;pend=true;requestAnimationFrame(()=>{pend=false;draw(true)})}
  /* ---- the notes to draw ---- */
  const saved=()=>window.matrixTag&&matrixTag.passages?matrixTag.passages().filter(p=>p.s!=="xml"&&p.notes&&p.notes.length).sort((a,b)=>b.d-a.d):[];
  function source(){if(sel==="live"){const now=live.t0==null?0:performance.now()-live.t0;return{notes:live.notes,ped:live.ped,now}}
    const p=saved().find(x=>x.id===sel);if(!p)return{notes:[],ped:[],now:0};
    return{notes:p.notes.map(([t,midi,dur,v])=>({t,midi,dur,v})),ped:p.ped||[],now:null}}
  /* staff position, all black keys as sharps: C=0 D=1 E=2 F=3 G=4 A=5 B=6, 7 a step per octave */
  const STEP=[0,0,1,1,2,3,3,4,4,5,5,6],SHARP=[0,1,0,1,0,0,1,0,1,0,1,0];
  const step=m=>(Math.floor(m/12)-1)*7+STEP[m%12];
  const NAMES=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"],nameOf=m=>NAMES[m%12]+(Math.floor(m/12)-1);
  const Y=(st,tr)=>(tr?110:190)-(st-(tr?30:18))*5;/* treble bottom line E4 = step 30, bass bottom line G2 = step 18 */
  const L0=70;/* where time 0 starts, after the clefs */
  /* the levels, top to bottom (Carter, 2026-12-13): each note moves BACK to the mark before its press, so it is only as
     specific as the bucket it lands in; notes in one bucket stack as a chord on its mark, a key pressed twice in one bucket
     is drawn once; bucket rows show noteheads only. Raw = the real press, held length, 100 ms marks, quarter lines, pedal */
  const LEVELS=[["Whole",4],["Half",2],["Quarter",1],["8th",1/2],["16th",1/4],["32nd",1/8],["64th",1/16],["Raw",0]];
  function svgOf(src){const{notes,ped,now}=src,end=n=>n.dur!=null?n.t+n.dur:(now!=null?Math.max(n.t,now):n.t);
    const tMax=Math.max(1000,...notes.map(end),...ped.map(p=>p[0]),now||0),W=L0+tMax*px+60,X=t=>L0+t*px,q=60000/SET.BPM;
    const ys=notes.map(n=>Y(step(n.midi),n.midi>=60)),lo=Math.min(40,...ys.map(y=>y-20)),hi=Math.max(220,...ys.map(y=>y+20)),RH=hi-lo+44;
    const line=(x1,y1,x2,y2,c="#000",w=1)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"/>`;
    const head=(n,x,dy,i,l,extra)=>{const tr=n.midi>=60,b=tr?30:18,st=step(n.midi),y=Y(st,tr)+dy;let o="";
      for(let k=b-2;k>=st;k-=2)o+=line(x-9,Y(k,tr)+dy,x+9,Y(k,tr)+dy);for(let k=b+10;k<=st;k+=2)o+=line(x-9,Y(k,tr)+dy,x+9,Y(k,tr)+dy);
      return o+`<g class="rwN" data-i="${i}" data-l="${l}">${extra?extra(y):""}`+(SHARP[n.midi%12]?`<text x="${x-14}" y="${y+5}" font-size="14" text-anchor="middle">♯</text>`:"")+
        `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="4.2" fill="#000"/><rect x="${x-8}" y="${y-7}" width="16" height="14" fill="transparent"/></g>`};
    let all="";
    LEVELS.forEach(([name,f],l)=>{const dy=l*RH-lo+6,raw=!f,size=f*q;let o="";
      o+=`<text x="4" y="${lo+dy+12}" font-size="13" font-weight="700" fill="#333">${name}${raw?"":" ("+(size>=1000?size/1000+" s":size+" ms")+")"}</text>`;
      if(raw){for(let t=0;t<=tMax+100;t+=100){const x=X(t),sec=t%1000===0;o+=line(x,lo+dy+16,x,hi+dy+30,sec?"#c3c8d2":"#e3e6ec",sec?1:.6);if(sec)o+=`<text x="${x+3}" y="${lo+dy+26}" font-size="11" fill="#667">${t/1000} s</text>`}
        /* where each quarter note would land at SET.BPM in SET.BEATS/4 from the first press: a red line per beat, thicker each measure */
        for(let k=0;k*q<=tMax+q;k++){const x=X(k*q),bar=k%SET.BEATS===0;o+=`<line class="rwBeat" x1="${x}" y1="${lo+dy+30}" x2="${x}" y2="${hi+dy+30}" stroke="#e5484d" stroke-width="${bar?2.2:1}" opacity="${bar?.85:.6}"/>`}}
      else for(let k=0;k*size<=tMax+size;k++){const x=X(k*size),bar=Math.abs(k*size/(q*SET.BEATS)-Math.round(k*size/(q*SET.BEATS)))<1e-9;
        o+=`<line class="rwMark" x1="${x}" y1="${lo+dy+16}" x2="${x}" y2="${hi+dy}" stroke="#e5484d" stroke-width="${bar?2:.8}" opacity="${bar?.8:.5}"/>`}
      for(const tr of[true,false]){const b=tr?30:18;for(let i=0;i<5;i++)o+=line(0,Y(b+i*2,tr)+dy,W,Y(b+i*2,tr)+dy);
        o+=`<text x="26" y="${(tr?Y(b,tr)+6:Y(b+4,tr)+12)+dy}" font-size="${tr?52:40}" text-anchor="middle">${tr?"𝄞":"𝄢"}</text>`}
      o+=line(0,Y(38,true)+dy,0,Y(18,false)+dy,"#000",2);
      if(raw){let down=null;const py=hi+dy+16;o+=`<text x="4" y="${py+9}" font-size="11" fill="#667">Ped.</text>`;
        const strip=(a,b)=>o+=`<rect x="${X(a)}" y="${py}" width="${Math.max(1,(b-a)*px)}" height="10" fill="#7c3aed" opacity=".55"/>`;
        for(const[t,d]of ped){if(d&&down==null)down=t;else if(!d&&down!=null){strip(down,t);down=null}}if(down!=null)strip(down,now!=null?Math.max(down,now):tMax);
        notes.forEach((n,i)=>{const x=X(n.t),e=end(n),held=n.dur==null;
          o+=head(n,x,dy,i,l,y=>`<rect class="rwBar" x="${x}" y="${y-4}" width="${Math.max(0,X(e)-x)}" height="8" rx="4" fill="${held?"#e5484d":"#3b6fd4"}" opacity=".75"/>`)})}
      else{const seen=new Set();notes.forEach((n,i)=>{const k=Math.floor(n.t/size+1e-9),key=k+":"+n.midi;if(seen.has(key))return;seen.add(key);o+=head(n,X(k*size),dy,i,l)})}
      all+=`<g class="rwRow" data-l="${name}">${o}</g>`});
    const H=LEVELS.length*RH+20;
    return{svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">${all}</svg>`,W}}
  /* ---- the page ---- */
  function build(){el=document.getElementById("fpRaw");if(!el){el=document.createElement("div");el.id="fpRaw";el.hidden=true;el.setAttribute("role","dialog");el.setAttribute("aria-label","Raw timeline");document.body.appendChild(el)}
    el.innerHTML=`<div class="rwHead"><h2>Raw timeline · all levels</h2><select class="rwSel" aria-label="Which playing"></select><span class="rwZoom">Zoom <button type="button" data-z="-1">−</button> <button type="button" data-z="1">+</button></span><button type="button" class="rwClose">✕ Close</button></div>
      <div class="rwNote">Every key at eight levels, one above the other, all on the same real-time axis (60 BPM, 4/4). Whole … 64th: each note moves back to the mark before it (red lines; thicker = start of a measure), so notes in one bucket stack as a chord. Raw (bottom): every key exactly as the machine logged it, across by real time only (a mark every 100 ms). Red lines: where each quarter note would land at 60 BPM in 4/4, counted from the first key (thicker = start of a measure). Each note stretches right for as long as the key was held (red = still held); the purple strip is the sustain pedal. Tap a note for its numbers.</div>
      <div class="rwScroll"></div><div class="rwInfo">&nbsp;</div>`;
    el.querySelector(".rwClose").onclick=close;
    el.querySelector(".rwSel").onchange=e=>{sel=e.target.value;el.querySelector(".rwInfo").innerHTML="&nbsp;";draw(sel==="live")};
    el.querySelectorAll("[data-z]").forEach(b=>b.onclick=()=>{const i=SET.ZOOMS.indexOf(px),j=Math.max(0,Math.min(SET.ZOOMS.length-1,(i<0?2:i)+ +b.dataset.z));
      const sc=el.querySelector(".rwScroll"),mid=(sc.scrollLeft+sc.clientWidth/2-L0)/px;px=SET.ZOOMS[j];draw(false);sc.scrollLeft=Math.max(0,mid*px+L0-sc.clientWidth/2)});
    el.querySelector(".rwScroll").onclick=e=>{const g=e.target.closest(".rwN");if(!g)return;const n=source().notes[+g.dataset.i];if(!n)return;
      const L=LEVELS[+g.dataset.l],size=L[1]*60000/SET.BPM,src=source();
      let where="";if(L[1]){const k=Math.floor(n.t/size+1e-9),same=src.notes.filter(x=>x.midi===n.midi&&Math.floor(x.t/size+1e-9)===k).length;where=` · ${L[0]} row: moved back to the mark at ${(k*size/1000).toFixed(3)} s`+(same>1?` (${same} presses of this key in this bucket)`:"")}
      el.querySelector(".rwInfo").textContent=`${nameOf(n.midi)} (key ${n.midi}) · pressed at ${(n.t/1000).toFixed(3)} s · `+(n.dur==null?"still held":`held ${Math.round(n.dur)} ms`)+` · velocity ${n.v||"?"}`+where}}
  function options(){const s=el.querySelector(".rwSel"),list=saved();
    s.innerHTML=`<option value="live">Live (what you're playing now)</option>`+list.map(p=>{const d=new Date(p.d);return`<option value="${p.id}">${d.toLocaleDateString(undefined,{month:"short",day:"numeric"})} ${d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})} · ${p.notes.length} notes</option>`}).join("");
    if(sel!=="live"&&!list.some(p=>p.id===sel))sel="live";s.value=sel}
  function draw(follow){if(!el)return;const sc=el.querySelector(".rwScroll"),src=source(),atEnd=sc.scrollLeft+sc.clientWidth>=sc.scrollWidth-40;
    sc.innerHTML=src.notes.length||src.ped.length?svgOf(src).svg:`<p class="rwNone">${sel==="live"?"Play something: each key appears here as you press it.":"No notes in this piece."}</p>`;
    if(follow&&(atEnd||sel==="live"))sc.scrollLeft=sc.scrollWidth}
  function open(){if(!el)build();options();el.hidden=false;draw(true);clearInterval(timer);timer=setInterval(()=>{if(sel==="live"&&live.notes.some(n=>n.dur==null))draw(true)},100)}
  function close(){if(el)el.hidden=true;clearInterval(timer);timer=null}
  addEventListener("keydown",e=>{if(e.key==="Escape"&&el&&!el.hidden)close()});
  window.rawRoll={SET,LEVELS,on,off,pedal,open,close,svgOf,step,live:()=>live,isOpen:()=>!!el&&!el.hidden};
})();
