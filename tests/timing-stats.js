/* Checks timing-stats.js (Music practice timing note by note, Carter's rules 2026-12-05). Run with: node tests/timing-stats.js */
const {chromium}=require('playwright');const path=require('path');const ROOT=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{const S=timingStats,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))},ok=(n,c,info)=>{if(!c)fails.push(n+(info!==undefined?" ("+JSON.stringify(info)+")":""))};
  const Q=600;
  /* a try: rows [m, midi, hand, hit, off, wrong, rel, vel, held, written, at] */
  const mk=(list,extra={})=>({notes:list.map(([at,midi,hand,off,held=500,wr=Q])=>[Math.floor(at/(4*Q)),midi,hand,1,off,0,(at/Q)%4,60,held,wr,at]),expected:list.length,correct:list.length,bpm:100,msq:Q,pedal:[],date:Date.now(),...extra});
  /* 1. steady quarters, a little early in a pattern on one note */
  const base=k=>[...Array(16)].map((_,i)=>[i*Q,60+(i%4),0,i===5?-45-k:((i*7+k)%5)-2]);
  const tries=[0,1,2,3].map(k=>mk(base(k)));
  const a=S.attempt(tries[0]);ok("timing score high",a.tScore>=85,a.tScore);ok("accuracy with timing",a.withTiming>=90&&a.withTiming<=100,a.withTiming);
  const per=S.across(tries);const n5=per.find(x=>x.m===1&&x.midi===61);ok("note 6 rushing",n5&&n5.lean==="rushing",n5);ok("others steady",per.filter(x=>x.lean).length===1,per.filter(x=>x.lean));
  /* 2. shaky: one note swings early and late */
  const sh=[80,-70,5,90].map(o=>mk(base(0).map((x,i)=>i===9?[x[0],x[1],0,o]:x)));const s9=S.across(sh).find(x=>x.m===2&&x.midi===61);ok("shaky",s9&&s9.shaky&&!s9.lean,s9);
  /* 3. drift: gradually later */
  const dr=S.attempt(mk([...Array(16)].map((_,i)=>[i*Q,60,0,i*12])));ok("drift found and significant",dr.drift&&dr.drift.total>=150&&dr.drift.sig,dr.drift);
  /* 4. hesitation before measure 3 */
  const he=S.attempt(mk([...Array(12)].map((_,i)=>[i*Q,60+i,0,i>=8?260:0])));want("hesitation",he.hes.map(x=>[x.m,x.ms]),[[2,260]]);
  /* 5. hands together: left hand 45 ms late on beat 1s */
  const ht=S.attempt(mk([...Array(8)].flatMap((_,i)=>[[i*Q,64,0,0],...(i%4===0?[[i*Q,48,1,45]]:[])])));want("hands together",ht.together.map(x=>[x.first,x.gap,x.sig]),[["right",45,true],["right",45,true]]);
  /* 6. releases: staccato-short and overheld */
  const rl=S.attempt(mk([[0,60,0,0,200],[Q,62,0,0,550],[2*Q,64,0,0,900]]));want("releases",rl.rel.map(x=>x.kind),["let go early","held too long"]);
  /* 7. rhythm shape: a dotted pair played as a triplet */
  const dp=[];for(let b=0;b<4;b++){dp.push([b*Q,60,0,0,400,450]);dp.push([b*Q+450,62,0,-50,100,150])}dp.push([4*Q,60,0,0]);
  const rs=S.attempt(mk(dp));ok("dotted pair like a triplet",rs.shape.length>=3&&rs.shape.every(x=>x.fig==="dotted pair"&&x.sig&&x.played[0]===67),rs.shape);
  /* 8. uneven sixteenths */
  const us=[];for(let b=0;b<2;b++)for(let k=0;k<4;k++)us.push([b*Q+k*150,60+k,0,k%2?25:0,120,150]);us.push([2*Q,60,0,0]);
  const u=S.attempt(mk(us));ok("uneven sixteenths",u.shape.some(x=>x.fig==="sixteenths"&&x.uneven),u.shape);
  /* 9. pedal lifted late */
  const pl=S.attempt(mk([[0,48,1,0],[2*Q,50,1,0],[4*Q,48,1,0]],{pedal:[[10,1],[2*Q+250,0],[2*Q+300,1]]}));ok("pedal lift late",pl.ped.some(x=>x.ms===250&&x.sig),pl.ped);
  /* 10. html renders, progress by day */
  const day=24*3600*1000,hist=[0,1,2,3].map(k=>({...mk(base(k)),date:Date.now()-(3-k)*day}));const h=S.html(hist[3],hist);
  ok("html has the chart and rushing",/<svg/.test(h)&&/rushing/.test(h)&&/Progress at 100 BPM/.test(h),h.slice(0,300));
  /* 11. practice.js rows carry the written time and the try its BPM */
  const g=grade([{ms:0,midi:60,m:0,rel:0,staff:1},{ms:600,midi:62,m:0,rel:1,staff:1}],[{ms:10,midi:60,end:500},{ms:590,midi:62,end:1100}]);want("row has written ms",g.notes.map(x=>x[10]),[0,600]);
  return{fails}});
console.log(JSON.stringify(r,null,1));if(errs.length)console.log("page errors:",errs);await b.close();process.exit(r.fails.length||errs.length?1:0)})();
