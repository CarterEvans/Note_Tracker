/* Music practice timing, note by note (Carter's rules, 2026-12-05, spec doc "Free play: what gets measured and recorded").
   From each try's note rows (practice.js grade(): [measure, pitch, hand, hit, ms early(-)/late, wrong pitch, beat in measure,
   velocity, ms held, ms written, ms from the section start]) and the try's pedal moves:
   - the latest try: how early or late every note was (a chart), plus its timing score
   - per note, across tries at the same BPM: average distance off (the timing score: 100% exact, 0% at 150 ms; it counts
     toward accuracy as the average of right pitch and timing), rushing/dragging (off the same way 3 of 4 times, 30 ms
     average lean, 3+ tries), shaky (off in no pattern, misses swinging more than 50 ms, 3+ tries)
   - flagged separately: releases (let go early / held too long), hesitations (a pause before a note much longer than
     written), hands together (a gap over 30 ms between hands on notes written together, and which hand was first),
     rhythm shape (how each beat was split vs written, e.g. a dotted pair played like a triplet; uneven sixteenths), drift
     (gradually pulling ahead of or behind the metronome), pedal timing (pedal lifts vs the new bass/chord), and where in
     the beat (timing by on/off the beat, note value and hand, across every piece)
   - progress over days: the section's average distance off per day at this BPM.
   All numbers are starting values, to be tuned in a testing session (Carter). */
const timingStats=(()=>{
  const ZERO=150,LEAN=30,SHAKY=50,MIN=3,SAME=.75,HANDS=30,SHAPE=10,HES_X=1.35,HES_MS=120,DRIFT=100,REL_SHORT=60,REL_LONG=130;
  const avg=a=>a.length?a.reduce((t,x)=>t+x,0)/a.length:0,sd=a=>{const m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)))};
  const NAMES=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"],nm=m=>NAMES[m%12]+(Math.floor(m/12)-1);
  const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
  const score=ms=>Math.max(0,100*(1-Math.abs(ms)/ZERO));
  const sign=x=>x>0?"+"+Math.round(x):String(Math.round(x));
  /* the hit notes of a try, in time order */
  const rows=r=>(r&&r.notes||[]).filter(x=>x[3]&&x[4]!=null&&x[10]!=null).map(x=>({m:x[0],midi:x[1],hand:x[2]?"L":"R",off:x[4],rel:x[6],v:x[7],held:x[8],wr:x[9],at:x[10]})).sort((a,b)=>a.at-b.at||a.midi-b.midi);
  const keyOf=n=>n.m+"|"+n.hand+"|"+n.midi+"|"+Math.round((n.rel||0)*100);
  const VAL=[[4,"whole notes"],[3,"dotted halves"],[2,"halves"],[1.5,"dotted quarters"],[1,"quarters"],[.75,"dotted eighths"],[.5,"eighths"],[1/3,"triplet eighths"],[.25,"sixteenths"]];
  const valOf=(ms,msq)=>{if(!ms||!msq)return null;const b=ms/msq;let best=null,bd=9;for(const[v,n]of VAL){const d=Math.abs(v-b)/v;if(d<bd){bd=d;best=n}}return bd<=.2?best:null};

  /* one try */
  function attempt(r){const ns=rows(r);if(!ns.length)return null;const msq=r.msq||(r.bpm?60000/r.bpm:null);
    const exp=r.expected||ns.length,tScore=Math.round(ns.reduce((t,n)=>t+score(n.off),0)/exp),withTiming=Math.round(((r.correct||ns.length)/exp*100+tScore)/2);
    /* drift: the straight line through early/late over the try */
    let drift=null;if(ns.length>=8){const xs=ns.map(n=>n.at),ys=ns.map(n=>n.off),mx=avg(xs),my=avg(ys),sxx=xs.reduce((t,x)=>t+(x-mx)**2,0);
      if(sxx>0){const slope=xs.reduce((t,x,i)=>t+(x-mx)*(ys[i]-my),0)/sxx,total=slope*(xs[xs.length-1]-xs[0]),q=Math.max(2,Math.floor(ns.length/4));
        drift={total:Math.round(total),start:Math.round(avg(ys.slice(0,q))),end:Math.round(avg(ys.slice(-q))),sig:Math.abs(total)>=DRIFT}}}
    /* onsets per hand (notes written together = one onset) */
    const onsets={R:[],L:[]};for(const n of ns){const L=onsets[n.hand],o=L[L.length-1];if(o&&Math.abs(o.at-n.at)<1)o.ns.push(n);else L.push({at:n.at,m:n.m,ns:[n]})}
    for(const h of["R","L"])for(const o of onsets[h])o.off=avg(o.ns.map(n=>n.off));
    /* hesitations: the pause before a note much longer than written */
    const hes=[];for(const h of["R","L"]){const L=onsets[h];for(let i=1;i<L.length;i++){const w=L[i].at-L[i-1].at,p=w+L[i].off-L[i-1].off;
      if(w>0&&p>w*HES_X&&p-w>=HES_MS)hes.push({m:L[i].m,hand:h,from:L[i-1].ns.map(n=>nm(n.midi)).join(" "),to:L[i].ns.map(n=>nm(n.midi)).join(" "),ms:Math.round(p-w)})}}
    /* hands together */
    const together=[];for(const o of onsets.R){const l=onsets.L.find(x=>Math.abs(x.at-o.at)<1);if(!l)continue;const gap=l.off-o.off;together.push({m:o.m,gap:Math.round(gap),first:gap>0?"right":"left",sig:Math.abs(gap)>=HANDS})}
    /* releases */
    const rel=[];for(const n of ns){if(n.held==null||!n.wr)continue;const pct=Math.round(n.held/n.wr*100);if(pct<REL_SHORT||pct>REL_LONG)rel.push({m:n.m,hand:n.hand,note:nm(n.midi),pct,kind:pct<REL_SHORT?"let go early":"held too long"})}
    /* rhythm shape: how each beat was split, played vs written */
    const shape=[];if(msq)for(const h of["R","L"]){const L=onsets[h];
      for(let i=0;i<L.length;i++){const b=L[i].at/msq;if(Math.abs(b-Math.round(b))>.02)continue;const bi=Math.round(b),grp=[L[i]];let j=i+1;
        while(j<L.length&&L[j].at/msq<bi+1-.02){grp.push(L[j]);j++}
        if(grp.length<2||j>=L.length||Math.abs(L[j].at/msq-(bi+1))>.02)continue;
        const wEnd=L[j].at,pt=x=>x.at+x.off,pEnd=pt(L[j]),ws=grp.map((g,k)=>((k+1<grp.length?grp[k+1].at:wEnd)-g.at)/msq),ps=grp.map((g,k)=>((k+1<grp.length?pt(grp[k+1]):pEnd)-pt(g))/(pEnd-pt(grp[0])));
        if(!(pEnd>pt(grp[0])))continue;
        const fig=ws.length===2&&Math.abs(ws[0]-.75)<.02?"dotted pair":ws.length===2&&Math.abs(ws[0]-.5)<.02?"eighths":ws.length===3&&ws.every(x=>Math.abs(x-1/3)<.02)?"triplet":ws.length===4&&ws.every(x=>Math.abs(x-.25)<.02)?"sixteenths":"other";
        const diff=Math.round(Math.max(...ws.map((w,k)=>Math.abs(w-ps[k])))*100),uneven=fig==="sixteenths"&&ps[0]-ps[1]>=.05&&ps[2]-ps[3]>=.05;
        /* played nearer another common figure than the written one (a dotted pair like a triplet, eighths swung) */
        const like=fig==="dotted pair"&&Math.abs(ps[0]-2/3)<Math.abs(ps[0]-.75)?"like a triplet":fig==="eighths"&&Math.abs(ps[0]-2/3)<Math.abs(ps[0]-.5)?"swung (long-short)":null;
        shape.push({m:L[i].m,hand:h,fig,written:ws.map(x=>Math.round(x*100)),played:ps.map(x=>Math.round(x*100)),diff,uneven,like,sig:diff>=SHAPE||uneven||!!like})}}
    /* pedal timing: each lift against the nearest new bass note (the left hand's onsets, else the lowest notes) */
    const ped=[];const bassOn=(onsets.L.length?onsets.L:onsets.R).map(o=>o.at);
    for(const[t,d]of r.pedal||[]){if(d||!bassOn.length)continue;let best=bassOn[0];for(const a of bassOn)if(Math.abs(a-t)<Math.abs(best-t))best=a;const off=t-best;if(msq&&Math.abs(off)>msq)continue;
      ped.push({ms:Math.round(off),sig:Math.abs(off)>=(msq?msq/4:150)})}
    /* where in the beat (this try): on/off the beat, note value, hand */
    const where={beat:{},val:{},hand:{}};const add=(o,k,x)=>{const a=o[k]||(o[k]=[0,0]);a[0]+=x;a[1]++};
    for(const n of ns){add(where.beat,Math.abs((n.rel||0)-Math.round(n.rel||0))<.02?"on the beat":"off the beat",n.off);const v=valOf(n.wr,msq);if(v)add(where.val,v,n.off);add(where.hand,n.hand==="L"?"left hand":"right hand",n.off)}
    return{notes:ns.map(n=>({m:n.m,midi:n.midi,hand:n.hand,off:n.off,at:n.at})),tScore,withTiming,drift,hes,together,rel,shape,ped,where,avgAbs:Math.round(avg(ns.map(n=>Math.abs(n.off))))}}

  /* per note across tries at the same BPM */
  function across(tries){const by=new Map();
    for(const r of tries)for(const n of rows(r)){const k=keyOf(n);if(!by.has(k))by.set(k,{m:n.m,midi:n.midi,hand:n.hand,offs:[]});by.get(k).offs.push(n.off)}
    const out=[];for(const x of by.values()){const o=x.offs;if(o.length<MIN)continue;const bias=avg(o),abs=avg(o.map(Math.abs)),spread=sd(o),same=o.filter(v=>Math.sign(v)===Math.sign(bias)&&v!==0).length/o.length;
      const lean=Math.abs(bias)>=LEAN&&same>=SAME?(bias<0?"rushing":"dragging"):null,shaky=!lean&&spread>SHAKY;
      out.push({...x,n:o.length,bias:Math.round(bias),abs:Math.round(abs),spread:Math.round(spread),score:Math.round(score(abs)),lean,shaky})}
    return out}
  /* where in the beat across every piece: which kinds of notes lean early or late */
  function patterns(all){const sum={};for(const r of all){const a=attempt(r);if(!a)continue;for(const[g,o]of Object.entries(a.where))for(const[k,[s,n]]of Object.entries(o)){const x=sum[g+"|"+k]||(sum[g+"|"+k]=[0,0]);x[0]+=s;x[1]+=n}}
    return Object.entries(sum).filter(([,v])=>v[1]>=20).map(([k,[s,n]])=>({group:k.split("|")[0],kind:k.split("|")[1],bias:Math.round(s/n),n})).filter(x=>Math.abs(x.bias)>=LEAN/2).sort((a,b)=>Math.abs(b.bias)-Math.abs(a.bias))}
  /* progress over days at this BPM */
  function days(tries){const g=new Map();for(const r of tries){const a=attempt(r);if(!a)continue;const d=new Date(r.date||Date.now()),k=d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();if(!g.has(k))g.set(k,{d,v:[]});g.get(k).v.push(a.avgAbs)}
    return[...g.values()].map(x=>({day:x.d.toLocaleDateString([],{month:"short",day:"numeric"}),ms:Math.round(avg(x.v)),n:x.v.length}))}

  /* the latest try's early/late, note by note */
  function chart(a){const ns=a.notes;if(ns.length<2)return"";const W=640,H=120,pad=26,t0=ns[0].at,t1=ns[ns.length-1].at||1,X=t=>pad+(t-t0)/Math.max(1,t1-t0)*(W-pad-8),lim=Math.max(150,...ns.map(n=>Math.abs(n.off))),Y=o=>H/2-o/lim*(H/2-12);
    const col=o=>Math.abs(o)<=30?"#2fbf71":o<0?"#7393ff":"#e8a23c";let marks="",lastM=null;
    for(const n of ns){if(n.m!==lastM){lastM=n.m;marks+=`<line x1="${X(n.at).toFixed(1)}" x2="${X(n.at).toFixed(1)}" y1="6" y2="${H-6}" stroke="#272d3a"/><text x="${(X(n.at)+2).toFixed(1)}" y="${H-2}" font-size="9" fill="#8f98aa">${n.m+1}</text>`}}
    const dots=ns.map(n=>`<circle cx="${X(n.at).toFixed(1)}" cy="${Y(n.off).toFixed(1)}" r="3" fill="${col(n.off)}"><title>Measure ${n.m+1}, ${nm(n.midi)} (${n.hand==="L"?"left":"right"} hand): ${n.off===0?"on time":Math.abs(n.off)+" ms "+(n.off<0?"early":"late")}</title></circle>`).join("");
    return`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block" role="img" aria-label="How early or late each note was"><line x1="${pad}" x2="${W-8}" y1="${H/2}" y2="${H/2}" stroke="#555"/>${marks}<text x="2" y="12" font-size="9" fill="#8f98aa">late</text><text x="2" y="${H-14}" font-size="9" fill="#8f98aa">early</text>${dots}</svg><small style="color:#8f98aa">Each dot is a note: above the line late, below early (green within 30 ms). Lines mark measures. Hover a dot for the note.</small>`}

  function html(r,history){const a=attempt(r);if(!a)return"";const bpm=r.bpm?Math.round(r.bpm):null;
    const same=(history||[]).filter(x=>x.bpm&&bpm&&Math.round(x.bpm)===bpm&&x.notes);const per=across(same);
    const li=xs=>xs.length?"<ul style='margin:4px 0 8px 18px;padding:0'>"+xs.map(x=>"<li>"+x+"</li>").join("")+"</ul>":"";
    const rush=per.filter(x=>x.lean).sort((x,y)=>Math.abs(y.bias)-Math.abs(x.bias)).slice(0,6),shaky=per.filter(x=>x.shaky).sort((x,y)=>y.spread-x.spread).slice(0,6);
    const where=n=>"m. "+(n.m+1)+" "+nm(n.midi)+" ("+(n.hand==="L"?"LH":"RH")+")";
    const hesN=a.hes.slice().sort((x,y)=>y.ms-x.ms).slice(0,5),tog=a.together.filter(x=>x.sig),rel=a.rel.slice(0,6),shp=a.shape.filter(x=>x.sig).slice(0,6),pd=a.ped.filter(x=>x.sig);
    const pats=patterns((window.stats&&stats.data?stats.data().songs:[]).filter(x=>x.notes)).slice(0,3);
    const dd=days(same);
    let h=`<h4>⏱ Timing, note by note</h4>${chart(a)}<table><tr><td>Timing score</td><td><b>${a.tScore}%</b> <small>(100% exact, 0% at ${ZERO} ms off)</small></td></tr><tr><td>Accuracy with timing</td><td><b>${a.withTiming}%</b> <small>(right notes and timing, averaged)</small></td></tr><tr><td>Average distance off</td><td>${a.avgAbs} ms</td></tr></table>`;
    if(a.drift)h+=`<p>${a.drift.sig?"⚠ ":""}<b>Drift:</b> ${a.drift.total===0?"none":(a.drift.total<0?"pulled ahead of":"fell behind")+" the metronome by about "+Math.abs(a.drift.total)+" ms over the section"} (start ${sign(a.drift.start)} ms, end ${sign(a.drift.end)} ms)${a.drift.sig?"":" · not significant"}.</p>`;
    if(bpm)h+=same.length>=MIN?`<p><b>Across your ${same.length} tries at ${bpm} BPM:</b></p>`+(rush.length?"Rushing or dragging:"+li(rush.map(x=>where(x)+": "+x.lean+", "+Math.abs(x.bias)+" ms "+(x.bias<0?"early":"late")+" on average ("+x.n+" tries)")):"<p>No note consistently rushed or dragged.</p>")+(shaky.length?"Shaky (off in no pattern):"+li(shaky.map(x=>where(x)+": misses swing ±"+x.spread+" ms")):""):`<p><small>Rushing, dragging and shaky notes show after ${MIN} tries at ${bpm} BPM (${same.length} so far).</small></p>`;
    if(hesN.length)h+="Hesitations (a pause much longer than written):"+li(hesN.map(x=>"m. "+(x.m+1)+" ("+(x.hand==="L"?"LH":"RH")+"): "+x.from+" → "+x.to+", "+x.ms+" ms extra"));
    if(tog.length)h+="Hands not together (over "+HANDS+" ms):"+li(tog.slice(0,6).map(x=>"m. "+(x.m+1)+": "+x.first+" hand first by "+Math.abs(x.gap)+" ms"));
    if(rel.length)h+="Releases:"+li(rel.map(x=>"m. "+(x.m+1)+" "+x.note+" ("+(x.hand==="L"?"LH":"RH")+"): "+x.kind+" ("+x.pct+"% of its value)"));
    if(shp.length)h+="Rhythm shape (how the beat was split):"+li(shp.map(x=>"m. "+(x.m+1)+" ("+(x.hand==="L"?"LH":"RH")+") "+x.fig+": written "+x.written.join("/")+", played "+x.played.join("/")+(x.uneven?" · uneven sixteenths":"")+(x.like?" · "+x.like:"")));
    if(pd.length)h+="Pedal timing:"+li(pd.slice(0,5).map(x=>"pedal lifted "+Math.abs(x.ms)+" ms "+(x.ms<0?"before":"after")+" the new bass note"));
    if(pats.length)h+="Where in the beat (all your pieces):"+li(pats.map(x=>"you tend to be "+(x.bias<0?"early":"late")+" on "+x.kind+" ("+sign(x.bias)+" ms, "+x.n+" notes)"));
    if(dd.length>=2)h+=`<p><b>Progress at ${bpm} BPM:</b> average distance off by day: ${dd.slice(-7).map(x=>x.day+" "+x.ms+" ms").join(" → ")}</p>`;
    return`<div class="tmStats" style="margin-top:10px">${h}</div>`}
  return{attempt,across,patterns,days,html,chart,rows,LIMITS:{ZERO,LEAN,SHAKY,MIN,SAME,HANDS,SHAPE,HES_X,HES_MS,DRIFT,REL_SHORT,REL_LONG}};
})();
window.timingStats=timingStats;
