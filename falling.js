/* Falling notes (Carter, 2026-12-05: "some of my buddies don't read sheet music"): an alternative to the sheet on the
   practice screen. Notes fall toward the on-screen piano and reach it when they should be played; each bar lines up
   with its key. With the metronome on they fall in time; at your own pace they wait for you and move on as you play
   each note. The sheet stays loaded underneath (the score follower still uses it), this only draws over it.
   falling.show(o): o.box (element whose area it covers), o.keys() (svg the keys come from), o.notes() (timeline notes,
   both hands), o.hand ("right"/"left"/"both", the hands you play; the other is drawn dimmer), o.pos() (where you are,
   in quarter beats, or null to wait at the start), o.beats() (quarter beats visible above the keys), o.plain() (live
   feedback off: greys only). falling.hide() stops it. */
const falling=(()=>{
  let cv=null,o=null,raf=0,shown=0,cur=null,SB=null,drag=false,keyX=new Map(),kw=0,kAt=0;
  const NAMES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
  function keys(){const svg=o.keys&&o.keys();if(!svg)return;const r=cv.getBoundingClientRect(),k=svg.getBoundingClientRect();if(k.width===kw&&Math.abs(k.left-kAt)<.5&&keyX.size)return;kw=k.width;kAt=k.left;keyX=new Map();
    svg.querySelectorAll("rect[data-n]").forEach(e=>{const b=e.getBoundingClientRect();keyX.set(+e.getAttribute("data-n"),{x:b.left-r.left,w:b.width,black:e.classList.contains("bk")})})}
  function place(){const b=o.box.getBoundingClientRect(),p=cv.offsetParent?cv.offsetParent.getBoundingClientRect():{left:0,top:0};
    Object.assign(cv.style,{left:(b.left-p.left)+"px",top:(b.top-p.top)+"px",width:b.width+"px",height:b.height+"px"});
    const d=devicePixelRatio||1,W=Math.round(b.width*d),H=Math.round(b.height*d);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;kw=0}}
  function frame(){raf=requestAnimationFrame(frame);if(!o)return;place();keys();
    const d=devicePixelRatio||1,g=cv.getContext("2d"),W=cv.width/d,H=cv.height/d;g.setTransform(d,0,0,d,0,0);
    const plain=o.plain&&o.plain(),notes=o.notes()||[],want=o.pos();
    /* own pace jumps from note to note: ease toward it so the notes glide down */
    const target=want==null?(notes.length?Math.min(0,notes[0].at):0):want;SB=null;cur=cur==null||Math.abs(target-cur)>16?target:cur+(target-cur)*((typeof o.smooth==="function"?o.smooth():o.smooth)?.25:1);
    const ppb=H/Math.max(2,o.beats?o.beats():8),hit=H-4,y=at=>hit-(at-cur)*ppb;
    g.fillStyle="#10131a";g.fillRect(0,0,W,H);
    /* a faint lane under every C and F, and the bar lines with their numbers */
    g.fillStyle="#ffffff0a";for(const[n,k]of keyX)if(n%12===0||n%12===5)g.fillRect(k.x,0,1,H);
    const bars=o.bars?o.bars():[];g.font="11px system-ui,sans-serif";g.textBaseline="bottom";
    for(const b of bars){const yy=y(b.at);if(yy<0||yy>hit)continue;g.fillStyle="#ffffff22";g.fillRect(0,yy,W,1);g.fillStyle="#8a92a6";g.fillText(String(b.i+1),30,yy-2)}
    /* pedal marks: a bracket beside the notes, its bottom where the pedal goes down and its top where it comes up (Carter, 2026-12-06) */
    const pc=plain?"#b8bfcc":"#ffb347";for(const[a,z]of(o.pedals?o.pedals():[])){const yb=y(a),yt=y(z);if(yb<0||yt>hit)continue;const on=cur>=a&&cur<z,t2=Math.max(0,yt),b2=Math.min(hit,yb);
      g.globalAlpha=on?1:.75;g.fillStyle=pc;g.fillRect(10,t2,on?4:3,b2-t2);if(yb<=hit){g.fillRect(10,yb-3,14,3);g.font="10px system-ui,sans-serif";g.textBaseline="bottom";g.fillText("Ped",12,yb-5)}if(yt>=0)g.fillRect(10,yt,14,3);g.globalAlpha=1}
    shown=0;const hand=typeof o.hand==="function"?o.hand():o.hand,mine=n=>hand==="both"||(hand==="right")===(n.staff<=1);
    for(const n of notes){const k=keyX.get(n.midi);if(!k)continue;const top=y(n.at+n.dur),bot=y(n.at);if(bot<0||top>H)continue;
      const past=cur>=n.at+n.dur,now=cur>=n.at-.02&&!past,rh=n.staff<=1,me=mine(n);
      const col=plain?(rh?"#c9ced8":"#8d95a5"):(rh?"#4d8dff":"#2fbf71");
      g.globalAlpha=(me?1:.35)*(past?.25:1);g.fillStyle=col;const x=k.x+(k.black?0:1),w=Math.max(4,k.w-(k.black?0:2)),h=Math.max(4,bot-top-2);
      g.beginPath();g.roundRect?g.roundRect(x,top+1,w,h,4):g.rect(x,top+1,w,h);g.fill();
      if(now&&me){g.globalAlpha=1;g.strokeStyle="#fff";g.lineWidth=2;g.stroke()}
      if(h>=16&&w>=11){g.globalAlpha=me?.95:.5;g.fillStyle=k.black?"#fff":"#0b0d12";g.font="bold "+Math.min(12,w-2)+"px system-ui,sans-serif";g.textAlign="center";g.textBaseline="bottom";g.fillText(NAMES[n.midi%12].replace("♯","#").replace("♭","b"),x+w/2,top+h-1)}
      g.textAlign="left";shown++}
    g.globalAlpha=1;g.fillStyle=plain?"#9aa3b2":"#ff5a3c";g.fillRect(0,hit,W,2);
    /* the scroll bar: where you are in the whole piece; top is the beginning */
    if(o.scroll){const tot=Math.max(1,o.scroll.total()),at=o.scroll.at(),vis=H/ppb,th=Math.max(28,H*vis/(tot+vis)),tx=W-14,ty=at==null?0:Math.max(0,Math.min(1,at/tot))*(H-th);
      SB={tx,th,H,tot};g.fillStyle="#ffffff10";g.fillRect(tx,0,10,H);g.fillStyle=drag?"#9fb6ff":"#5d6578";g.beginPath();g.roundRect?g.roundRect(tx+1,ty,8,th,4):g.rect(tx+1,ty,8,th);g.fill()}
    const msg=o.idle&&o.idle();if(msg){g.fillStyle="#8a92a6";g.font="14px system-ui,sans-serif";g.textAlign="center";g.textBaseline="top";g.fillText(msg,W/2,12);g.textAlign="left"}}
  function show(opts){o=opts;cur=null;kw=0;if(!cv){cv=document.createElement("canvas");cv.id="fallCanvas";cv.style.position="absolute";cv.style.zIndex=2;cv.style.cursor="pointer";
      /* tap a bar to loop it, like tapping a measure on the sheet */
      const sbAt=e=>{const r=cv.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientY-r.top-SB.th/2)/(SB.H-SB.th)))*SB.tot};
      cv.addEventListener("pointerdown",e=>{if(!o)return;const r0=cv.getBoundingClientRect();
        if(o.scroll&&SB&&e.clientX-r0.left>=SB.tx-8){e.preventDefault();e.stopPropagation();drag=true;try{cv.setPointerCapture(e.pointerId)}catch(x){}o.scroll.drag(sbAt(e));return}
        if(!o.tap||!o.bars)return;e.preventDefault();e.stopPropagation();const r=cv.getBoundingClientRect(),H=r.height,ppb=H/Math.max(2,o.beats?o.beats():8),at=(cur||0)+(H-4-(e.clientY-r.top))/ppb;
        const b=o.bars().find(b=>at>=b.at&&at<b.at+b.length);if(b)o.tap(b.i)});
      cv.addEventListener("pointermove",e=>{if(drag&&o&&SB)o.scroll.drag(sbAt(e))});
      const up=e=>{if(!drag)return;drag=false;if(o&&SB)o.scroll.drop(sbAt(e))};cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);cv.style.borderRadius="8px"}
    o.box.parentElement.appendChild(cv);cv.hidden=false;cancelAnimationFrame(raf);frame()}
  function hide(){o=null;cancelAnimationFrame(raf);raf=0;if(cv)cv.hidden=true}
  return{show,hide,on:()=>!!o,stats:()=>({shown,pos:cur})};
})();
window.falling=falling;
