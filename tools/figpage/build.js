/* Builds the corpus figures page (notation + filters) from tools/out/shape-all.json and prog-all.json.
   node tools/mine-shapes.js --merge parts... --all --min 5; node tools/mine-progs.js --merge parts... --all --min 5; node tools/figpage/build.js */
const fs=require("fs");
const o=require(process.env.SHAPES||__dirname+"/../out/shape-all.json");
const order=[["pop","Pop","pop songs"],["romantic","Romantic","Romantic pieces"],["classical","Mozart","Mozart movements"]];
/* pitch-only shapes (mine-shapes.js --pitch, Carter 2026-12-16): any rhythm counts as the same shape */
const PS=fs.existsSync(__dirname+"/../out/pitch-shape-all.json")?require(__dirname+"/../out/pitch-shape-all.json"):{styles:{}};
/* long figures by their parts (mine-figures.js, Carter 2026-12-16) */
const LG=fs.existsSync(__dirname+"/../out/long-figures.json")?require(__dirname+"/../out/long-figures.json"):{styles:{}};
const P=fs.existsSync(__dirname+"/../out/prog-all.json")?require(__dirname+"/../out/prog-all.json"):{styles:{},arp:{}};
const NM=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
const spell=(m,root)=>{const v=m-root,pc=((v%12)+12)%12,oc=Math.floor((v-pc)/12)-4;return NM[pc]+(oc>0?"'".repeat(oc):",".repeat(-oc))};
const DEGS={I:0,II:2,III:4,IV:5,V:7,VI:9,VII:11};
/* a numeral as a close triad in C, root position: ii = D F A, ♭VII = B♭ D F */
function triad(rn){const m=/^([b#♭♯]*)([ivIV]+)$/.exec(rn);if(!m)return null;const acc=(m[1].match(/[#♯]/g)||[]).length-(m[1].match(/[b♭]/g)||[]).length,r=DEGS[m[2].toUpperCase()]+acc,minor=m[2]===m[2].toLowerCase();
  const root=60+((r%12)+12)%12-(r>=7?12:0);return[root,root+(minor?3:4),root+7].map(x=>spell(x,0)).join("+")}
const BVv={w:4,h:2,q:1,e:.5,s:.25,t:.125,fast:.125},beatOfVal=d=>{const m=/^(fast|[whqest])(\.*)(3?)/.exec(d||"");if(!m)return 0;let b=BVv[m[1]]*(m[2]?1.5:1);if(m[3])b*=2/3;return Math.round(b*100)/100};
const beatVal=b=>({0.5:"e",1:"q",1.5:"q.",2:"h",3:"h.",4:"w"})[b]||"h";
const DEGW={root:"root","3rd":"3rd","5th":"5th","7th":"7th","9th":"9th"};
function kinds(k){const S=P.styles[k]||{};const out={};
  out.block=(S.block||[]).map(x=>{const[h,bot,top,cl,...rest]=x.key.split("|"),len=rest.pop(),oct=rest.includes("octave");const ch=x.ex.ms.map(m=>spell(m,x.ex.root)).join("+");
    const inv={root:"Root position","3rd":"1st inversion","5th":"2nd inversion","7th":"3rd inversion"}[bot.replace("bottom ","")]||bot;
    return{h,f:"Block chord",title:inv,nt:x.ex.ms.length,bt:2*beatOfVal(len),sp:ch+" "+ch,rh:len+" "+len,sl:"top note "+top.replace("top ","")+" · "+cl+(oct?" · octave doubled":""),n:x.pieces,p:x.share}});
  out.prog=(S.prog||[]).map(x=>{const R=x.key.split(" – "),L=(x.lens&&x.lens[0]?x.lens[0][0]:"").split(" ").map(Number);const lens=R.map((_,i)=>isFinite(L[i])&&L[i]>0?L[i]:2);
    return{h:"R",f:R.length+" chords",title:R.join(" – "),nt:R.length,bt:lens.reduce((a,b)=>a+b,0),sp:R.map(triad).join(" "),rh:lens.map(beatVal).join(" "),sl:(x.lens||[]).slice(0,2).map(l=>l[0].split(" ").join("+")+" beats").join(", or ")||"varies",n:x.pieces,p:x.share,codeLab:"Usual chord lengths"}});
  out.pfig=(S.pfig||[]).map(x=>{const[prog,h,fam,slots,rhy,cyc]=x.key.split("|");const ev=x.ex.ev||[];
    return{h,f:fam,title:prog+" · "+fam,nt:ev.length,bt:ev.reduce((a,e)=>a+beatOfVal(e.val),0),sp:ev.map(e=>e.ms.map(m=>spell(m,x.ex.root)).join("+")).join(" "),rh:ev.map(e=>e.val||"e").join(" "),sl:slots+" · "+cyc,n:x.pieces,p:x.share,prog,codeLab:"Chord slots",
      /* chord names over the notes: the first note of each chord in the run (ex.chords = [{rn, n events}]) */
      lab:x.ex.chords?(()=>{const L=[];let i=0;for(const c of x.ex.chords){if(i<ev.length)L[i]=c.rn;i+=c.n}return L})():undefined}});
  return out}
const data=order.map(([k,name,unit])=>{const K=kinds(k);return{k,name,unit,pieces:o.styles[k].pieces,min:o.styles[k].min,arp:P.arp&&P.arp[k],
  kinds:{shape:o.styles[k].rows.map(r=>({h:r.hand,f:r.family,sp:r.spelled,sl:r.slots,rh:r.rhythm,n:r.pieces,p:r.share,nt:r.notes,bt:r.beats,in:r.inside?1:0,hm:r.hm})),block:K.block,prog:K.prog,pfig:K.pfig,
  long:((LG.styles[k])||[]).map(r=>({h:r.hand,f:r.family||"Figure",sp:r.spelled,rh:r.rhythm,sl:r.parts.join(" → "),codeLab:"Parts",n:r.pieces,p:r.share,nt:String(r.spelled).split(" ").length,np:r.nparts,hm:r.hm,pr:(r.progs||[]).map(x=>x[0])})),
  pshape:((PS.styles[k]||{}).rows||[]).map(r=>{const v=o.styles[k].rows.filter(x=>x.hand===r.hand&&x.spelled===r.spelled).sort((a,b)=>b.pieces-a.pieces);return{h:r.hand,f:r.family,sp:r.spelled,sl:r.slots,rh:"",n:r.pieces,p:r.share,nt:r.notes,in:r.inside?1:0,hm:r.hm,rv:v.length,rvs:v.slice(0,40).map(x=>[x.rhythm,x.pieces,x.share])}})}}});
const json=JSON.stringify(data).replace(/</g,"\\u003c");
const html=`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Corpus figures in notation</title>
<meta name="claude:search" content="A songbook-style page of short piano accompaniment and melody figures found across many pieces of pop, Romantic and Mozart piano music. Each figure is written on a small treble or bass staff starting on C, with its rhythm, family name, chord-slot code and how many pieces it appears in, and a button that plays it. Tabs switch between the three styles.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700&family=Inter:wght@400;500;600&family=Noto+Music&display=swap" rel="stylesheet">
<style>
/* VOICE everyday study sheet, calm and exact
   IDEA a fake book / pattern book page: engraved figures in a grid, each with its name and how common it is
   PICTURE the staves themselves: every figure engraved on its own small staff, the most common largest at the top of each family
   COLOUR white paper, black ink, one ink-blue accent for the share bars and play buttons; night is deep ink with paper-white notes
   TYPE Inter Tight headings + Inter text; Noto Music for clefs
   LAYOUT title and style tabs across the top, then families as bands of cards (auto-fit grid), one column on phones */
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#0f141c);--ink:light-dark(#121417,#eef1f5);--mute:light-dark(#5b626d,#9aa4b2);--line:light-dark(#d9dde3,#2a3340);--card:light-dark(#ffffff,#151c27);--acc:light-dark(#1f4fd1,#7ea2ff);--accs:light-dark(#e7edfc,#1c2a48);--paper:light-dark(#ffffff,#f4f1ea)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
.band{padding:clamp(20px,3.5vw,44px) max(5vw,16px)}
.wrap{max-width:1240px;margin:0 auto}
h1{font:700 clamp(30px,4.4vw,46px)/1.05 "Inter Tight",Inter,sans-serif;letter-spacing:-.02em;margin:0 0 10px;text-wrap:balance}
.lead{max-width:68ch;color:var(--mute);margin:0}
.key{display:flex;flex-wrap:wrap;gap:6px 18px;margin:14px 0 0;color:var(--mute);font-size:14px}
.key b{color:var(--ink);font-weight:600}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}
.tab{font:600 15px Inter,sans-serif;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:10px 18px;min-height:44px;cursor:pointer}
.tab[aria-selected=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.note{color:var(--mute);font-size:15px;max-width:70ch;margin:14px 0 0}
#kinds .tab[aria-selected=true]{background:var(--acc);border-color:var(--acc);color:#fff}
.filters{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:18px;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--card);font-size:14px}
.filters label{display:flex;align-items:center;gap:6px}
.filters input[type=number]{width:68px}
.filters input,.filters select{font:500 14px Inter,sans-serif;min-height:36px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);padding:0 8px}
.filters .chk input{min-height:auto;width:18px;height:18px}
.more{margin:22px auto 0;display:block}
.tab small{font-weight:500;opacity:.75;margin-left:6px}
.tab:focus-visible,.play:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.fam{margin-top:28px}
.fam h2{font:700 22px/1.2 "Inter Tight",Inter,sans-serif;margin:0 0 4px;letter-spacing:-.01em}
.fam p{margin:0 0 12px;color:var(--mute);font-size:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 12px 10px;display:flex;flex-direction:column;gap:8px}
.top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.name{font-weight:600;font-size:15px;line-height:1.3}
.hand{font-size:13px;color:var(--mute);white-space:nowrap}
.staff{background:var(--paper);border-radius:8px;padding:4px 2px;overflow-x:auto}
.staff{display:flex;align-items:center;min-height:130px}.staff svg{display:block;margin:0 auto;max-width:100%;height:auto;flex:none}
.bar{height:8px;background:var(--accs);border-radius:4px;overflow:hidden}
.bar i{display:block;height:100%;background:var(--acc);border-radius:4px}
.meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;color:var(--mute)}
.meta b{color:var(--ink);font-weight:600;white-space:nowrap}
.code{font-size:13px;color:var(--mute)}
.code span{color:var(--ink);white-space:nowrap}
.play{white-space:nowrap;flex:none;font:600 14px Inter,sans-serif;border:0;background:var(--acc);color:#fff;border-radius:999px;min-height:40px;min-width:44px;padding:0 16px;cursor:pointer}
:root[data-theme=dark] .play{color:#0f141c}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .play{color:#0f141c}}
.play[aria-pressed=true]{opacity:.7}
.nest{font-size:13px}.nest ul{margin:4px 0 0;padding-left:16px}.nest li{margin:2px 0}.nest small{color:var(--mute)}
.pt{font:500 13px Inter,sans-serif;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:2px 10px;min-height:28px;cursor:pointer;text-align:left}
.pt:hover{border-color:var(--acc)}
.foot{color:var(--mute);font-size:13px;border-top:1px solid var(--line);margin-top:34px;padding-top:14px}
@media(min-width:601px){.card.wide{grid-column:span 2}}
@media(max-width:600px){.grid{grid-template-columns:minmax(0,1fr)}}
</style></head><body>
<header class="band" style="padding-bottom:0"><div class="wrap">
<h1>Figures found across 1,250 piano pieces</h1>
<p class="lead">Read again on 16 Dec 2026 with the app's current reading (new rolled-chord rule, chord boundaries by tally). The full list, with filters you can change. Everything here repeats inside a piece and turns up in at least 5 pieces of a style (the floor the list was built with). Each is written with its first note on C so you can compare shapes; in the music it sits on whatever chord is playing, so <b>C F A</b> may be the 5th, root and 3rd of an F chord. Tap ▶ to hear it twice.</p>
<div class="key"><span><b>Chord slots</b> · first note, then steps along the chord's notes (1 = next chord note up, −1 = down)</span><span><b>{1 3}</b> a chord of root + 3rd</span><span><b>o / f</b> a note that many semitones off the chord</span></div>
<div class="tabs" role="tablist" id="kinds" aria-label="What to list"></div>
<div class="tabs" role="tablist" id="tabs" aria-label="Style"></div>
<p class="note" id="note"></p>
<form class="filters" id="flt" onsubmit="return false">
<label>Hand <select name="h"><option value="">All</option><option value="R">Right</option><option value="L">Left</option><option value="B">Both hands together</option></select></label>
<label>Family <select name="f"></select></label>
<label>At least <input name="n" type="number" min="1" value="20" inputmode="numeric"> pieces</label>
<label>or at least <input name="p" type="number" min="0" max="100" value="0" inputmode="numeric">% of the style</label>
<label>Length in <select name="u"><option value="nt">notes</option><option value="bt">beats</option><option value="np">parts</option></select></label>
<label>from <input name="lo" type="number" min="0" step="0.5" value="0"> to <input name="hi" type="number" min="0" step="0.5" value="99"></label>
<label class="chk"><input name="in" type="checkbox" checked> Hide shapes that are part of a longer one in nearly as many pieces</label>
<label>Sort <select name="s"><option value="n">most pieces</option><option value="few">fewest pieces</option><option value="len">longest</option></select></label>
<label>Search <input name="q" type="search" placeholder="e.g. Alberti, ii – V"></label>
</form>
<p class="note" id="count" aria-live="polite"></p>
</div></header>
<main class="band" style="padding-top:8px"><div class="wrap" id="out"></div>
<div class="wrap foot">Sources: POP909 (909 pop songs, MIT licence), DCML Mozart piano sonatas (54 movements) and Romantic piano corpus (287 pieces), CC BY-NC-SA 4.0. Read with the Note Tracker's own figure finding; only counts were kept. Built with a floor of 5 pieces per style; set the filters above that.</div></main>
<script>
{
const D=${json};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11},LI={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
/* one written note: "B♭," → letter, alter, semitones from C */
function parseNote(t){const m=/^([A-G])([♯♭]?)([',]*)$/.exec(t);if(!m)return null;const al=m[2]==="♯"?1:m[2]==="♭"?-1:0;const up=(m[3].match(/'/g)||[]).length,dn=(m[3].match(/,/g)||[]).length;return{l:m[1],al,v:PC[m[1]]+al+12*(up-dn)}}
const VAL={s:.25,e:.5,q:1,h:2,w:4,fast:.125};
function lenOf(t){if(t==="fast")return{b:.125,flags:3,dots:0,hollow:false};const m=/^([wh qes])(\\.*)(3?)$/.exec(t.replace(" ",""))||/^([whqes])(\\.*)(3?)$/.exec(t);if(!m)return{b:.5,flags:1,dots:0,hollow:false};
  const dots=m[2].length;let b=VAL[m[1]]*(dots?1.5:1);if(m[3])b*=2/3;return{b,flags:{s:2,e:1}[m[1]]||0,dots,hollow:m[1]==="h"||m[1]==="w",stem:m[1]!=="w",tri:!!m[3]}}
function figure(r){const toks=r.sp.split(" ").filter(Boolean).slice(0,16),rh=r.rh.split(/\\s+/).filter(Boolean);
  /* both-hands figures: r.hm says which hand plays each note (per event, one letter per note low to high) */
  const HM=r.hm?r.hm.split(" "):null;
  const ev=toks.map((t,i)=>({ns:t.split("+").map((x,j)=>{const n=parseNote(x);if(n)n.hand=HM?(HM[i]||"")[j]||"R":r.h;return n}).filter(Boolean),len:lenOf(rh[i]||"e")})).filter(e=>e.ns.length);
  const vals=ev.flatMap(e=>e.ns.map(n=>n.v)),mean=vals.reduce((a,b)=>a+b,0)/vals.length,treble=r.h==="R";
  const base=12*Math.round(((r.h==="B"?62:treble?71:50)-mean)/12);
  ev.forEach(e=>e.ns.forEach(n=>{n.midi=base+n.v;if(r.h==="B"&&!HM)n.hand=n.midi<60?"L":"R";const nat=n.midi-n.al;n.d=(Math.floor(nat/12)-1)*7+LI[n.l]}));return{ev,treble}}
/* ---- engraving: a small staff, notes spaced by length, eighths and sixteenths beamed ---- */
function svgOf(r,o){const{ev,treble}=o||figure(r),SP=o&&o.sp||ev,G=10,top=34,Y=d=>top+((treble?38:26)-d)*G/2,mid=treble?34:22,bot=treble?30:18,hi=treble?38:26;
  const lead=58;let x=lead;const X=[];SP.forEach(e=>{X.push(x);x+=Math.max(ev.length>8?22:30,Math.min(60,e.len.b*56))+(e.len.dots?6:0)+(e.ns.some(n=>n.al)?8:0)});const W=x+12;
  let s="",ink="#121417";for(let i=0;i<5;i++){const y=top+i*G;s+=\`<line x1="4" x2="\${W-4}" y1="\${y}" y2="\${y}" stroke="\${ink}" stroke-width="1"/>\`}
  s+=\`<line x1="4" x2="4" y1="\${top}" y2="\${top+4*G}" stroke="\${ink}"/><line x1="\${W-4}" x2="\${W-4}" y1="\${top}" y2="\${top+4*G}" stroke="\${ink}" stroke-width="2"/>\`;
  s+=treble?\`<text x="8" y="\${top+3*G+1}" font-family="'Noto Music',serif" font-size="42" fill="\${ink}">𝄞</text>\`:\`<text x="9" y="\${top+G*1.05}" font-family="'Noto Music',serif" font-size="34" fill="\${ink}" dominant-baseline="hanging">𝄢</text>\`;
  /* stems: one direction per beamed group, else per note */
  const groups=[];let g=null;ev.forEach((e,i)=>{if(e.len.flags>0&&!e.len.tri){if(!g){g=[];groups.push(g)}g.push(i)}else{g=null;groups.push([i])}if(!e.ns.length){g=null}});
  let lo=1e9,hiY=-1e9;
  for(const grp of groups){const beam=grp.length>1,avg=grp.flatMap(i=>ev[i].ns.map(n=>n.d)).reduce((a,b,_,A)=>a+b/A.length,0),up=avg<mid;const tips=[];
    for(const i of grp){const e=ev[i],cx=X[i],ds=e.ns.map(n=>n.d).sort((a,b)=>a-b);let prev=-99,shift=false;
      for(const n of [...e.ns].sort((a,b)=>a.d-b.d)){const y=Y(n.d);shift=n.d-prev===1&&!shift;prev=n.d;const nx=cx+(shift?(up?11:-11):0);
        for(let l=bot-2;l>=n.d;l-=2)s+=\`<line x1="\${nx-9}" x2="\${nx+9}" y1="\${Y(l)}" y2="\${Y(l)}" stroke="\${ink}"/>\`;
        for(let l=hi+2;l<=n.d;l+=2)s+=\`<line x1="\${nx-9}" x2="\${nx+9}" y1="\${Y(l)}" y2="\${Y(l)}" stroke="\${ink}"/>\`;
        s+=e.len.hollow?\`<ellipse cx="\${nx}" cy="\${y}" rx="5.6" ry="4.1" fill="none" stroke="\${ink}" stroke-width="1.6" transform="rotate(-20 \${nx} \${y})"/>\`:\`<ellipse cx="\${nx}" cy="\${y}" rx="5.8" ry="4.3" fill="\${ink}" transform="rotate(-20 \${nx} \${y})"/>\`;
        if(n.al)s+=\`<text x="\${cx-14}" y="\${y+5}" font-size="15" text-anchor="middle" fill="\${ink}">\${n.al>0?"♯":"♭"}</text>\`;
        if(e.len.dots)s+=\`<circle cx="\${nx+10}" cy="\${y-(n.d%2===0?2.5:0)}" r="1.8" fill="\${ink}"/>\`;lo=Math.min(lo,y);hiY=Math.max(hiY,y)}
      if(e.len.stem===false||!e.ns.length)continue;const sx=cx+(up?5.4:-5.4),yEnd=up?Y(ds[ds.length-1]):Y(ds[0]),yStart=up?Y(ds[0]):Y(ds[ds.length-1]);tips.push({i,sx,y0:yStart,yEnd,up})}
    if(!tips.length)continue;
    let beamY=null;if(beam){beamY=tips[0].up?Math.min(...tips.map(t=>t.yEnd))-30:Math.max(...tips.map(t=>t.yEnd))+30}
    for(const t of tips){const y1=beam?beamY:(t.up?t.yEnd-30:t.yEnd+30);s+=\`<line x1="\${t.sx}" x2="\${t.sx}" y1="\${t.y0}" y2="\${y1}" stroke="\${ink}" stroke-width="1.3"/>\`;lo=Math.min(lo,y1);hiY=Math.max(hiY,y1);
      if(!beam)for(let k=0;k<ev[t.i].len.flags;k++){const fy=y1+(t.up?k*7:-k*7);s+=t.up?\`<path d="M\${t.sx} \${fy} q 3 9 10 13 q -4 -6 -10 -8 z" fill="\${ink}"/>\`:\`<path d="M\${t.sx} \${fy} q 3 -9 10 -13 q -4 6 -10 8 z" fill="\${ink}"/>\`}}
    if(beam){const dir=tips[0].up?1:-1;s+=\`<line x1="\${tips[0].sx}" x2="\${tips[tips.length-1].sx}" y1="\${beamY}" y2="\${beamY}" stroke="\${ink}" stroke-width="4.5"/>\`;
      for(let k=0;k<tips.length;k++){const t=tips[k];if(ev[t.i].len.flags<2)continue;const nx=tips[k+1],pv=tips[k-1],y2=beamY+dir*7;
        if(nx&&ev[nx.i].len.flags>=2)s+=\`<line x1="\${t.sx}" x2="\${nx.sx}" y1="\${y2}" y2="\${y2}" stroke="\${ink}" stroke-width="4.5"/>\`;
        else if(!(pv&&ev[pv.i].len.flags>=2))s+=\`<line x1="\${t.sx}" x2="\${t.sx+(nx?10:-10)}" y1="\${y2}" y2="\${y2}" stroke="\${ink}" stroke-width="4.5"/>\`}}}
  let y0=Math.min(top-8,lo-14),y1=Math.max(top+4*G+8,hiY+14);
  if(!o&&r.lab){y0-=20;r.lab.forEach((t,i)=>{if(t&&X[i]!=null)s+=\`<text x="\${X[i]-6}" y="\${y0+15}" font-family="Inter,sans-serif" font-weight="600" font-size="14" fill="\${ink}">\${esc(t)}</text>\`})}
  return\`<svg viewBox="0 \${y0} \${W} \${y1-y0}" width="\${Math.round(W*1.35)}" height="\${Math.round((y1-y0)*1.35)}" role="img" aria-label="\${esc(r.sp)} in notation">\${s}</svg>\`}
/* both hands: a grand staff, right-hand notes on the treble staff and left-hand notes on the bass, spaced together */
function grand(r){const{ev}=figure(r),part=h=>ev.map(e=>({...e,ns:e.ns.filter(n=>n.hand===h)}));
  return\`<div style="display:flex;flex-direction:column;align-items:center;width:100%">\${svgOf(r,{ev:part("R"),treble:true,sp:ev})}\${svgOf(r,{ev:part("L"),treble:false,sp:ev})}</div>\`}
const staffOf=r=>r.h==="B"?grand(r):svgOf(r);
/* ---- sound: a soft piano-like tone, played twice ---- */
let AC=null,stopAt=0;
function play(r,btn){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();AC.resume()}catch(e){return}
  const{ev}=figure(r),q=60/84;let t=AC.currentTime+.05;
  for(let rep=0;rep<2;rep++)for(const e of ev){const d=e.len.b*q;for(const n of e.ns){const f=440*Math.pow(2,(n.midi-69)/12),o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain();
      o.type="triangle";o.frequency.value=f;o2.type="sine";o2.frequency.value=f*2;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.22/e.ns.length+.05,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+Math.max(.25,d*1.6));
      o.connect(g);o2.connect(g);g.connect(AC.destination);o.start(t);o2.start(t);o.stop(t+Math.max(.3,d*1.7));o2.stop(t+Math.max(.3,d*1.7))}t+=d}
  btn.setAttribute("aria-pressed","true");clearTimeout(btn._t);btn._t=setTimeout(()=>btn.setAttribute("aria-pressed","false"),(t-AC.currentTime)*1000)}
/* ---- the page ---- */
const KN=[["long","Long figures"],["shape","Shapes"],["pshape","Shapes, any rhythm"],["block","Block chords"],["prog","Progressions"],["pfig","Figures over progressions"]];
const NOTE={long:"Whole figures as the in-piece finder finds them (longest repeat in each piece), described by the small figures that make them up, in order. Figures with the same parts in the same order count as one across pieces, whatever the key, chord or exact notes. The staff shows one example cycle, written from C.",shape:"Short repeating shapes, written from C.",
  pshape:"The same shapes by pitch only: one shape however its notes are timed, counted once per piece. Written as even eighths; \\"rhythms\\" says how many timed versions it has in the Shapes list.",
  block:"Three or more keys struck together in one hand, at least twice in a row with the same voicing and length. Written over C: the bottom and top chord tones are what count, not the exact chord.",
  prog:"Main chords in a row, as numerals in the piece's key (I = home chord, lower case = minor), with passing chords left out. Played here as plain triads in C.",
  pfig:"A figure and the chords it runs over, when that chord run comes back at least twice inside one figure. Written from the first chord's root on C."};
let cur=D.find(s=>"#"+s.k===location.hash.split("/")[0])||D[0],kind=(location.hash.split("/")[1])||"long";
let SHOW=60;const F=document.getElementById("flt");
const val=k=>F.elements[k].type==="checkbox"?F.elements[k].checked:F.elements[k].value;
function filtered(){const all=cur.kinds[kind]||[],h=val("h"),f=val("f"),n=+val("n")||0,p=+val("p")||0,u=val("u"),lo=+val("lo")||0,hi=val("hi")===""?1e9:+val("hi"),hideIn=val("in"),q=val("q").trim().toLowerCase();
  let R=all.filter(r=>(!h||r.h===h)&&(!f||r.f.split(" › ")[0]===f)&&r.n>=n&&r.p>=p&&(r[u]==null||(r[u]>=lo&&r[u]<=hi))&&!(hideIn&&r.in)&&(!q||((r.title||"")+" "+r.f+" "+r.sl+" "+(r.pr||[]).join(" ")).toLowerCase().includes(q)));
  return val("s")==="len"?R.sort((a,b)=>(b[u]||0)-(a[u]||0)||b.n-a.n):val("s")==="few"?R.sort((a,b)=>a.n-b.n):R.sort((a,b)=>b.n-a.n)}
let VIEW=[];const rows=()=>VIEW;
function families(){const all=cur.kinds[kind]||[],sel=F.elements.f,was=sel.value,fs=[...new Set(all.map(r=>r.f.split(" › ")[0]))].sort();
  sel.innerHTML='<option value="">All</option>'+fs.map(x=>\`<option\${x===was?" selected":""}>\${esc(x)}</option>\`).join("")}
function tabs(){document.getElementById("kinds").innerHTML=KN.map(([k,n])=>\`<button class="tab" role="tab" aria-selected="\${k===kind}" data-kind="\${k}">\${n}</button>\`).join("");
  document.getElementById("tabs").innerHTML=D.map(s=>\`<button class="tab" role="tab" id="tab-\${s.k}" aria-selected="\${s===cur}" data-k="\${s.k}">\${esc(s.name)}<small>\${(s.kinds[kind]||[]).length}</small></button>\`).join("");
  let n=NOTE[kind];if((kind==="pfig"||kind==="shape")&&cur.arp){const a=cur.arp,more=a.cycles-a.one;n+=\` Arpeggios: in \${a.cycles} arpeggio or broken-chord cycles, the chord reader kept one chord through the cycle \${a.one} times and read \${more} as two or more chords.\`}
  document.getElementById("note").textContent=n;F.querySelector(".chk").hidden=kind!=="shape"&&kind!=="pshape"}
/* the nested list (thread "Design nested figures view"): whole figure, then each hand's figure for two-hand figures, then the
   small parts in order; each part says how many long figures of this style use it, tap to list them */
const strip=w=>w.replace(/ ×\d+$/,"");let PIDX=null,PIDXK=null;
function partIndex(){if(PIDXK===cur.k)return PIDX;PIDX=new Map();PIDXK=cur.k;for(const r of cur.kinds.long||[])for(const w of new Set(r.sl.split(" → ").map(x=>strip(x).replace(/^(RH|LH) /,""))))PIDX.set(w,(PIDX.get(w)||0)+1);return PIDX}
function nest(r){const P=r.sl.split(" → "),ix=partIndex(),li=w=>{const b=strip(w),x=w.slice(b.length),plain=b.replace(/^(RH|LH) /,"");return\`<li><button type="button" class="pt" data-w="\${esc(b)}">\${esc(plain)}\${esc(x)}</button> <small>in \${ix.get(plain)||1} long figure\${(ix.get(plain)||1)>1?"s":""}</small></li>\`};
  let body;if(r.h==="B"){const g=h=>P.filter(w=>w.startsWith(h+" "));body=[["RH","Right hand"],["LH","Left hand"]].map(([h,n])=>g(h).length?\`<li><b>\${n}</b><ul>\${g(h).map(li).join("")}</ul></li>\`:"").join("")}else body=P.map(li).join("");
  return\`\${r.pr&&r.pr.length?\`<div class="code">Over <span>\${esc(r.pr[0])}</span>\${r.pr.length>1?" (also "+r.pr.slice(1).map(esc).join(", ")+")":""}</div>\`:""}<div class="nest"><b>\${r.np||P.length} parts, in order</b><ul>\${body}</ul></div>\`}
function card(r,id){return\`<article class="card\${(r.sp||"").split(" ").length>7?" wide":""}"><div class="top"><span class="name">\${esc(r.title||r.f)}</span><span class="hand">\${r.h==="R"?"Right hand":r.h==="B"?"Both hands":"Left hand"}</span></div>
    <div class="staff">\${staffOf(r)}</div>\${r.rvs&&r.rvs.length?\`<label class="code">Rhythm <select class="rpick" data-i="\${id}"><option value="">Any rhythm (even eighths) · \${r.n} pieces</option>\${r.rvs.map(([rh,n,p])=>\`<option value="\${esc(rh)}"\${rh===r.rh?" selected":""}>\${esc(rh)} · \${n} pieces (\${p}%)</option>\`).join("")}</select></label>\`:""}
    \${kind==="long"?nest(r):""}<div class="code"\${kind==="long"?" hidden":""}>\${esc(r.codeLab||(kind==="shape"||kind==="pshape"?"Chord slots":"Voicing"))} <span>\${esc(String(r.sl).replace(/-/g,"−"))}</span></div>
    <div class="code">\${r.nt!=null?r.nt+(kind==="prog"?" chords":" notes"):""}\${r.bt?" · "+r.bt+" beats":""}\${r.rv?" · "+r.rv+" rhythm"+(r.rv>1?"s":""):""}\${r.nt>16?" · staff shows the first 16":""}\${r.title&&kind!=="prog"?" · "+esc(r.f):""}</div>
    <div class="bar" title="\${r.p}% of \${esc(cur.unit)}"><i style="width:\${Math.max(2,Math.min(100,r.p*1.6))}%"></i></div>
    <div class="meta"><span>In <b>\${r.n}</b> of \${cur.pieces} \${esc(cur.unit)} (<b>\${r.p}%</b>)</span><button class="play" data-i="\${id}" aria-pressed="false" aria-label="Play \${esc(r.title||r.f)}">▶ Play</button></div></article>\`}
function render(){tabs();families();VIEW=filtered();const all=(cur.kinds[kind]||[]).length;
  document.getElementById("count").textContent=\`Showing \${Math.min(SHOW,VIEW.length)} of \${VIEW.length} that match (\${all} in the full \${cur.name} list).\`;
  document.getElementById("out").innerHTML=VIEW.length?\`<div class="grid">\${VIEW.slice(0,SHOW).map(card).join("")}</div>\${VIEW.length>SHOW?'<button class="tab more" id="more">Show 60 more</button>':""}\`:\`<p class="note">Nothing matches these filters.</p>\`}
F.addEventListener("input",()=>{SHOW=60;render()});
/* rhythm picker on a pitch-only card: redraw that card's staff with the chosen timed version */
document.getElementById("out").addEventListener("click",e=>{const b=e.target.closest(".pt");if(!b)return;F.elements.q.value=b.dataset.w.replace(/^(RH|LH) /,"");F.elements.n.value=1;F.elements.lo.value=0;SHOW=60;render();window.scrollTo({top:document.getElementById("flt").offsetTop-10,behavior:"smooth"})});
document.getElementById("out").addEventListener("change",e=>{const sel=e.target.closest(".rpick");if(!sel)return;const r=rows()[+sel.dataset.i];r.rh=sel.value;sel.closest(".card").querySelector(".staff").innerHTML=staffOf(r)});
document.getElementById("out").addEventListener("click",e=>{if(e.target.id==="more"){SHOW+=60;render()}});
const nav=()=>{SHOW=60;history.replaceState(null,"","#"+cur.k+"/"+kind);render()};
document.getElementById("tabs").addEventListener("click",e=>{const b=e.target.closest(".tab");if(!b)return;cur=D.find(s=>s.k===b.dataset.k);nav()});
document.getElementById("kinds").addEventListener("click",e=>{const b=e.target.closest(".tab");if(!b)return;kind=b.dataset.kind;F.elements.n.value=kind==="long"?1:20;if(kind==="long"){F.elements.u.value="np";F.elements.s.value="len"}else{F.elements.u.value="nt";F.elements.s.value="n"}nav()});
/* long figures are mostly in one piece each, so that tab starts from 1 piece */
if(kind==="long"){F.elements.n.value=1;F.elements.u.value="np";F.elements.s.value="len"}
document.getElementById("out").addEventListener("click",e=>{const b=e.target.closest(".play");if(b)play(rows()[+b.dataset.i],b)});

render();
}
</script></body></html>`;
fs.writeFileSync(process.env.OUT||__dirname+"/../out/figures.html",html);console.log(html.length);
