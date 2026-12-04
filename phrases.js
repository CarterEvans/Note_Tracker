/* Phrases to borrow from when sight reading writes a melody.
   Each tune is written out by hand from melodies that are in the public domain (traditional tunes, and pieces
   published before 1929), so no edition's copyright applies. The blues and jazz figures are common idioms
   written for this app. Pieces in your Music library are used the same way.
   A note is "degree:length". Degrees count up from the key note (1), with ' for an octave up and , for an octave
   down (8 is the key note an octave up). b or # bends it a half step. Lengths count eighths. r is a rest. */
const phraseBank=(()=>{
  const TUNES=[
    {id:"ode",name:"Ode to Joy (Beethoven, 1824)",genres:["classical","pop"],beats:4,bars:["3:2 3:2 4:2 5:2","5:2 4:2 3:2 2:2","1:2 1:2 2:2 3:2","3:3 2:1 2:4","2:2 2:2 3:2 1:2","2:2 3:1 4:1 3:2 1:2","2:2 3:1 4:1 3:2 2:2","1:2 2:2 5,:4"]},
    {id:"twinkle",name:"Twinkle, Twinkle (traditional, 1761)",genres:["classical","pop"],beats:4,bars:["1:2 1:2 5:2 5:2","6:2 6:2 5:4","4:2 4:2 3:2 3:2","2:2 2:2 1:4","5:2 5:2 4:2 4:2","3:2 3:2 2:4"]},
    {id:"frere",name:"Frère Jacques (traditional)",genres:["classical","pop"],beats:4,bars:["1:2 2:2 3:2 1:2","3:2 4:2 5:4","5:1 6:1 5:1 4:1 3:2 1:2","1:2 5,:2 1:4"]},
    {id:"mary",name:"Mary Had a Little Lamb (traditional, 1830s)",genres:["pop"],beats:4,bars:["3:2 2:2 1:2 2:2","3:2 3:2 3:4","2:2 2:2 2:4","3:2 5:2 5:4","3:2 3:2 3:2 3:2","2:2 2:2 3:2 2:2","1:8"]},
    {id:"yankee",name:"Yankee Doodle (traditional)",genres:["pop","classical"],beats:4,bars:["1:2 1:2 2:2 3:2","1:2 3:2 2:2 5,:2","1:4 7,:4","4:2 3:2 2:2 1:2","7,:2 5,:2 6,:2 7,:2","1:4 1:4"]},
    {id:"saints",name:"When the Saints Go Marching In (traditional)",genres:["jazz","blues"],beats:4,bars:["r:2 1:2 3:2 4:2","5:8","5:4 3:4","1:4 3:4","2:8","r:2 3:2 3:2 2:2","1:6 r:2"]},
    {id:"minuet",name:"Minuet in G (Petzold, 1725)",genres:["classical"],beats:3,bars:["5:2 1:1 2:1 3:1 4:1","5:2 1:2 1:2","6:2 4:1 5:1 6:1 7:1","8:2 1:2 1:2","4:2 5:1 4:1 3:1 2:1","3:2 4:1 3:1 2:1 1:1","7,:2 1:1 2:1 3:1 1:1","2:6"]},
    {id:"grace",name:"Amazing Grace (traditional, 1829)",genres:["pop","blues","classical"],beats:3,bars:["1:4 3:1 1:1","3:4 2:2","1:4 6,:2","5,:4 5,:2","3:4 2:1 3:1","5:6"]},
    {id:"susanna",name:"Oh! Susanna (Foster, 1848)",genres:["pop"],beats:4,bars:["3:2 5:2 5:3 6:1","5:2 3:2 1:3 2:1","3:2 3:2 2:2 1:2","2:6 1:1 2:1","3:2 3:2 2:2 2:2","1:8"]},
    {id:"jingle",name:"Jingle Bells (Pierpont, 1857)",genres:["pop"],beats:4,bars:["3:2 3:2 3:4","3:2 5:2 1:3 2:1","3:8","4:2 4:2 4:3 4:1","4:2 3:2 3:2 3:1 3:1","3:2 2:2 2:2 3:2","2:4 5:4"]},
    {id:"auld",name:"Auld Lang Syne (traditional)",genres:["pop","classical"],beats:4,bars:["1:3 1:1 1:2 3:2","2:3 1:1 2:2 3:1 2:1","1:3 1:1 3:2 5:2","6:6 r:2"]},
    {id:"blues",name:"Blues figures (common idioms)",genres:["blues","jazz"],beats:4,bars:["1:1 b3:1 3:2 5:2 3:2","5:2 b7:1 5:1 b3:2 1:2","8:1 b7:1 5:2 b3:1 3:1 1:2","1:2 1:1 b3:1 3:1 5:1 6:2","5:3 b3:1 3:2 1:2"]},
    {id:"jazz",name:"Jazz lines (common idioms)",genres:["jazz","bossa"],beats:4,bars:["1:1 2:1 3:1 5:1 6:1 5:1 3:2","8:1 7:1 6:1 5:1 #4:1 5:1 3:2","3:1 4:1 #4:1 5:1 7:2 6:2","5:3 3:1 2:2 1:2","2:1 3:1 5:1 7:1 6:4"]},
    {id:"waltz",name:"Waltz lines (common idioms)",genres:["classical","pop"],beats:3,bars:["3:4 5:2","4:2 3:2 2:2","1:2 3:2 5:2","6:4 5:2","5:1 4:1 3:2 2:2","3:6"]}
  ];
  /* a motif: its notes as positions in the scale (0 = key note, 7 = an octave up), lengths in eighths and bends */
  function parse(bar){return bar.split(" ").map(t=>{const[a,len]=t.split(":");if(a==="r")return{rest:true,len:+len};
    const m=a.match(/^([b#]?)(\d)([',]*)$/),deg=+m[2]-1,oct=(m[3].match(/'/g)||[]).length-(m[3].match(/,/g)||[]).length;
    return{pos:deg+7*oct,alt:m[1]==="b"?-1:m[1]==="#"?1:0,len:+len}})}
  const motifs=TUNES.flatMap(t=>t.bars.map((b,i)=>({id:t.id+":"+(i+1),src:t.name,genres:t.genres,beats:t.beats,notes:parse(b)})));
  /* motifs from scores in the Music library: the top note of the right hand, bar by bar */
  const REL=[[0,0],[1,-1],[1,0],[2,-1],[2,0],[3,0],[3,1],[4,0],[5,-1],[5,0],[6,-1],[6,0]];
  function fromScore(piece){const out=[];let sc;try{sc=parseScore(piece.xml)}catch(e){return out}
    sc.measures.forEach((m,i)=>{if(m.type!==4||(m.beats!==3&&m.beats!==4)||Math.abs(m.length-m.beats)>1e-3)return;
      const tonic=((m.fifths||0)*7%12+12)%12,top={};for(const n of m.notes)if(n.staff===1&&!n.tieStop&&(top[n.at]===undefined||n.midi>top[n.at].midi))top[n.at]=n;
      const at=Object.keys(top).map(Number).sort((a,b)=>a-b);if(at.length<2||at.length>12)return;
      const notes=[];if(at[0]>1e-6)notes.push({rest:true,len:at[0]*2});
      at.forEach((t,k)=>{const n=top[t],next=k+1<at.length?at[k+1]:m.length,rel=n.midi-tonic,[deg,alt]=REL[(rel%12+12)%12];
        notes.push({pos:deg+7*Math.floor(rel/12),alt,len:Math.min(next-t,n.dur)*2});if(next-t-n.dur>.49)notes.push({rest:true,len:(next-t-n.dur)*2})});
      const pos=notes.filter(n=>!n.rest).map(n=>n.pos),base=pos[0];notes.forEach(n=>{if(!n.rest)n.pos-=7*Math.floor(base/7)});
      if(Math.max(...pos)-Math.min(...pos)>9)return;
      out.push({id:"lib:"+piece.id+":"+(i+1),src:piece.name+", bar "+(i+1),genres:null,beats:m.beats,notes})});
    return out}
  let fromLibrary=[];
  return{TUNES,motifs:()=>motifs.concat(fromLibrary),setLibrary(pieces){fromLibrary=pieces.filter(p=>p.id!=="minuet").flatMap(fromScore)}  /* the built-in Minuet is already above, with its genre */,parse};
})();
