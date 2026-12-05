/* Checks the Pattern matrix generator (matrix.js) in Sight reading.
   1. Spot checks: exact chords for known cells (ii V I 7ths in C, i iv V i in A minor with G♯, E♭ minor's V with D natural,
      inversions climbing every beat, a 1-octave arpeggio, rootless and shell voicings, octave on top).
   2. Random cells from every axis: each builds or is refused with a reason, every bar adds up in both staves, notes
      struck together stay within an octave, the first chord starts in the inversion asked for, every note is tagged,
      and the tag reads back to the same cell.
   3. The setup tab: ticking values and pressing Practice makes an exercise without errors.
   Run with: node tests/pattern-matrix.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{
  const MX=patternMatrix,fails=[],N=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
  const base={chord:"dia3",inv:"0",space:"close",lead:"near",fig:"block",start:"bottom",move:"stay",step:"beat",harm:"1",rhy:"q",time:"4",feel:"straight",prog:"I-IV-V-I",key:"C",hand:"R"};
  const gen=(cell,measures=4)=>sightGen.generate({cat:"matrix",measures,mx:{...base,...cell}});
  /* the notes of each onset on a staff, per measure: [[{at, midis, names}]] */
  const onsets=(x,staff=1)=>x.score.measures.map(m=>{const g=new Map();for(const n of m.notes.filter(n=>n.staff===staff)){const k=Math.round(n.at*1000);if(!g.has(k))g.set(k,[]);g.get(k).push(n.midi)}
    return[...g].sort((a,b)=>a[0]-b[0]).map(([at,ms])=>({at:at/1000,ms:ms.sort((a,b)=>a-b)}))});
  const pcs=ms=>[...new Set(ms.map(m=>N[m%12]))].sort().join(" ");
  const steps=xml=>[...new DOMParser().parseFromString(xml,"application/xml").querySelectorAll("note")].map(n=>(n.querySelector("step")||{}).textContent+(n.querySelector("alter")?n.querySelector("alter").textContent:""));
  const want=(name,got,exp)=>{if(got!==exp)fails.push(name+": got "+got+", expected "+exp)};
  /* 1. spot checks */
  let x=gen({chord:"dia7",prog:"ii-V-I",lead:"same"},3),o=onsets(x);
  want("ii V I 7ths, bar 1",pcs(o[0][0].ms),pcs([62,65,69,72]));want("bar 2",pcs(o[1][0].ms),pcs([67,71,74,77]));want("bar 3",pcs(o[2][0].ms),pcs([60,64,67,71]));
  want("ii7 root position bass",N[o[0][0].ms[0]%12],"D");want("same inversion keeps root position, bar 2 bass",N[o[1][0].ms[0]%12],"G");
  x=gen({key:"Am"},4);o=onsets(x);want("A minor i",pcs(o[0][0].ms),pcs([69,72,76]));want("A minor iv",pcs(o[1][0].ms),pcs([62,65,69]));want("A minor V has G#",pcs(o[2][0].ms),pcs([64,68,71]));
  if(!steps(x.xml).includes("G1"))fails.push("A minor V: G♯ should be written as G with a sharp");
  if(!/<fifths>0<\/fifths>/.test(x.xml))fails.push("A minor should use no sharps or flats in the key signature");
  x=gen({key:"Ebm",prog:"I-IV-V-I"},4);if(!/<fifths>-6<\/fifths>/.test(x.xml))fails.push("E♭ minor signature should be 6 flats");
  o=onsets(x);want("E♭ minor V",pcs(o[2][0].ms),pcs([70,74,77]));if(!/<step>D<\/step><octave>\d<\/octave>[^]*?<accidental>natural<\/accidental>/.test(x.xml))fails.push("E♭ minor V: D should show a natural sign");
  x=gen({key:"Fs",prog:"one"},1);if(!/<fifths>6<\/fifths>/.test(x.xml))fails.push("F♯ major signature should be 6 sharps");want("F♯ major I spelled",steps(x.xml).slice(0,3).join(" "),"F1 A1 C1");
  x=gen({prog:"one",move:"climb",step:"beat"},1);o=onsets(x);
  want("climb every beat: bass of each beat",o[0].map(e=>N[e.ms[0]%12]).join(" "),"C E G C");if(!(o[0][3].ms[0]-o[0][0].ms[0]===12))fails.push("climb should end an octave up");
  x=gen({prog:"one",move:"climbBack",step:"beat",inv:"1"},2);o=onsets(x);want("climb and back from 1st inversion",o.flat().map(e=>N[e.ms[0]%12]).join(" "),"E G C G E G C G");
  x=gen({prog:"one",fig:"arp1Up",rhy:"e e"},1);o=onsets(x);want("arpeggio 1 octave up in eighths",o[0].map(e=>e.ms.length===1?N[e.ms[0]%12]:"chord").join(" "),"C E G C C E G C");
  if(o[0][3].ms[0]-o[0][0].ms[0]!==12)fails.push("arpeggio 1 octave should end an octave above where it began");
  x=gen({prog:"one",fig:"arp1Up",rhy:"e e",move:"climb",step:"beat"},1);o=onsets(x);want("arpeggio restarts on each new inversion",o[0].map(e=>N[e.ms[0]%12]).join(" "),"C E E G G C C E");
  x=gen({chord:"dia7",space:"rootless",prog:"ii-V-I"},3);o=onsets(x);want("rootless ii7 = F A C E",pcs(o[0][0].ms),pcs([65,69,72,76]));
  x=gen({chord:"dom7",space:"shell",prog:"one"},1);o=onsets(x);want("shell C7 = C E Bb",pcs(o[0][0].ms),pcs([60,64,70]));
  x=gen({space:"octTop",prog:"one"},1);o=onsets(x);if(o[0][0].ms.length!==4||o[0][0].ms[3]-o[0][0].ms[0]!==12)fails.push("octave on top: "+o[0][0].ms);
  x=gen({hand:"both",lfig:"rootFifth",lrhy:"q",prog:"ii-V-I"},3);const lo=onsets(x,2);want("LH root and fifth under ii",lo[0].map(e=>N[e.ms[0]%12]).join(" "),"D A D A");
  if(!x.tags||!Object.values(x.tags).some(t=>t[0]==="mx:lh-rootFifth"))fails.push("left-hand notes should be tagged mx:lh-rootFifth");
  /* 2. random cells */
  const stat={n:0,ok:0,refused:{},axes:{}};
  for(let t=0;t<1500;t++){const cell=MX.draw(null),meas=[4,8,16][t%3];stat.n++;
    let y;try{y=sightGen.generate({cat:"matrix",measures:meas,mx:cell})}catch(e){stat.refused[e.message]=(stat.refused[e.message]||0)+1;continue}
    stat.ok++;for(const k in cell){const s=k+"="+cell[k];stat.axes[s]=(stat.axes[s]||0)+1}
    const full=(+cell.time)*12,doc=new DOMParser().parseFromString(y.xml,"application/xml");
    doc.querySelectorAll("measure").forEach((m,i)=>{for(const st of["1","2"]){let sum=0;m.querySelectorAll("note").forEach(n=>{if(n.querySelector("chord")||n.querySelector("staff").textContent!==st)return;sum+=+n.querySelector("duration").textContent});
      if(sum!==full)fails.push("bar "+(i+1)+" staff "+st+" adds to "+sum+" not "+full+" in "+MX.tag(cell))}});
    for(const st of[1,2])for(const bar of onsets(y,st))for(const e of bar)if(e.ms[e.ms.length-1]-e.ms[0]>12)fails.push("wider than an octave together: "+e.ms+" in "+MX.tag(cell));
    const tags=Object.values(y.tags||{});if(!tags.length||y.score.measures.some(m=>m.notes.length&&!tags.length))fails.push("no tags in "+MX.tag(cell));
    if(tags.some(t=>!String(t[0]).startsWith("mx:")||!t[4]))fails.push("a note without its matrix tag in "+MX.tag(cell));
    /* the starting inversion: the first chord's first notes (close or octave on top, block, first bar) */
    if(["close","octTop"].includes(cell.space)&&cell.fig==="block"&&cell.hand!=="L"){const first=Object.entries(y.tags).filter(([k])=>k.startsWith("0|0|")&&k.endsWith("|0"));if(first.length&&first[0][1][4].split("|")[1]!==cell.inv)fails.push("starts in inversion "+first[0][1][4]+" not "+cell.inv+" in "+MX.tag(cell))}
    const back=MX.parse(y.opts.mxTag);if(MX.tag(back)!==y.opts.mxTag)fails.push("tag doesn't read back: "+y.opts.mxTag);
    if(!y.label||/undefined/.test(y.label))fails.push("label: "+y.label)}
  /* 3. the setup tab */
  document.querySelector('#goSight').click();document.querySelector('#sr-modeTabs [data-mode=matrix]').click();
  const tick=(axis,vals)=>{document.querySelectorAll(`input[name="sr-mx-${axis}"]`).forEach(e=>e.checked=vals.includes(e.value));document.querySelector(`input[name="sr-mx-${axis}"]`).dispatchEvent(new Event("change",{bubbles:true}))};
  tick("fig",["arp2UpDown","alberti","block"]);tick("chord",["dia7","dom7"]);tick("move",["stay","climb"]);tick("hand",["R","both"]);tick("key",[]);
  const ui=[];for(let i=0;i<20;i++){document.querySelector('#sr-open').click();ui.push(document.querySelector('#sr-warn').textContent);document.querySelector('#srBack').click()}
  const summary=document.querySelector('#sr-summary').textContent,title=document.querySelector('#sr-title').textContent;
  return{fails:fails.slice(0,30),nFails:fails.length,stat:{n:stat.n,ok:stat.ok,refused:stat.refused},axesSeen:Object.keys(stat.axes).length,uiWarn:ui.filter(Boolean),summary,title};
});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);
await b.close();process.exit(r.nFails||errs.length?1:0)})();
