/* Music library: loading, MusicXML parsing, storage and sheet music display */
const OSMD_URL="https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.8.9/build/opensheetmusicdisplay.min.js";
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* count-in by metronome: a click on every beat, with the last beat split in two (in 4/4: quarter quarter quarter eighth eighth) */
function countWord(i,n){return i===n-1?(i+1)+" &":String(i+1)}

const db={
  open(){return this.p||(this.p=new Promise((res,rej)=>{const r=indexedDB.open("pianoLibrary",1);r.onupgradeneeded=()=>r.result.createObjectStore("pieces",{keyPath:"id"});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))},
  async run(mode,fn){const d=await this.open();return new Promise((res,rej)=>{const t=d.transaction("pieces",mode),r=fn(t.objectStore("pieces"));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error)})},
  all(){return this.run("readonly",s=>s.getAll())},put(p){return this.run("readwrite",s=>s.put(p))},del(id){return this.run("readwrite",s=>s.delete(id))}
};

/* .mxl files are zip archives holding a MusicXML file */
async function unzipScore(buf){
  const v=new DataView(buf),u=new Uint8Array(buf),dec=new TextDecoder();let e=u.length-22;
  while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw Error("Not a valid .mxl file");
  const files={};let p=v.getUint32(e+16,true);
  for(let i=0;i<v.getUint16(e+10,true);i++){
    const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),n=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
    const name=dec.decode(u.subarray(p+46,p+46+n)),start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);
    files[name]={method,data:u.subarray(start,start+size)};p+=46+n+x+c;
  }
  const read=async f=>f.method===0?dec.decode(f.data):await new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  let main;
  if(files["META-INF/container.xml"]){const m=(await read(files["META-INF/container.xml"])).match(/full-path="([^"]+)"/);if(m)main=m[1]}
  if(!files[main])main=Object.keys(files).find(k=>!k.startsWith("META-INF")&&/\.(xml|musicxml)$/i.test(k));
  if(!main)throw Error("No score found inside the .mxl file");
  return read(files[main]);
}

/* Turns MusicXML into timed notes. Times are in quarter notes. */
function parseScore(xml){
  const doc=new DOMParser().parseFromString(xml.replace(/<!DOCTYPE[^>]*>/,""),"application/xml");
  if(!doc.querySelector("score-partwise"))throw Error("This isn't a supported MusicXML score");
  const parts=[...doc.querySelectorAll("score-partwise > part")];
  /* piano music is normally one part with two staves, or two parts */
  const part=parts[0],second=parts.length===2?parts[1]:null;
  const num=(el,q)=>{const x=el.querySelector(q);return x?+x.textContent:0};
  function readPart(pt,forcedStaff){
    let div=1,beats=4,type=4,dyn="",fifths=0;const clef={1:["G",2,0],2:["F",4,0]};
    return [...pt.children].filter(m=>m.tagName==="measure").map(m=>{
      let t=0,max=0,prev=0;const tempos=[],notes=[],clefs=[1,2].map(n=>({at:0,staff:n,c:[...clef[n]]})),info={tempos,clefs,pedals:[],number:m.getAttribute("number"),notes,forward:false,backward:false,ending:null,endingStop:false};
      for(const el of m.children){
        const snd=el.tagName==="sound"?el:el.tagName==="direction"?el.querySelector("sound[tempo]"):null;if(snd&&+snd.getAttribute("tempo")>0)tempos.push({at:t,bpm:+snd.getAttribute("tempo")});
        if(el.tagName==="attributes"){if(el.querySelector("key fifths"))fifths=num(el,"key fifths");for(const c of el.querySelectorAll("clef")){const n=forcedStaff||+c.getAttribute("number")||1,v=[c.querySelector("sign").textContent,num(c,"line"),num(c,"clef-octave-change")];clef[n]=v;clefs.push({at:t,staff:n,c:v})}if(el.querySelector("divisions"))div=num(el,"divisions");if(el.querySelector("time beats")){beats=num(el,"time beats");type=num(el,"time beat-type")}}
        else if(el.tagName==="direction"){const d=el.querySelector("dynamics");if(d&&d.firstElementChild)dyn=d.firstElementChild.tagName;
          /* sustain pedal marks (for the falling notes view): start = down, stop = up, change = up and down again */
          const pd=el.querySelector("pedal"),off=el.querySelector(":scope > offset");if(pd)info.pedals.push({at:t+(off?+off.textContent/div:0),type:pd.getAttribute("type")})}
        else if(el.tagName==="backup")t-=num(el,"duration")/div;
        else if(el.tagName==="forward"){t+=num(el,"duration")/div;max=Math.max(max,t)}
        else if(el.tagName==="barline"){const r=el.querySelector("repeat");if(r)info[r.getAttribute("direction")]=true;
          const en=el.querySelector("ending");if(en){if(en.getAttribute("type")==="start")info.ending=en.getAttribute("number").split(/[ ,]+/).map(Number);else info.endingStop=true}}
        else if(el.tagName==="note"){
          if(el.querySelector("grace")||el.querySelector("cue"))continue;
          const dur=num(el,"duration")/div,chord=!!el.querySelector("chord"),at=chord?prev:t;
          if(!chord){prev=t;t+=dur;max=Math.max(max,t)}
          const p=el.querySelector("pitch");if(!p)continue;
          const midi=(num(p,"octave")+1)*12+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[p.querySelector("step").textContent]+num(p,"alter");
          const ties=[...el.querySelectorAll(":scope > tie")].map(x=>x.getAttribute("type"));
          notes.push({at,dur,midi,sp:{l:p.querySelector("step").textContent,a:num(p,"alter"),o:num(p,"octave")},staff:forcedStaff||num(el,"staff")||1,tieStart:ties.includes("start"),tieStop:ties.includes("stop"),dyn});
        }
      }
      info.fifths=fifths;info.length=max||beats*4/type;info.beats=beats;info.type=type;return info;
    });
  }
  const measures=readPart(part,second?1:0);
  if(second)readPart(second,2).forEach((m,i)=>{if(measures[i]){measures[i].notes.push(...m.notes);measures[i].pedals.push(...m.pedals);measures[i].clefs.push(...m.clefs.filter(c=>c.staff===2))}});
  const sound=doc.querySelector("sound[tempo]"),pm=doc.querySelector("per-minute");
  const title=(doc.querySelector("work-title")||doc.querySelector("movement-title")||doc.querySelector("credit-words"));
  const composer=doc.querySelector('creator[type="composer"]');
  return{title:title?title.textContent.trim():"",composer:composer?composer.textContent.trim():"",tempo:Math.round(sound?+sound.getAttribute("tempo"):pm?+pm.textContent||80:80),measures};
}

/* Order measures are played in, following simple repeats and numbered endings */
function playOrder(measures,repeats){
  const order=[];let i=0,start=0,pass=1,guard=0,skipping=false;const done=new Set();
  while(i<measures.length&&guard++<2000){
    const m=measures[i];
    if(m.forward&&start!==i){start=i;pass=1}
    if(m.ending)skipping=repeats?!m.ending.includes(pass):!m.ending.includes(Math.max(...m.ending))||m.ending.includes(1)&&m.backward;
    if(!skipping)order.push(i);
    const wasSkipping=skipping;if(m.endingStop)skipping=false;
    if(repeats&&m.backward&&!wasSkipping&&!done.has(i)){done.add(i);pass=2;i=start;continue}
    if(m.backward&&!wasSkipping){pass=1;start=i+1}
    i++;
  }
  return order;
}

/* Expected notes for a section. from/to are 0-based written measure indexes. */
/* fromAt/toAt (Carter, 2026-12-08): a loop that starts and ends on single notes. fromAt = written offset (quarters) of the
   first note kept in measure from; toAt = of the last note kept in measure to, which then ends at the next written note. */
function buildTimeline(score,{from=0,to=score.measures.length-1,repeats=false,hand="both",tempos=false,fromAt=null,toAt=null}={}){
  /* tempo in force at the start of each written measure */
  let now=score.tempo,base=null;const starts=score.measures.map(m=>{const s=now;for(const c of m.tempos||[])now=c.bpm;return s});
  const notes=[],other=[],bars=[],pedals=[],open={};let t=0;
  for(const i of playOrder(score.measures,repeats)){
    if(i<from||i>to)continue;
    const m=score.measures[i],changes=tempos?m.tempos||[]:[];
    let opening=tempos?starts[i]:score.tempo;for(const c of changes)if(c.at<.001)opening=c.bpm;if(base===null)base=opening;
    /* stretch written time so that slower passages take longer, measured in beats at the opening tempo */
    const warp=x=>{let from=0,bpm=opening,sum=0;for(const c of changes){if(c.at>=x)break;sum+=(c.at-from)*base/bpm;from=c.at;bpm=c.bpm}return sum+(x-from)*base/bpm};
    let written=m.length;if(toAt!=null&&i===to){const nx=m.notes.filter(n=>n.at>toAt+.001).map(n=>n.at);if(nx.length)written=Math.min(...nx)}
    const length=warp(written);bars.push({i,at:t,length,written,warp,beats:m.beats,type:m.type});
    for(const p of m.pedals||[])pedals.push({at:t+warp(Math.max(0,Math.min(m.length,p.at))),type:p.type});
    for(const n of [...m.notes].sort((a,b)=>a.at-b.at)){
      if((fromAt!=null&&i===from&&n.at<fromAt-.001)||(toAt!=null&&i===to&&n.at>toAt+.001))continue;
      const key=n.staff+":"+n.midi;
      const dur=warp(n.at+n.dur)-warp(n.at);
      if(n.tieStop&&open[key]){open[key].dur+=dur;if(!n.tieStart)delete open[key];continue}
      const x={at:t+warp(n.at),dur,midi:n.midi,staff:n.staff,m:i,rel:n.at,dyn:n.dyn,sp:n.sp};
      if(n.tieStart)open[key]=x;
      const mine=hand==="both"||(hand==="right"?n.staff===1:n.staff>1);
      (mine?notes:other).push(x);
    }
    t+=length;
  }
  const by=(a,b)=>a.at-b.at||a.midi-b.midi;
  /* pedal marks as spans [down, up] in beats: a "change" lifts and presses again; one left down ends with the section */
  const spans=[];let down=null;for(const p of pedals.sort((a,b)=>a.at-b.at)){if(p.type==="start"){if(down===null)down=p.at}else if(p.type==="stop"){if(down!==null)spans.push([down,p.at]);down=null}else if(p.type==="change"){if(down!==null)spans.push([down,p.at]);down=p.at}}
  if(down!==null)spans.push([down,t]);
  return{notes:notes.sort(by),other:other.sort(by),bars,pedals:spans,length:t,base:base||score.tempo};
}

let osmdLoading=null;
function loadOSMD(){
  if(window.opensheetmusicdisplay)return Promise.resolve();
  return osmdLoading||(osmdLoading=new Promise((res,rej)=>{const s=document.createElement("script");s.src=OSMD_URL;s.onload=res;s.onerror=()=>{osmdLoading=null;s.remove();rej(Error("offline"))};document.head.appendChild(s);setTimeout(()=>rej(Error("timeout")),15000)}).catch(e=>{osmdLoading=null;throw e}));
}

/* Draws a score into box. Falls back to a plain note list if the notation library can't load. */
async function showSheet(box,xml,score,{names=false}={}){
  const token={};box._token=token;box.innerHTML='<div class="sheetNote">Loading sheet music…</div>';
  const view={osmd:null,box,score,ghosts:[]};
  try{
    await loadOSMD();if(box._token!==token)return view;
    box.innerHTML="";const holder=document.createElement("div");box.appendChild(holder);
    const osmd=new window.opensheetmusicdisplay.OpenSheetMusicDisplay(holder,{autoResize:false,backend:"svg",drawTitle:false,drawComposer:false,drawPartNames:false,drawingParameters:"compacttight"});
    await osmd.load(xml);if(box._token!==token)return view;
    osmd.zoom=box.clientWidth<600?.65:box.clientWidth<1100?.85:1;osmd.render();view.osmd=osmd;view.holder=holder;
  }catch(e){
    if(box._token!==token)return view;
    const N_=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"],nm=n=>N_[n%12]+(Math.floor(n/12)-1);
    box.innerHTML='<div class="sheetNote">Sheet music couldn’t load (it needs an internet connection). Showing note names instead.</div><div class="plain">'+score.measures.map((m,i)=>{
      const line=s=>{const g={};m.notes.filter(n=>(s===1?n.staff===1:n.staff>1)).forEach(n=>(g[n.at]=g[n.at]||[]).push(nm(n.midi)));return Object.keys(g).sort((a,b)=>a-b).map(k=>g[k].join("+")).join(" · ")||"rest"};
      return`<div class="pm" data-m="${i}"><b>${i+1}</b><span>R: ${line(1)}</span><span>L: ${line(2)}</span></div>`}).join("")+"</div>";
  }
  return view;
}
/* "fit" shrinks the music until the whole piece fits its window (down to a readable limit), otherwise a fixed zoom */
function sizeSheet(view,size){
  if(!view||!view.osmd)return;const o=view.osmd,box=view.box;
  const draw=z=>{o.zoom=z;o.render()};
  if(size!=="fit"){draw(+size||1);redrawGhosts(view);return}
  let z=1.2;draw(z);
  for(let i=0;i<5&&box.clientHeight&&view.holder.offsetHeight>box.clientHeight&&z>.55;i++){z=Math.max(.55,z*Math.max(.75,Math.sqrt(box.clientHeight/view.holder.offsetHeight)*.97));draw(z)}
  redrawGhosts(view);
}
/* position of a written measure inside the rendered sheet, in pixels */
/* practising one hand (Carter, 2026-12-06): highlights cover only that hand's staff; view.staffOf() gives 1, 2 or null.
   all=true gives the whole system (for finding the clicked measure) */
function measureBox(view,i,all){
  try{let list=view.osmd.GraphicSheet.MeasureList[i].filter(Boolean);const st=!all&&view.staffOf&&view.staffOf();if(st&&list.length>1&&list[st-1])list=[list[st-1]];const z=10*view.osmd.zoom,a=list[0].PositionAndShape,b=list[list.length-1].PositionAndShape;
    const left=a.AbsolutePosition.x*z,top=a.AbsolutePosition.y*z-8;return{left,top,width:a.Size.width*z,height:(b.AbsolutePosition.y+4)*z+8-top}}catch(e){return null}
}
/* keep the current line near the top of the sheet window, so the next line is visible too */
function follow(view,top,height){const box=view.box,seen=box.scrollTop;if(top<seen+4||top+height>seen+box.clientHeight*.7)box.scrollTop=Math.max(0,top-24)}
/* highlight the measure being played and scroll to it */
function markMeasure(view,i){
  if(!view||!view.box)return;
  view.box.querySelectorAll(".pm").forEach(e=>{const on=+e.dataset.m===i;e.classList.toggle("now",on);if(on)follow(view,e.offsetTop,e.offsetHeight)});
  if(view.osmd){const r=measureBox(view,i);if(r){let hl=view.hl;if(!hl){hl=view.hl=document.createElement("div");hl.className="hl"}
    if(!hl.isConnected)view.holder.appendChild(hl);
    for(const k in r)hl.style[k]=r[k]+"px";follow(view,view.holder.offsetTop+r.top,r.height)}}
}
/* playhead (Carter, 2026-12-06): with a BPM set, a bar runs across each measure showing exactly where the music is.
   get() returns the running try ({tl, pos()}) or null; the bar goes when it returns null. */
function playhead(view,get){
  if(!view||!view.osmd)return;view.phGet=get;if(view.ph)return;const bar=document.createElement("div");bar.className="playhead";bar.hidden=true;view.holder.appendChild(bar);view.ph=bar;
  const step=()=>{const r=view.ph===bar&&bar.isConnected?view.phGet():null;if(!r){bar.remove();if(view.ph===bar)view.ph=null;return}
    try{const p=r.pos(),tl=r.tl;let b=null;for(const x of tl.bars)if(p>=x.at)b=x;
      if(p<0||!b||p>tl.length){bar.hidden=true}else{const rel=Math.min(b.written??b.length,(p-b.at)*((b.written??b.length)/(b.length||1))),x=sheetX(view,b.i,rel),box=measureBox(view,b.i);
        if(x==null||!box)bar.hidden=true;else{const u=10*view.osmd.zoom;Object.assign(bar.style,{left:(x*u-1)+"px",top:box.top+"px",height:box.height+"px"});bar.hidden=false}}}catch(e){bar.hidden=true}
    requestAnimationFrame(step)};
  requestAnimationFrame(step)}
/* tempo bands (Carter, 2026-12-06): a light band over measures where you slowed down or sped up, labelled on its first
   measure (e.g. "↘ 96 → 84"). list: [{from, to, label, kind:"slow"|"fast"}] */
function setTempoBands(view,list){if(!view||!view.holder)return;view.holder.querySelectorAll(".tempoBand").forEach(e=>e.remove());view.tb=list||[];
  for(const b of view.tb)for(let i=b.from;i<=b.to;i++){const r=measureBox(view,i);if(!r)continue;const d=document.createElement("div");d.className="tempoBand "+(b.kind||"slow");
    for(const k in r)d.style[k]=r[k]+"px";if(i===b.from&&b.label){const l=document.createElement("span");l.className="tbLabel";l.textContent=b.label;d.appendChild(l)}view.holder.appendChild(d)}}
/* shade the chosen measures */
function shadeMeasures(view,from,to){
  if(!view||!view.box)return;
  view.box.querySelectorAll(".pm").forEach(e=>e.classList.toggle("sel",+e.dataset.m>=from&&+e.dataset.m<=to));
  if(view.osmd){view.holder.querySelectorAll(".range").forEach(e=>e.remove());
    for(let i=from;i<=to;i++){const r=measureBox(view,i);if(!r)continue;const d=document.createElement("div");d.className="range";for(const k in r)d.style[k]=r[k]+"px";view.holder.appendChild(d)}}
}
/* which written measure was clicked */
function measureAt(view,event){
  const plain=event.target.closest&&event.target.closest(".pm");if(plain)return+plain.dataset.m;
  if(!view||!view.osmd)return null;
  const h=view.holder.getBoundingClientRect(),x=event.clientX-h.left,y=event.clientY-h.top;
  for(let i=0;i<view.osmd.GraphicSheet.MeasureList.length;i++){const r=measureBox(view,i,true);if(r&&x>=r.left&&x<=r.left+r.width&&y>=r.top-14&&y<=r.top+r.height+14)return i}
  return null;
}
/* how far the engraver moved this note's head sideways (Carter, 2026-12-07): in a chord with notes a step apart one
   head sits on the other side of the stem, and the timing copy should sit on its own note. Pixels, 0 if not moved. */
/* cached per note and zoom (Carter, 2026-12-08: reading every head's position on every played note made playing very slow) */
function headShift(view,t){
  const key=view.osmd.zoom+"|"+t.m+"|"+t.rel+"|"+t.midi,c=view.hsC||(view.hsC=new Map());if(view.hsO!==view.osmd.GraphicSheet){view.hsO=view.osmd.GraphicSheet;c.clear()}
  if(c.has(key))return c.get(key);const v=headShift0(view,t);c.set(key,v);return v}
function headShift0(view,t){
  try{for(const gm of view.osmd.GraphicSheet.MeasureList[t.m])if(gm)for(const se of gm.staffEntries){if(Math.abs(se.relInMeasureTimestamp.RealValue*4-t.rel)>.01)continue;
    for(const ve of se.graphicalVoiceEntries)for(const g of ve.notes){if(g.sourceNote.halfTone+12!==t.midi)continue;
      const el=g.getSVGGElement&&g.getSVGGElement(),hs=el?[...el.querySelectorAll(".vf-notehead")]:[];if(hs.length<2||g.vfnoteIndex==null||g.vfnoteIndex>=hs.length)return 0;
      const xs=hs.map(h=>h.getBoundingClientRect().left);return xs[g.vfnoteIndex]-Math.min(...xs)}}}catch(e){}
  return 0}
function colorNote(view,note,color){
  if(!view||!view.osmd)return;
  try{for(const gm of view.osmd.GraphicSheet.MeasureList[note.m])if(gm)for(const se of gm.staffEntries)for(const ve of se.graphicalVoiceEntries)for(const g of ve.notes){
    const s=g.sourceNote;if(s.halfTone+12!==note.midi||Math.abs(se.relInMeasureTimestamp.RealValue*4-note.rel)>.01)continue;
    const el=g.getSVGGElement();if(el)el.querySelectorAll("path").forEach(p=>{p.style.fill=color||"";p.style.stroke=color||""})}}catch(e){}
}

/* ---- the note you actually played, drawn in red on the staff ---- */
function spell(midi,fifths){
  const flat=fifths<0,sharps="FCGDAEB".slice(0,Math.max(0,fifths)),flats="BEADGCF".slice(0,Math.max(0,-fifths)),keyAlter=l=>sharps.includes(l)?1:flats.includes(l)?-1:0,base={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  const options=[];for(const l of "CDEFGAB")for(const a of[0,1,-1])if((base[l]+a-midi%12+24)%12===0)options.push({l,a});
  const o=options.find(x=>x.a===keyAlter(x.l))||options.find(x=>x.a===0)||options.find(x=>x.a===(flat?-1:1))||options[0];
  const octave=Math.round((midi-base[o.l]-o.a)/12)-1;
  return{letter:o.l,alter:o.a,octave,d:octave*7+"CDEFGAB".indexOf(o.l),sign:o.a===keyAlter(o.l)?"":o.a===1?"♯":o.a===-1?"♭":"♮",name:o.l+(o.a===1?"♯":o.a===-1?"♭":"")+octave}
}
const topLine=([sign,line,shift])=>(sign==="F"?3*7+3+(5-line)*2:sign==="C"?4*7+(5-line)*2:4*7+4+(5-line)*2)+7*(shift||0);
function drawGhost(view,g){
  const m=view.score&&view.score.measures[g.m];if(!m)return;const s=spell(g.midi,m.fifths||0);
  if(!view.osmd){const row=view.box.querySelector('.pm[data-m="'+g.m+'"]');if(row){const e=document.createElement("em");e.className="ghostName";e.textContent="✗ "+s.name;row.appendChild(e)}return}
  try{
    const staves=view.osmd.GraphicSheet.MeasureList[g.m],staff=staves[g.staff-1]?g.staff:1,gm=staves[staff-1],u=10*view.osmd.zoom,box=gm.PositionAndShape;
    const pts=[];for(const x of staves.filter(Boolean))for(const e of x.staffEntries||[])if(e.relInMeasureTimestamp)pts.push([e.relInMeasureTimestamp.RealValue*4,e.PositionAndShape.AbsolutePosition.x]);
    /* one x per time: a whole-measure rest in the other staff sits mid-bar, so take the leftmost entry at each time */
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);for(let i=pts.length-1;i>0;i--)if(Math.abs(pts[i][0]-pts[i-1][0])<1e-6)pts.splice(i,1);const end=[m.length,box.AbsolutePosition.x+box.Size.width];
    let x;if(!pts.length)x=box.AbsolutePosition.x+box.Size.width*g.rel/m.length;
    else{let lo=pts[0],hi=end;for(const p of pts){if(p[0]<=g.rel)lo=p;else{hi=p;break}}x=hi[0]>lo[0]?lo[1]+(hi[1]-lo[1])*Math.max(0,Math.min(1,(g.rel-lo[0])/(hi[0]-lo[0]))):lo[1]}
    const clef=m.clefs.filter(c=>c.staff===staff&&c.at<=g.rel+.01).pop(),top=topLine(clef?clef.c:staff===1?["G",2,0]:["F",4,0]);
    const y=d=>(box.AbsolutePosition.y+(top-d)*.5)*u,add=(cls,l,t,w,h,text)=>{const e=document.createElement("div");e.className="ghost "+cls;Object.assign(e.style,{left:l+"px",top:t+"px",width:w+"px",height:h+"px"});if(text){e.textContent=text;e.style.fontSize=2*u+"px";e.style.lineHeight=h+"px"}view.holder.appendChild(e)};
    for(let d=top+2;d<=s.d;d+=2)add("ledger",x*u-.4*u,y(d),2*u,1.5);
    for(let d=top-10;d>=s.d;d-=2)add("ledger",x*u-.4*u,y(d),2*u,1.5);
    add("head",x*u,y(s.d)-.5*u,1.25*u,u);
    if(s.sign)add("sign",x*u-1.3*u,y(s.d)-u,1.2*u,2*u,s.sign);
  }catch(e){}
}
/* pick the staff: the practiced hand, otherwise whichever hand's nearby notes are closest in pitch */
function ghost(view,{m,midi,rel},hand="both"){
  if(!view||!view.score||!view.score.measures[m])return;const bar=view.score.measures[m];
  let staff=hand==="right"?1:hand==="left"?2:0;
  if(!staff){let best=1e9;for(const n of bar.notes){const cost=Math.abs(n.midi-midi)+3*Math.abs(n.at-rel);if(cost<best){best=cost;staff=n.staff>1?2:1}}if(!staff)staff=midi>=60?1:2}
  const g={m,midi,rel:Math.max(0,Math.min(bar.length-.05,rel)),staff};view.ghosts.push(g);drawGhost(view,g)
}
/* ---- timing marks (Carter, 2026-12-05): with feedback on, a thin line through each note where it should be played,
   and a copy of the note placed where it was played (live, during a try) or where your average timing falls (otherwise):
   left of the line = early, right = late ---- */
function sheetX(view,m,rel,depth=0){
  const sc=view.score,ms=view.osmd.GraphicSheet.MeasureList;if(!sc||!sc.measures[m]||!ms[m])return null;const bar=sc.measures[m];
  if(rel>=bar.length-.001&&ms[m+1]&&sc.measures[m+1]&&depth<2)return sheetX(view,m+1,rel-bar.length,depth+1);
  if(rel<0&&m>0&&ms[m-1]&&depth<2)return sheetX(view,m-1,sc.measures[m-1].length+rel,depth+1);
  const staves=ms[m].filter(Boolean),box=staves[0].PositionAndShape,pts=[];
  for(const x of staves)for(const e of x.staffEntries||[])if(e.relInMeasureTimestamp)pts.push([e.relInMeasureTimestamp.RealValue*4,e.PositionAndShape.AbsolutePosition.x]);
  /* one x per time: a whole-measure rest in the other staff sits mid-bar, so take the leftmost entry at each time */
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);for(let i=pts.length-1;i>0;i--)if(Math.abs(pts[i][0]-pts[i-1][0])<1e-6)pts.splice(i,1);let end=[bar.length,box.AbsolutePosition.x+box.Size.width];
  /* after the last note of a measure, head for the next measure's first note when it's on the same line (Carter, 2026-12-08:
     the playhead lagged at the barline instead of moving on to the next note) */
  try{const nx=ms[m+1]&&ms[m+1].filter(Boolean)[0];if(nx&&sc.measures[m+1]&&depth<2&&Math.abs(nx.PositionAndShape.AbsolutePosition.y-box.AbsolutePosition.y)<1){const x=sheetX(view,m+1,0,depth+1);if(x!=null&&x>end[1])end=[bar.length,x]}}catch(e){}
  if(!pts.length)return box.AbsolutePosition.x+box.Size.width*Math.max(0,rel)/bar.length;
  if(rel<pts[0][0])return pts[0][1]-(pts[0][0]-rel)/Math.max(.25,pts[0][0])*Math.max(0,pts[0][1]-box.AbsolutePosition.x);
  let lo=pts[0],hi=end;for(const p of pts){if(p[0]<=rel+1e-6)lo=p;else{hi=p;break}}
  return hi[0]>lo[0]?lo[1]+(hi[1]-lo[1])*Math.max(0,Math.min(1,(rel-lo[0])/(hi[0]-lo[0]))):lo[1]}
function drawTiming(view,t){
  if(!view.osmd)return;
  try{const staves=view.osmd.GraphicSheet.MeasureList[t.m],staff=staves[t.staff-1]?t.staff:1,gm=staves[staff-1],u=10*view.osmd.zoom,top=gm.PositionAndShape.AbsolutePosition.y*u;
    const x0=sheetX(view,t.m,t.rel);if(x0==null)return;const head=headShift(view,t),X0=x0*u+head;
    const add=(cls,l,tp,w,h,title)=>{const e=document.createElement("div");e.className="tmk "+cls;e.dataset.tk=t.m+"|"+t.rel+"|"+t.midi;Object.assign(e.style,{left:l+"px",top:tp+"px",width:w+"px",height:h+"px"});if(title)e.dataset.tip=title;view.holder.appendChild(e);return e};
    add("tmLine",X0-.75,top-1.5*u,1.5,7*u);
    if(t.off==null)return;
    /* the spacing around the note itself (pixels per beat), so an offset never jumps across a bar line's padding */
    const len=view.score.measures[t.m].length,step=t.rel+.5<=len-.001?.5:-.5,xs=sheetX(view,t.m,t.rel+step),ppq=xs==null?2*u:Math.max(.5*u,Math.abs(xs-x0)*u/Math.abs(step));
    /* snapped to the grid (1/8 of the piece's smallest division) and stopped at the edge (timing-place.js) */
    const pl=t.grid&&window.timingPlace?timingPlace.place(t.q,t.grid):{q:t.q,past:false};
    const X1=X0+pl.q*ppq,kind=Math.abs(t.off)<=30?"ok":t.off<0?"early":"late";
    const tip=(t.off===0?"on time":Math.abs(t.off)+" ms "+(t.off<0?"early":"late"))+(t.live?" (this try)":" on average"+(t.n?" ("+t.n+" tr"+(t.n>1?"ies":"y")+")":""))+(pl.past?" · past the edge, shown at the edge":"")+(t.pastN?" · "+t.pastN+" tr"+(t.pastN>1?"ies":"y")+" past the edge":"")+(t.slips&&!t.live?" · "+t.slips+" slip"+(t.slips>1?"s":"")+" (one-offs, counted only a little)":"")+(t.desc&&!t.live?"\n"+t.desc:"");
    /* a copy of the note, on its own line or space, moved sideways in proportion to how early or late it was (Carter) */
    /* on the line or space the score writes it (a written A♭ sits on A, not G♯; Carter, 2026-12-06) */
    const bar=view.score.measures[t.m],sp=t.sp?{d:t.sp.o*7+"CDEFGAB".indexOf(t.sp.l)}:spell(t.midi,bar.fifths||0),clef=(bar.clefs||[]).filter(c=>c.staff===staff&&c.at<=t.rel+.01).pop(),tl=topLine(clef?clef.c:staff===1?["G",2,0]:["F",4,0]);
    const box=gm.PositionAndShape,y=d=>(box.AbsolutePosition.y+(tl-d)*.5)*u,hy=y(sp.d);
    if(Math.abs(X1-X0)>=1)add("tmBar "+kind,Math.min(X0,X1),hy-1,Math.abs(X1-X0),2);
    for(let d=tl+2;d<=sp.d;d+=2)add("tmLedger "+kind,X1-1.05*u,y(d),2.1*u,1.2);
    for(let d=tl-10;d>=sp.d;d-=2)add("tmLedger "+kind,X1-1.05*u,y(d),2.1*u,1.2);
    /* hover the copy, or the written note itself, to read its timing in words (Carter, 2026-12-06) */
    const nm=t.sp?t.sp.l+({"-2":"𝄫","-1":"♭","1":"♯","2":"𝄪"}[t.sp.a||0]||"")+t.sp.o:"",
      head2="Measure "+(t.m+1)+" "+(staff>1?"left hand":"right hand")+(nm?", "+nm:""),full=head2+"\n"+(t.desc&&!t.live?t.desc[0].toUpperCase()+t.desc.slice(1)+"\n":"")+tip.replace("\n"+(t.desc||"\u0000"),"");
    add("tmHead "+kind+(t.live?" live":"")+(pl.past?" past":""),X1-.62*u,hy-.5*u,1.25*u,u,full);
    if(!t.live)add("tmHot",X0-1.1*u,hy-1.1*u,2.2*u,2.2*u,full);
    if(pl.past){const e=add("tmPast "+kind,pl.q<0?X1-1.9*u:X1+.7*u,hy-.75*u,1.2*u,1.5*u,tip);e.textContent=pl.q<0?"‹":"›";e.style.fontSize=1.5*u+"px";e.style.lineHeight=1.5*u+"px"}}catch(e){console.warn("timing mark",e)}
}
/* the hover box for timing marks: shows at once, follows the mouse */
(()=>{let box=null;const hide=()=>{if(box)box.hidden=true};
  document.addEventListener("mousemove",e=>{const t=e.target.closest&&e.target.closest(".tmk[data-tip]");if(!t){hide();return}
    if(!box){box=document.createElement("div");box.className="tmTip";document.body.appendChild(box)}
    if(box.dataset.for!==t.dataset.tip){box.dataset.for=t.dataset.tip;const[h,...rest]=t.dataset.tip.split("\n");box.innerHTML="";const b=document.createElement("b");b.textContent=h;box.appendChild(b);for(const r of rest){const d=document.createElement("div");d.textContent=r;box.appendChild(d)}}
    box.hidden=false;const W=box.offsetWidth,H=box.offsetHeight;box.style.left=Math.min(innerWidth-W-8,e.clientX+14)+"px";box.style.top=(e.clientY+18+H>innerHeight?e.clientY-H-10:e.clientY+18)+"px"});
  document.addEventListener("scroll",hide,true)})();
function wipeTiming(view){if(view&&view.box)view.box.querySelectorAll(".tmk").forEach(e=>e.remove())}
function setTiming(view,list){if(!view)return;view.tm=list||[];wipeTiming(view);
  /* read every head position first, then draw: reading between drawing forced the page to lay out again each time */
  if(view.osmd)for(const t of view.tm)try{headShift(view,t)}catch(e){}
  for(const t of view.tm)drawTiming(view,t)}
/* redraw one note's marks only (a note just played) */
function redrawTiming(view,t){if(!view||!view.box)return;const k=t.m+"|"+t.rel+"|"+t.midi;view.box.querySelectorAll('.tmk[data-tk="'+k+'"]').forEach(e=>e.remove());drawTiming(view,t)}
function wipeGhosts(view){if(view&&view.box)view.box.querySelectorAll(".ghost,.ghostName").forEach(e=>e.remove())}
function clearGhosts(view){wipeGhosts(view);if(view&&view.ghosts)view.ghosts.length=0}
function redrawGhosts(view){wipeGhosts(view);for(const g of view.ghosts||[])drawGhost(view,g);if(view&&view.tm)setTiming(view,view.tm);if(view&&view.tb)setTempoBands(view,view.tb)}

/* full screen button shared by the practice screens */
function toggleFull(){if(document.fullscreenElement)document.exitFullscreen();else{const p=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();p&&p.catch(()=>{})}}
/* full screen is app-wide (top bar button), so switching modes or going back to setup keeps it on; Esc or the button turns it off */
function leaveFull(){}
document.addEventListener("fullscreenchange",()=>document.querySelectorAll(".fsBtn").forEach(b=>b.textContent=document.fullscreenElement?"✕ Exit full screen":"⛶ Full screen"));

const library=(()=>{
  let pieces=[],ready=null;
  async function init(){
    try{pieces=await db.all()}catch(e){pieces=[]}
    let seeded;try{seeded=localStorage.getItem("minuetAdded")}catch(e){}
    if(!pieces.some(p=>p.id==="minuet")&&!seeded)try{
      const r=await fetch("minuet.mxl");if(!r.ok)throw 0;
      const p={id:"minuet",name:"Minuet in G (Petzold)",xml:await unzipScore(await r.arrayBuffer()),added:Date.now()};
      pieces.push(p);await db.put(p);try{localStorage.setItem("minuetAdded","1")}catch(e){}
    }catch(e){}
  }
  async function add(file){
    const buf=await file.arrayBuffer(),head=new Uint8Array(buf,0,Math.min(2,buf.byteLength));
    const xml=head[0]===80&&head[1]===75?await unzipScore(buf):new TextDecoder(head[0]===255?"utf-16le":head[0]===254?"utf-16be":"utf-8").decode(buf);
    const score=parseScore(xml);if(!score.measures.some(m=>m.notes.length))throw Error("No notes found in this score");
    const p={id:"p"+Date.now(),name:score.title||file.name.replace(/\.\w+$/,""),xml,added:Date.now()};pieces.push(p);
    try{await db.put(p)}catch(e){throw Error("Loaded, but this browser couldn't save it")}
    return p;
  }
  return{ready(){return ready||(ready=init())},list:()=>pieces,get:id=>pieces.find(p=>p.id===id),add,
    async rename(p,name){p.name=name;await db.put(p)},
    async remove(p){pieces.splice(pieces.indexOf(p),1);await db.del(p.id)},
    async restore(list){for(const p of list){await db.put(p);const i=pieces.findIndex(x=>x.id===p.id);if(i>=0)pieces[i]=p;else pieces.push(p)}}};
})();
