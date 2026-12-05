/* Checks Quick sight reading across random combinations of hand, time signature, genre, difficulty, same or
   different rhythm, length, per-hand note values, patterns (app picks, a family, an exact pattern, block chords)
   and rhythms. Each exercise must build without an error, be written as a piece, give the right hand a melody when
   it is left to the app, add up in every bar, use only the ticked note values, keep low chords clear, and move its
   block chords. Run with: node tests/sight-combos.js (needs Playwright with Chromium). */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(2000);
const r=await p.evaluate(async()=>{await library.ready();const out={repEx:[],stuckEx:[],bad:[],n:0,errs:{},feat:{song:0,melody:0,blockL:0,blockR:0,stuck:0,blkBars:0}};const $=s=>document.querySelector(s),set=(id,v)=>{const s=$(id);s.value=v;s.dispatchEvent(new Event("change",{bubbles:true}))};
 localStorage.removeItem("srPrefs");$('#goSight').click();$('#sr-ai').checked=false;const gen=sightGen.generate;let last=null;sightGen.generate=o=>{last=gen(o);return last};
 const DUR={"8":48,"6":36,"4":24,"3":18,"2":12,"1.5":9,"1":6,"0.5":3,"t":4,"qt":8};const LIL={1:52,2:51,3:48,4:46,5:46,6:46,7:34,8:43,9:41,10:41,11:41};
 const opt=id=>[...$(id).options].filter(o=>!o.disabled).map(o=>o.value);const rnd=a=>a[Math.floor(Math.random()*a.length)];
 const tick=(g,vals)=>{document.querySelectorAll(`input[name=sr-${g}]`).forEach(e=>{e.checked=vals.includes(e.value)});$(`input[name=sr-${g}]`).dispatchEvent(new Event("change",{bubbles:true}))};
 const SETS=[null,null,null,["2","1"],["4","2","r"],["2"],["1","0.5"],["3","1","2"],["8","4"],["4","2"]];
 for(let t=0;t<400;t++){
  const hand=rnd(["both","both","both","right","left"]),sig=rnd(["3","4","4"]);set("#sr-hand",hand);set("#sr-sig",sig);set("#sr-style",rnd(["","jazz","pop","classical","blues","bossa"].filter(v=>opt("#sr-style").includes(v))));set("#sr-diff",rnd(["1","2","3"]));set("#sr-qsync",rnd(["","","1"]));set("#sr-count",rnd(["4","8","16"]));
  const vR=rnd(SETS),vL=rnd(SETS);tick("nvR",vR||Object.keys(DUR).concat("r"));tick("nvL",vL||Object.keys(DUR).concat("r"));
  const blockFirst=x=>Math.random()<.3&&x.includes("fam:Block chords")?"fam:Block chords":Math.random()<.15?rnd(["[1 3 5]","[3 5 8]","[5 8 10]","[1 b7]"].filter(v=>x.includes(v)))||"":"";
  const ro=opt("#sr-rPat"),lo=opt("#sr-lPat");const rp=blockFirst(ro)||rnd(["","",...ro]);const lp=blockFirst(lo)||rnd(["","",...lo]);set("#sr-rPat",rp);set("#sr-lPat",lp);
  set("#sr-rRhy",Math.random()<.3?rnd(opt("#sr-rRhy")):"");set("#sr-lRhy",Math.random()<.3?rnd(opt("#sr-lRhy")):"");
  last=null;$('#sr-open').click();out.n++;const w=$('#sr-warn').textContent;
  if(w){if(!/can't fill/.test(w))out.errs[w]=(out.errs[w]||0)+1;$('#srBack').click();continue}
  const x=last;if(!x){out.errs.nogen=(out.errs.nogen||0)+1;$('#srBack').click();continue}const o=x.opts;
  if(o.song)out.feat.song++;else out.bad.push(["nosong",t]);
  const rpv=$('#sr-rPat').value,lpv=$('#sr-lPat').value;
  if(hand!=="left"&&!rpv&&!o.melody)out.bad.push(["no melody",t]);
  if(o.melody)out.feat.melody++;
  const lb=hand!=="right"&&(lpv==="fam:Block chords"||["[1 3 5]","[3 5 8]","[5 8 10]","[1 b7]","[1 3]","[3 5 7 9]"].includes(lpv)||(hand==="both"&&!rpv&&!lpv&&!(o.mxQuick&&o.mxQuick.side==="left"))),rb=hand!=="left"&&(rpv==="fam:Block chords"||["[1 3 5]","[3 5 8]","[5 8 10]","[1 b7]","[1 3]","[3 5 7 9]"].includes(rpv));
  if(lb!==!!o.lblock&&!(lpv==="[1 b7]"))out.bad.push(["lblock flag",t,lpv,rpv,hand]);if(rb!==!!o.rblock&&rpv!=="[1 b7]")out.bad.push(["rblock flag",t,rpv]);
  const doc=new DOMParser().parseFromString(x.xml,"text/xml"),S={C:0,D:2,E:4,F:5,G:7,A:9,B:11},ms=[...doc.querySelectorAll("measure")];
  ms.forEach((m,i)=>{out.feat.bars=(out.feat.bars||0)+1;for(const st of["1","2"]){let tt=0;const v=st==="1"?vR:(o.sync?vR:vL);const grp=[];
     for(const n of m.querySelectorAll("note")){if(n.querySelector("staff").textContent!==st)continue;const ch=!!n.querySelector("chord");const d=+n.querySelector("duration").textContent;const rs=n.querySelector("rest");
       if(!ch){tt+=d;if(!(rs&&rs.getAttribute("measure")==="yes")&&v&&(rs?!v.includes("r"):!v.some(z=>z!=="r"&&DUR[z]===d))&&out.bad.length<30)out.bad.push({kind:"value",t,st,d,v:v.join()})}
       if(rs){if(!ch)grp.push(null);continue}const pp=n.querySelector("pitch");const mi=12*(+pp.querySelector("octave").textContent+1)+S[pp.querySelector("step").textContent]+(+(pp.querySelector("alter")||{textContent:0}).textContent);if(ch)grp[grp.length-1].push(mi);else grp.push([mi])}
     if(tt!==12*+sig&&out.bad.length<30)out.bad.push({kind:"total",t,st,tt});
     for(const g of grp){if(!g)continue;g.sort((a,b)=>a-b);for(let q=1;q<g.length;q++){const iv=g[q]-g[q-1];if(iv<12&&g[q-1]<LIL[iv]&&out.bad.length<30)out.bad.push({kind:"muddy",t,st,g:g.join()})}}
     /* the same notes in the same rhythm three beats in a row (the app's melody and phrase endings aside) */
     if(!(st==="1"&&o.melody)&&!((i+1)%4===0||i===ms.length-1)){const ev=[];let pos2=0;for(const n of m.querySelectorAll("note")){if(n.querySelector("staff").textContent!==st)continue;const d=+n.querySelector("duration").textContent,pp=n.querySelector("pitch"),pt=pp?pp.textContent.replace(/\s+/g,""):"r";
         if(n.querySelector("chord")){ev[ev.length-1].p+="+"+pt;continue}ev.push({at:pos2,d,p:pt});pos2+=d}
       for(const sz of[12,24]){if((12*+sig)%sz)continue;const segs=[];let okc=true;for(let a=0;a<12*+sig;a+=sz){const g=ev.filter(e=>e.at>=a&&e.at<a+sz);if(!g.length||g[0].at!==a||g.reduce((x,e)=>x+e.d,0)!==sz){okc=false;break}segs.push(g.map(e=>e.p+":"+e.d).join(" "))}
         if(!(st==="2"?o.lpat:o.rpat||[]).some(c=>{const q=patternLib.note(c);return q&&q.path[0]==="Repeated notes"})){const pv=ev.filter(e=>e.p!=="r").map(e=>e.p);if(pv.some((x,q)=>q>=2&&x===pv[q-1]&&x===pv[q-2])){out.feat.hammer=(out.feat.hammer||0)+1;if(out.repEx.length<8)out.repEx.push({hammer:pv.join(" "),t,st,bar:i+1})}}
         if(!okc)continue;let run=1;for(let k=1;k<segs.length;k++){run=segs[k]===segs[k-1]?run+1:1;if(run>=3){out.feat.reps=(out.feat.reps||0)+1;if(out.repEx.length<5)out.repEx.push({t,st,bar:i+1,seg:segs[k]})}}break}}
     const TR=["[1 3 5]","[3 5 8]","[5 8 10]"],JZ=["[1 b7]","[1 3]","[3 5 7 9]"],isBlk=(st==="2"?o.lblock&&!(o.lpat||[]).some(c=>JZ.includes(c)):o.rblock&&!(o.rpat||[]).some(c=>JZ.includes(c)));const endPhrase=(i+1)%4===0||i===ms.length-1;
     if(isBlk&&!endPhrase){const c=grp.filter(Boolean).map(g=>g.join());if(c.length>1){out.feat.blkBars++;if(c.some((z,k)=>k>=2&&z===c[k-1]&&z===c[k-2])&&!c.every(z=>z===c[0])){out.feat.runs=(out.feat.runs||0)+1;if(out.repEx.length<5)out.repEx.push({chordRun:c.join(" | "),t,st,bar:i+1})}if(c.every(z=>z===c[0])){out.feat.stuck++;if(out.stuckEx.length<6)out.stuckEx.push([t,st,i])}}}}});
  if(o.lblock)out.feat.blockL++;if(o.rblock)out.feat.blockR++;
  $('#srBack').click()}
 return out});
const ratio=r.feat.blkBars?r.feat.stuck/r.feat.blkBars:0,barsSeen=r.feat.bars||1,repRatio=((r.feat.reps||0)+(r.feat.runs||0)+(r.feat.hammer||0))/barsSeen;delete r.stuckEx;const kinds={};for(const x of r.bad){const k=x.kind||x[0];kinds[k]=(kinds[k]||0)+1}console.log(JSON.stringify({n:r.n,feat:r.feat,errs:r.errs,problems:kinds,examples:r.bad.slice(0,12),repeats:r.repEx},null,1));
const fail=r.bad.length||Object.keys(r.errs).length||errs.length||ratio>.1||repRatio>.03;if(repRatio>.03)console.log('too many bars repeat the same beat or chord three times:',repRatio.toFixed(3),JSON.stringify(r.repEx));if(errs.length)console.log("page errors:",errs.slice(0,3));if(ratio>.1)console.log("too many block chord bars repeat one chord:",ratio.toFixed(2));
console.log(fail?"FAIL":"PASS");await b.close();process.exit(fail?1:0)})();
