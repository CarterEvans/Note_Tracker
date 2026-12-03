/* Recognises playing patterns in a score and measures how well each one goes */
const patterns=(()=>{
  const NAMES={scale:"Scale runs",arp1:"Arpeggios (about one octave)",arp2:"Two-octave arpeggios",broken:"Broken-chord accompaniment",chords:"Switching chords",leap:"Leaps",repeat:"Repeated notes",turn:"Turns",double:"Double notes",together:"Hands together"};
  /* returns Map "measure|rel|midi|left" -> set of pattern ids */
  function tag(score){
    const tags=new Map(),put=(g,id)=>g.midis.forEach(p=>{const k=g.m+"|"+g.rel+"|"+p+"|"+g.left;if(!tags.has(k))tags.set(k,new Set());tags.get(k).add(id)});
    const hands=[[],[]];
    score.measures.forEach((m,i)=>{for(const left of[0,1]){const g=new Map();for(const n of m.notes)if((n.staff>1?1:0)===left&&!n.tieStop){const r=Math.round(n.at*100)/100;if(!g.has(r))g.set(r,[]);g.get(r).push(n.midi)}
      [...g].sort((a,b)=>a[0]-b[0]).forEach(([rel,midis])=>hands[left].push({m:i,rel,left,midis:midis.sort((a,b)=>a-b)}))}});
    hands.forEach(seq=>{
      const one=i=>seq[i]&&seq[i].midis.length===1,step=i=>one(i)&&one(i+1)?seq[i+1].midis[0]-seq[i].midis[0]:null;
      /* runs of successive single notes whose every step passes the test */
      const runs=(ok,min,use)=>{let a=0;for(let i=0;i<seq.length;i++){const d=step(i);if(d!==null&&ok(d)&&(i===a||Math.sign(d)===Math.sign(step(i-1))||d===0))continue;if(i-a+1>=min)use(seq.slice(a,i+1));a=d!==null&&ok(d)?i:i+1}};
      const span=r=>Math.abs(r[r.length-1].midis[0]-r[0].midis[0]);
      runs(d=>Math.abs(d)>=1&&Math.abs(d)<=2,5,r=>r.forEach(g=>put(g,"scale")));
      runs(d=>Math.abs(d)>=3&&Math.abs(d)<=5,4,r=>{const s=span(r);if(s>=10)r.forEach(g=>put(g,s>=22?"arp2":"arp1"))});
      runs(d=>d===0,3,r=>r.forEach(g=>put(g,"repeat")));
      for(let i=0;i<seq.length;i++){
        const w=seq.slice(i,i+4);
        if(w.length===4&&w.every(g=>g.midis.length===1)){const p=w.map(g=>g.midis[0]),d=[p[1]-p[0],p[2]-p[1],p[3]-p[2]];
          if(d.every(x=>Math.abs(x)>=3&&Math.abs(x)<=9)&&!(d.every(x=>x>0)||d.every(x=>x<0))&&Math.max(...p)-Math.min(...p)<=16)w.forEach(g=>put(g,"broken"));
          if(p[0]===p[2]&&Math.abs(d[0])>=1&&Math.abs(d[0])<=2&&Math.abs(d[2])>=1&&Math.abs(d[2])<=2&&Math.sign(d[0])!==Math.sign(d[2]))w.forEach(g=>put(g,"turn"))}
        const a=seq[i],b=seq[i+1];if(!b)continue;
        if(a.midis.length===1&&b.midis.length===1&&Math.abs(b.midis[0]-a.midis[0])>7)put(b,"leap");
        if(a.midis.length>=3&&b.midis.length>=3&&a.midis.join()!==b.midis.join())put(b,"chords");
        if(a.midis.length===2&&b.midis.length===2){put(a,"double");put(b,"double")}
      }
    });
    const right=new Set(hands[0].map(g=>g.m+"|"+g.rel));for(const g of hands[1])if(right.has(g.m+"|"+g.rel)){put(g,"together");put(hands[0].find(x=>x.m===g.m&&x.rel===g.rel),"together")}
    return tags;
  }
  /* success per pattern over recent song tries; rows are [measure,midi,left,hit,ms,wrong,rel] */
  function results(data,pieces){
    const total={},cache={};let all=0,hits=0;
    for(const a of(data.songs||[]).filter(a=>a.notes).slice(-60)){
      const p=pieces.find(p=>p.id===a.piece);if(!p)continue;
      if(!cache[p.id])try{cache[p.id]=tag(parseScore(p.xml))}catch(e){cache[p.id]=new Map()}
      for(const n of a.notes){if(n[6]===undefined)continue;all++;hits+=n[3];
        for(const id of cache[p.id].get(n[0]+"|"+Math.round(n[6]*100)/100+"|"+n[1]+"|"+n[2])||[]){const t=total[id]||(total[id]={rows:[]});t.rows.push({hit:n[3],m:n[0],left:n[2],piece:a.piece,name:a.name,speed:a.speed})}}
    }
    const base=all?100*hits/all:0;
    return{base,list:Object.entries(total).map(([id,t])=>{const r=t.rows.slice(-80);return{id,name:NAMES[id],n:r.length,score:100*r.reduce((s,x)=>s+x.hit,0)/r.length,rows:r}}).sort((a,b)=>a.score-b.score)};
  }
  function suggestions(data,pieces){
    const{base,list}=results(data,pieces);
    return list.filter(x=>x.n>=12&&x.score<=75&&base-x.score>=10).slice(0,3).map(x=>{
      const bad={};for(const r of x.rows)if(!r.hit){const k=r.piece+"|"+r.m+"|"+r.left;(bad[k]=bad[k]||{n:0,r}).n++}
      const w=Object.values(bad).sort((a,b)=>b.n-a.n)[0].r;
      return{severity:base-x.score+15,kind:"Weak pattern",title:x.name,why:Math.round(x.score)+"% correct over "+x.n+" notes, against "+Math.round(base)+"% overall. Hardest spot: "+w.name+", measure "+(w.m+1)+".",
        action:{type:"song",id:w.piece,hand:w.left?"left":"right",from:Math.max(1,w.m),to:w.m+2,speed:Math.max(25,Math.round(w.speed*.8/5)*5),loop:true}}});
  }
  return{tag,results,suggestions,NAMES};
})();
window.patterns=patterns;
