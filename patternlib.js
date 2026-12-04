/* Pattern library: named note patterns and rhythm patterns that can be crossed (any pattern in any rhythm).
   Each pattern sits in a tree (family › group › …) and its own name is its notation.

   Note code, counted from the root of the chord in force:
     1 root, 2 3 4 5 6 7 scale steps above it, 8 the root an octave up (9 = 2 an octave up, and so on)
     '  raises a note an octave, ,  lowers it      e.g. 3' = the third an octave up, 7, = the seventh below
     [ ] notes played together; spaces separate notes played one after another
     b or # before a number flats or sharps it from the chord root's own major scale, so b7 is always a minor 7th above the root
   Rhythm code, one length per note: w whole, h half, q quarter, e eighth; a dot after it makes it dotted;
     r in front makes it a rest, e.g. "q. e rh" */
const patternLib=(()=>{
  /* "from" names a piece or style where the figure is heard. Songs still under copyright only lend their general
     accompaniment shape, never their melody. */
  const NOTES=[
    {path:["Arpeggios","From an octave","Up"],code:"[1 8] 3' 5' 8'",hand:"left"},
    {path:["Arpeggios","Root position","Up"],code:"1 3 5 8",hand:"any"},
    {path:["Arpeggios","Root position","Up and back"],code:"1 3 5 8 5 3",hand:"any"},
    {path:["Arpeggios","Classical","Bach prelude figure"],code:"1 3 5 8 10 5 8 10",hand:"right",from:"Bach, Prelude in C (Well-Tempered Clavier I)"},
    {path:["Arpeggios","Classical","Für Elise left hand"],code:"1 5 8",hand:"left",from:"Beethoven, Für Elise"},
    {path:["Arpeggios","Classical","Moonlight broken chord"],code:"5, 1 3",hand:"right",from:"Beethoven, Moonlight Sonata, 1st movement"},
    {path:["Arpeggios","Classical","Romantic wide spread"],code:"1 5 10 5",hand:"left",from:"Chopin nocturnes"},
    {path:["Arpeggios","Classical","Clementi sonatina"],code:"1 3 5 3 1 3 5 3",hand:"left",from:"classical sonatinas, such as Clementi Op. 36"},
    {path:["Arpeggios","Pop ballad","Rolling 1-5-8-9-10"],code:"1 5 8 9 10 5",hand:"left",from:"pop and worship ballads"},
    {path:["Arpeggios","Pop ballad","Open 1-5-10"],code:"1 5 10 5 8 5",hand:"left",from:"film and solo-piano ballads"},
    {path:["Arpeggios","Pop","Falling three-note cycle"],code:"8 5 3",hand:"right",from:"pop piano riffs with a falling three-note arpeggio over even eighths"},
    {path:["Broken chords","Alberti"],code:"1 5 3 5",hand:"left",from:"Mozart, Sonata in C K. 545"},
    {path:["Broken chords","Up and back"],code:"1 3 5 3",hand:"any"},
    {path:["Bass","Root and fifth"],code:"1 5",hand:"left"},
    {path:["Bass","Octaves"],code:"[1 8]",hand:"left"},
    {path:["Bass","Bossa nova","Root and low fifth"],code:"1 5,",hand:"left",from:"bossa nova"},
    {path:["Bass","Jazz walking","Scale up"],code:"1 2 3 5",hand:"left",from:"jazz walking bass"},
    {path:["Bass","Jazz walking","Chord tones up"],code:"1 3 5 6",hand:"left",from:"jazz walking bass"},
    {path:["Bass","Jazz walking","Down from the octave"],code:"8 7 6 5",hand:"left",from:"jazz walking bass"},
    {path:["Bass","Jazz walking","Chromatic approach"],code:"1 3 5 #5",hand:"left",from:"jazz walking bass"},
    {path:["Bass","Boogie-woogie","Walking up and down"],code:"1 3 5 6 b7 6 5 3",hand:"left",from:"boogie-woogie and early rock and roll"},
    {path:["Bass","Boogie-woogie","Shuffle fifth-sixth"],code:"[1 5] [1 6]",hand:"left",from:"rock and roll piano and guitar shuffle"},
    {path:["Bass","Blues","Octave with fifth"],code:"1 8 5 b7",hand:"left",from:"blues piano"},
    {path:["Block chords","Root position"],code:"[1 3 5]",hand:"any"},
    {path:["Block chords","Jazz shell","Root and 7th"],code:"[1 b7]",hand:"left",from:"jazz comping (shell voicing)"},
    {path:["Block chords","Jazz shell","Root and 3rd"],code:"[1 3]",hand:"left",from:"jazz comping (shell voicing)"},
    {path:["Block chords","Jazz rootless","3-5-7-9"],code:"[3 5 7 9]",hand:"left",from:"jazz comping (rootless voicing)"},
    {path:["Stride"],code:"1, [1 3 5]",hand:"left"},
    {path:["Stride","Ragtime oom-pah"],code:"1, [3 5 8] 5, [3 5 8]",hand:"left",from:"Joplin, The Entertainer and Maple Leaf Rag"},
    {path:["Scale runs","Up"],code:"1 2 3 4 5",hand:"right"},
    {path:["Scale runs","Down"],code:"5 4 3 2 1",hand:"right"},
    {path:["Scale runs","Pentatonic up"],code:"1 2 3 5 6 8",hand:"right",from:"pop, rock and gospel riffs"},
    {path:["Neighbour notes","Upper"],code:"3 4 3",hand:"right"},
    {path:["Neighbour notes","Lower"],code:"1 7, 1",hand:"right"},
    {path:["Neighbour notes","Chromatic lower"],code:"5 #4 5 #4 5",hand:"right",from:"Beethoven, Für Elise opening"},
    {path:["Melody","Classical","Stepwise phrase"],code:"3 3 4 5 5 4 3 2",hand:"right",from:"Beethoven, Ode to Joy"},
    {path:["Melody","Folk","Leap and step down"],code:"1 1 5 5 6 6 5",hand:"right",from:"Twinkle, Twinkle, Little Star"},
    {path:["Melody","Blues","Blue-note slide"],code:"b3 3 5 3 1",hand:"right",from:"blues and boogie-woogie licks"},
    {path:["Melody","Gospel","Six-five-three"],code:"6 5 3 1",hand:"right",from:"gospel and soul piano"},
    {path:["Repeated notes"],code:"5 5 5",hand:"right"}
  ];
  const RHYTHMS=[
    {path:["Even","Quarters"],code:"q"},
    {path:["Even","Eighths"],code:"e e"},
    {path:["Even","Halves"],code:"h"},
    {path:["Long–short","Quarter and two eighths"],code:"q e e"},
    {path:["Long–short","Two eighths and quarter"],code:"e e q"},
    {path:["Long–short","Half and two quarters"],code:"h q q"},
    {path:["Dotted","Dotted quarter and eighth"],code:"q. e"},
    {path:["Dotted","Bossa nova bass"],code:"q. e q. e",from:"bossa nova"},
    {path:["Syncopation","Eighth, quarter, eighth"],code:"e q e"},
    {path:["Syncopation","Charleston"],code:"q. e rh",from:"1920s dance bands"},
    {path:["Syncopation","3+3+2"],code:"q. q. q",from:"tresillo, heard across Latin, pop and rock"},
    {path:["Syncopation","Habanera"],code:"q. e q q",from:"Bizet, Carmen (Habanera)"},
    {path:["Syncopation","Pop push"],code:"e q q q e",from:"pop piano comping"},
    {path:["Syncopation","Anticipation"],code:"q q q. e",from:"pop and rock, the last eighth pushes into the next bar"}
  ];
  const BASE={w:8,h:4,q:2,e:1};   /* lengths in eighths */
  function parseNotes(code){
    const steps=[],re=/\[([^\]]*)\]|(\S+)/g;let m;
    const one=t=>{const x=t.match(/^([b#]?)(\d+)(['’,]*)$/);if(!x)throw Error("Can't read note "+t+" in "+code);
      const n=+x[2];if(n<1)throw Error("Degrees start at 1 in "+code);
      return{step:n-1+7*([...x[3]].filter(c=>c!==",").length-[...x[3]].filter(c=>c===",").length),alter:x[1]==="b"?-1:x[1]==="#"?1:0}};
    while((m=re.exec(code)))steps.push((m[1]!==undefined?m[1].trim().split(/\s+/):[m[2]]).map(one));
    if(!steps.length)throw Error("Empty pattern");
    return steps;
  }
  function parseRhythm(code){
    return code.trim().split(/\s+/).map(t=>{const x=t.match(/^(r?)([whqe])(\.?)$/);if(!x)throw Error("Can't read rhythm "+t+" in "+code);
      const len=BASE[x[2]]*(x[3]?1.5:1);if(len%1)throw Error("A dotted eighth needs sixteenths, which aren't supported yet");return{len,rest:!!x[1]}});
  }
  const name=p=>[...p.path,p.code].join(" › ");
  const byCode=(list,code)=>list.find(p=>p.code===code);
  /* the lowest and highest step a pattern reaches above its root */
  const reach=steps=>{const all=steps.flat().map(n=>n.step);return[Math.min(...all),Math.max(...all)]};
  /* ---- scoring each pattern from saved first reads ---- */
  const ON=()=>typeof ONTIME!=="undefined"?ONTIME:100,pc=v=>Math.round(v)+"%";
  /* level 0 = family, 1 = group, 2 = the exact pattern */
  const at=(code,level)=>{const p=byCode(NOTES,code);if(!p)return code;return level+1>=p.path.length?name(p):p.path.slice(0,level+1).join(" › ")};
  const rName=c=>c==="fill"?"Filler":c;
  function rows(sight){
    const out=[];for(const a of(sight||[]).filter(a=>a.pat&&a.notes).slice(-80))a.notes.forEach((n,i)=>{const t=a.pat[i];if(!t)return;
      out.push({p:t[0],r:t[1],v:t[3]||"",hand:n[2]?"left":"right",hit:n[3],on:n[3]&&n[4]!==null&&Math.abs(n[4])<=ON()?1:0,opts:a.opts})});
    return out;
  }
  const score=l=>({n:l.length,notes:100*l.reduce((s,x)=>s+x.hit,0)/l.length,on:100*l.reduce((s,x)=>s+x.on,0)/l.length});
  const group=(l,k)=>{const g=new Map();for(const x of l){const key=k(x);if(!g.has(key))g.set(key,[]);g.get(key).push(x)}return g};
  function statsHTML(sight,level=2,hand="both"){
    const all=rows(sight).filter(x=>hand==="both"||x.hand===hand);
    const btn=(k,v,t,on)=>`<button data-${k}="${v}"${on?" class='sel'":""}>${t}</button>`;
    let h="<div class='tabs'>"+[[0,"Families"],[1,"Groups"],[2,"Exact patterns"]].map(([v,t])=>btn("plevel",v,t,v===level)).join("")+"</div><div class='tabs'>"+[["both","Both hands"],["right","Right hand"],["left","Left hand"]].map(([v,t])=>btn("phand",v,t,v===hand)).join("")+"</div>";
    if(!all.length)return h+"<p>No pattern scores yet. Play a first read in Sight reading with the Patterns category.</p>";
    const order=[...RHYTHMS.map(r=>r.code),"fill"],rs=[...new Set(all.map(x=>x.r))].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    const cell=l=>{if(!l||!l.length)return"<td></td>";const s=score(l);return`<td style="background:hsla(${Math.round(Math.max(0,Math.min(100,s.notes))*1.2)},60%,40%,${l.length<4?.25:.6})" title="${s.n} notes">${pc(s.notes)}<br><small>${pc(s.on)} on time · ${s.n}</small></td>`};
    const pats=[...group(all,x=>at(x.p,level))].map(([k,l])=>({k,l,s:score(l)})).sort((a,b)=>a.s.notes-b.s.notes);
    h+="<p><small>Each cell: notes right, then on time and how many notes, from your last 80 first reads. Weakest patterns first. Faded cells have fewer than 4 notes.</small></p>";
    h+="<div class='tw'><table><tr><th>Pattern</th><th>All rhythms</th>"+rs.map(r=>`<th title="${rName(r)}">${rName(r)}</th>`).join("")+"</tr>"+
      pats.map(p=>{const by=group(p.l,x=>x.r);return"<tr><td>"+p.k+"</td>"+cell(p.l)+rs.map(r=>cell(by.get(r))).join("")+"</tr>"}).join("")+"</table></div>";
    const bl=[...group(all.filter(x=>x.v),x=>x.v)];
    if(bl.length)h+="<h4>Blended figures</h4><div class='tw'><table><tr><th>How the motif was changed</th><th>Score</th></tr><tr><td>Played as written</td>"+cell(all.filter(x=>!x.v))+"</tr>"+bl.map(([v,l])=>"<tr><td>"+({join:"Joined with another motif",reverse:"Played backwards",invert:"Turned upside down",shift:"Moved up"}[v]||v)+"</td>"+cell(l)+"</tr>").join("")+"</table></div>";
    return h;
  }
  /* the weakest exact pattern and rhythm pairs, for What to practise */
  function weakest(sight){
    const all=rows(sight);if(all.length<20)return[];const base=score(all).notes;
    return[...group(all,x=>x.p+"|"+x.r+"|"+x.hand)].map(([k,l])=>({p:l[0].p,r:l[0].r,hand:l[0].hand,opts:l[l.length-1].opts,...score(l.slice(-40))}))
      .filter(x=>x.n>=12&&x.notes<75&&base-x.notes>=10).sort((a,b)=>a.notes-b.notes).slice(0,3)
      .map(x=>({severity:base-x.notes+15,kind:"Weak pattern",title:at(x.p,2)+" @ "+rName(x.r)+", "+x.hand+" hand",
        why:pc(x.notes)+" of notes right and "+pc(x.on)+" on time over "+x.n+" notes, against "+pc(base)+" across all patterns.",
        action:x.opts?{type:"sightPattern",opts:{...x.opts,hand:x.hand,cat:"patterns",blend:false,[x.hand==="left"?"lpat":"rpat"]:[x.p],rhythms:x.r==="fill"?x.opts.rhythms:[x.r]}}:null}));
  }
  return{NOTES,RHYTHMS,parseNotes,parseRhythm,name,reach,statsHTML,weakest,note:c=>byCode(NOTES,c),rhythm:c=>byCode(RHYTHMS,c),
    noteName:c=>{const p=byCode(NOTES,c);return p?name(p):c},rhythmName:c=>{const p=byCode(RHYTHMS,c);return p?name(p):c}};
})();
window.patternLib=patternLib;
