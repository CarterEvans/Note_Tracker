/* Pattern library: named note patterns and rhythm patterns that can be crossed (any pattern in any rhythm).
   Each pattern sits in a tree (family › group › …) and its own name is its notation.

   Note code, counted from the root of the chord in force:
     1 root, 2 3 4 5 6 7 scale steps above it, 8 the root an octave up (9 = 2 an octave up, and so on)
     '  raises a note an octave, ,  lowers it      e.g. 3' = the third an octave up, 7, = the seventh below
     [ ] notes played together; spaces separate notes played one after another
     b or # before a number flats or sharps it from the chord root's own major scale, so b7 is always a minor 7th above the root
   Rhythm code, one length per note: w whole, h half, q quarter, e eighth, s sixteenth; a dot after it makes it dotted,
     a 3 after it makes it a triplet (three in the time of two, e.g. "e3 e3 e3" fills one beat);
     r in front makes it a rest, e.g. "q. e rh"
   A rhythm is offered in every time signature whose bar it fits; "sig" limits it to the ones it is written for.
   "level" is its difficulty for quick sight reading: 1 plain beats, 2 dotted and syncopated, 3 sixteenths and triplets. */
const patternLib=(()=>{
  /* "from" names a piece or style where the figure is heard. Songs still under copyright only lend their general
     accompaniment shape, never their melody.
     "id" is what saved statistics are filed under. It is the code the pattern first had and must never change, so a
     pattern's code or place in the tree can be corrected later without losing its history. A new pattern takes its code as id. */
  /* music styles that filter which patterns and rhythms sight reading offers. The ids match the musical styles plan
     (styles.js will read this list). An entry's "genres" lists the styles it belongs to; an entry without one suits every style. */
  const GENRES=[{id:"jazz",name:"Jazz"},{id:"blues",name:"Blues"},{id:"pop",name:"Pop"},{id:"classical",name:"Classical"},{id:"bossa",name:"Bossa nova"}];
  const NOTES=[
    {id:"[1 8] 3' 5' 8'",path:["Arpeggios","From an octave","Up"],code:"[1 8] 3' 5' 8'",hand:"left"},
    {id:"1 3 5 8 10 5 8 10",genres:["classical"],path:["Arpeggios","Classical","Bach prelude figure"],code:"1 3 5 8 10 5 8 10",hand:"right",from:"Bach, Prelude in C (Well-Tempered Clavier I)"},
    {id:"1 5 8",genres:["classical"],path:["Arpeggios","Classical","Für Elise left hand"],code:"1 5 8",hand:"left",from:"Beethoven, Für Elise"},
    {id:"5, 1 3",genres:["classical"],path:["Arpeggios","Classical","Moonlight broken chord"],code:"5, 1 3",hand:"right",from:"Beethoven, Moonlight Sonata, 1st movement"},
    {id:"1 5 10 5",genres:["classical"],path:["Arpeggios","Classical","Romantic wide spread"],code:"1 5 10 5",hand:"left",from:"Chopin nocturnes"},
    {id:"1 5 8 9 10 5",genres:["pop"],path:["Arpeggios","Pop ballad","Rolling 1-5-8-9-10"],code:"1 5 8 9 10 5",hand:"left",from:"pop and worship ballads"},
    {id:"1 5 10 5 8 5",genres:["pop"],path:["Arpeggios","Pop ballad","Open 1-5-10"],code:"1 5 10 5 8 5",hand:"left",from:"film and solo-piano ballads"},
    {id:"8 5 3",genres:["pop"],path:["Arpeggios","Pop","Falling three-note cycle"],code:"8 5 3",hand:"right",from:"pop piano riffs with a falling three-note arpeggio over even eighths"},
    /* Carter's arpeggio set (2026-12-04): numbers in his list are chord-tone positions, 1 3 5 here; 4 is the 7th or the octave */
    {id:"1 3 5",path:["Arpeggios","Triads","Up"],code:"1 3 5",hand:"any"},
    {id:"5 3 1",path:["Arpeggios","Triads","Down"],code:"5 3 1",hand:"any"},
    {id:"1 3 5 3",path:["Arpeggios","Triads","Up/Down (4-beat)"],code:"1 3 5 3",hand:"any"},
    {id:"5 3 1 3",path:["Arpeggios","Triads","Down/Up (4-beat)"],code:"5 3 1 3",hand:"any"},
    {id:"1 5 3",path:["Arpeggios","Triads","Skip Up"],code:"1 5 3",hand:"any"},
    {id:"5 1 3",path:["Arpeggios","Triads","Skip Down"],code:"5 1 3",hand:"any"},
    {id:"3 1 5",path:["Arpeggios","Triads","Center-Out"],code:"3 1 5",hand:"any"},
    {id:"3 5 1",path:["Arpeggios","Triads","Center-In"],code:"3 5 1",hand:"any"},
    {id:"1 1 3 5",path:["Arpeggios","Triads","Double Root Up"],code:"1 1 3 5",hand:"any"},
    {id:"5 5 3 1",path:["Arpeggios","Triads","Double Top Down"],code:"5 5 3 1",hand:"any"},
    {id:"1 3 1 5 1 3",path:["Arpeggios","Triads","Pedal Root (6-beat)"],code:"1 3 1 5 1 3",hand:"any"},
    {id:"5 3 5 1 5 3",path:["Arpeggios","Triads","Pedal Top (6-beat)"],code:"5 3 5 1 5 3",hand:"any"},
    {id:"1 5 3 5",genres:["classical"],path:["Arpeggios","Triads","Alberti Bass (4-beat)"],code:"1 5 3 5",hand:"left",from:"Mozart, Sonata in C K. 545"},
    {id:"5 1 3 1",path:["Arpeggios","Triads","Inverted Alberti (4-beat)"],code:"5 1 3 1",hand:"any"},
    {id:"1 [3 5] [3 5]",genres:["classical","pop"],path:["Arpeggios","Triads","Waltz / Oom-Pah-Pah"],code:"1 [3 5] [3 5]",hand:"left",from:"Strauss, The Blue Danube (accompaniment)"},
    {id:"1 3 5 7",path:["Arpeggios","7th chords","Up"],code:"1 3 5 7",hand:"any"},
    {id:"7 5 3 1",path:["Arpeggios","7th chords","Down"],code:"7 5 3 1",hand:"any"},
    {id:"1 3 5 7 5 3",path:["Arpeggios","7th chords","Up/Down (6-beat)"],code:"1 3 5 7 5 3",hand:"any"},
    {id:"7 5 3 1 3 5",path:["Arpeggios","7th chords","Down/Up (6-beat)"],code:"7 5 3 1 3 5",hand:"any"},
    {id:"1 3 5 7 7 5 3 1",path:["Arpeggios","7th chords","Up/Down with Repeat Top"],code:"1 3 5 7 7 5 3 1",hand:"any"},
    {id:"1 5 3 7",path:["Arpeggios","7th chords","Skip Up (1-3-2-4)"],code:"1 5 3 7",hand:"any"},
    {id:"7 3 5 1",path:["Arpeggios","7th chords","Skip Down (4-2-3-1)"],code:"7 3 5 1",hand:"any"},
    {id:"1 7 3 5",path:["Arpeggios","7th chords","Outside-In"],code:"1 7 3 5",hand:"any"},
    {id:"7 1 5 3",path:["Arpeggios","7th chords","Outside-In Reverse"],code:"7 1 5 3",hand:"any"},
    {id:"3 5 1 7",path:["Arpeggios","7th chords","Inside-Out"],code:"3 5 1 7",hand:"any"},
    {id:"5 3 7 1",path:["Arpeggios","7th chords","Inside-Out Reverse"],code:"5 3 7 1",hand:"any"},
    {id:"1 3 1 5 1 7 1 5",path:["Arpeggios","7th chords","Pedal Root"],code:"1 3 1 5 1 7 1 5",hand:"any"},
    {id:"7 5 7 3 7 1 7 3",path:["Arpeggios","7th chords","Pedal Top"],code:"7 5 7 3 7 1 7 3",hand:"any"},
    {id:"7 5 3 5 3 1",path:["Arpeggios","7th chords","Cascade Down"],code:"7 5 3 5 3 1",hand:"any"},
    {id:"1 3 5 3 5 7",path:["Arpeggios","7th chords","Cascade Up"],code:"1 3 5 3 5 7",hand:"any"},
    {id:"1 5 3 7 5 7",path:["Arpeggios","7th chords","Leapfrog Up"],code:"1 5 3 7 5 7",hand:"any"},
    {id:"7 3 5 1 3 1",path:["Arpeggios","7th chords","Leapfrog Down"],code:"7 3 5 1 3 1",hand:"any"},
    {id:"1 7 5 7 3 7 5 7",path:["Arpeggios","7th chords","Bouncing Bass"],code:"1 7 5 7 3 7 5 7",hand:"any"},
    {id:"1 3 5 8",path:["Arpeggios","Octave triads","Up"],code:"1 3 5 8",hand:"any"},
    {id:"8 5 3 1",path:["Arpeggios","Octave triads","Down"],code:"8 5 3 1",hand:"any"},
    {id:"1 3 5 8 5 3",path:["Arpeggios","Octave triads","Up/Down (6-beat)"],code:"1 3 5 8 5 3",hand:"any"},
    {id:"8 5 3 1 3 5",path:["Arpeggios","Octave triads","Down/Up (6-beat)"],code:"8 5 3 1 3 5",hand:"any"},
    {id:"1 3 5 8 8 5 3 1",path:["Arpeggios","Octave triads","Up/Down with Repeat Top"],code:"1 3 5 8 8 5 3 1",hand:"any"},
    {id:"1 5 3 8",path:["Arpeggios","Octave triads","Skip Up (1-3-2-4)"],code:"1 5 3 8",hand:"any"},
    {id:"8 3 5 1",path:["Arpeggios","Octave triads","Skip Down (4-2-3-1)"],code:"8 3 5 1",hand:"any"},
    {id:"1 8 3 5",path:["Arpeggios","Octave triads","Outside-In"],code:"1 8 3 5",hand:"any"},
    {id:"8 1 5 3",path:["Arpeggios","Octave triads","Outside-In Reverse"],code:"8 1 5 3",hand:"any"},
    {id:"3 5 1 8",path:["Arpeggios","Octave triads","Inside-Out"],code:"3 5 1 8",hand:"any"},
    {id:"5 3 8 1",path:["Arpeggios","Octave triads","Inside-Out Reverse"],code:"5 3 8 1",hand:"any"},
    {id:"1 3 1 5 1 8 1 5",path:["Arpeggios","Octave triads","Pedal Root"],code:"1 3 1 5 1 8 1 5",hand:"any"},
    {id:"8 5 8 3 8 1 8 3",path:["Arpeggios","Octave triads","Pedal Top"],code:"8 5 8 3 8 1 8 3",hand:"any"},
    {id:"8 5 3 5 3 1",path:["Arpeggios","Octave triads","Cascade Down"],code:"8 5 3 5 3 1",hand:"any"},
    {id:"1 3 5 3 5 8",path:["Arpeggios","Octave triads","Cascade Up"],code:"1 3 5 3 5 8",hand:"any"},
    {id:"1 5 3 8 5 8",path:["Arpeggios","Octave triads","Leapfrog Up"],code:"1 5 3 8 5 8",hand:"any"},
    {id:"8 3 5 1 3 1",path:["Arpeggios","Octave triads","Leapfrog Down"],code:"8 3 5 1 3 1",hand:"any"},
    {id:"1 8 5 8 3 8 5 8",path:["Arpeggios","Octave triads","Bouncing Bass"],code:"1 8 5 8 3 8 5 8",hand:"any"},
    {id:"1 5",path:["Bass","Root and fifth"],code:"1 5",hand:"left"},
    {id:"[1 8]",path:["Bass","Octaves"],code:"[1 8]",hand:"left"},
    {id:"1 8 1 8",path:["Octaves","Broken octaves"],code:"1 8 1 8",hand:"any",from:"Romantic and boogie-woogie piano"},
    {id:"[1 8] [3 10] [5 12] [8 15]",path:["Octaves","Octave arpeggio"],code:"[1 8] [3 10] [5 12] [8 15]",hand:"any"},
    {id:"[1 8] [2 9] [3 10] [4 11] [5 12]",path:["Octaves","Octave scale"],code:"[1 8] [2 9] [3 10] [4 11] [5 12]",hand:"any",from:"Liszt and Romantic octave passages"},
    {id:"[3 10] [4 11] [3 10] [2 9]",path:["Octaves","Octave melody"],code:"[3 10] [4 11] [3 10] [2 9]",hand:"right",genres:["classical","pop"]},
    {id:"[5 12] [5 12] [3 10] [1 8]",path:["Octaves","Repeated octave"],code:"[5 12] [5 12] [3 10] [1 8]",hand:"any",genres:["pop","blues","classical"],from:"gospel and pop ballad endings"},
    {id:"1 5,",genres:["bossa"],path:["Bass","Bossa nova","Root and low fifth"],code:"1 5,",hand:"left",from:"bossa nova"},
    {id:"1 2 3 5",genres:["jazz"],path:["Bass","Jazz walking","Scale up"],code:"1 2 3 5",hand:"left",from:"jazz walking bass"},
    {id:"1 3 5 6",genres:["jazz"],path:["Bass","Jazz walking","Chord tones up"],code:"1 3 5 6",hand:"left",from:"jazz walking bass"},
    {id:"8 7 6 5",genres:["jazz"],path:["Bass","Jazz walking","Down from the octave"],code:"8 7 6 5",hand:"left",from:"jazz walking bass"},
    {id:"1 3 5 #5",genres:["jazz"],path:["Bass","Jazz walking","Chromatic approach"],code:"1 3 5 #5",hand:"left",from:"jazz walking bass"},
    {id:"1 3 5 6 b7 6 5 3",genres:["blues","pop"],path:["Bass","Boogie-woogie","Walking up and down"],code:"1 3 5 6 b7 6 5 3",hand:"left",from:"boogie-woogie and early rock and roll"},
    {id:"[1 5] [1 6]",genres:["blues","pop"],path:["Bass","Boogie-woogie","Shuffle fifth-sixth"],code:"[1 5] [1 6]",hand:"left",from:"rock and roll piano and guitar shuffle"},
    {id:"1 8 5 b7",genres:["blues"],path:["Bass","Blues","Octave with fifth"],code:"1 8 5 b7",hand:"left",from:"blues piano"},
    {id:"[1 3 5]",path:["Block chords","Root position"],code:"[1 3 5]",hand:"any"},
    {id:"[3 5 8]",path:["Block chords","First inversion"],code:"[3 5 8]",hand:"any"},
    {id:"[5 8 10]",path:["Block chords","Second inversion"],code:"[5 8 10]",hand:"any"},
    {id:"[1 b7]",genres:["jazz","bossa"],path:["Block chords","Jazz shell","Root and 7th"],code:"[1 b7]",hand:"left",from:"jazz comping (shell voicing)"},
    {id:"[1 3]",genres:["jazz","bossa"],path:["Block chords","Jazz shell","Root and 3rd"],code:"[1 3]",hand:"left",from:"jazz comping (shell voicing)"},
    {id:"[3 5 7 9]",genres:["jazz","bossa"],path:["Block chords","Jazz rootless","3-5-7-9"],code:"[3 5 7 9]",hand:"left",from:"jazz comping (rootless voicing)"},
    {id:"1, [1 3 5]",genres:["jazz"],path:["Stride"],code:"1, [1 3 5]",hand:"left"},
    {id:"1, [3 5 8] 5, [3 5 8]",genres:["jazz"],path:["Stride","Ragtime oom-pah"],code:"1, [3 5 8] 5, [3 5 8]",hand:"left",from:"Joplin, The Entertainer and Maple Leaf Rag"},
    {id:"1 [5 8 10] [5 8 10]",genres:["classical"],path:["Waltz","Wide oom-pah-pah"],code:"1 [5 8 10] [5 8 10]",hand:"left",from:"Chopin waltzes"},
    {id:"1 5 8 5 3' 5",genres:["classical","pop"],path:["Waltz","Rolling bass"],code:"1 5 8 5 3' 5",hand:"left",from:"Romantic waltzes and ballads in 3/4"},
    {id:"1 2 3 4 5",path:["Scale runs","Up"],code:"1 2 3 4 5",hand:"any"},
    {id:"5 4 3 2 1",path:["Scale runs","Down"],code:"5 4 3 2 1",hand:"any"},
    {id:"1 2 3 5 6 8",genres:["pop","blues"],path:["Scale runs","Pentatonic up"],code:"1 2 3 5 6 8",hand:"right",from:"pop, rock and gospel riffs"},
    {id:"3 4 3",path:["Neighbour notes","Upper"],code:"3 4 3",hand:"right"},
    {id:"1 7, 1",path:["Neighbour notes","Lower"],code:"1 7, 1",hand:"right"},
    {id:"5 #4 5 #4 5",genres:["classical"],path:["Neighbour notes","Chromatic lower"],code:"5 #4 5 #4 5",hand:"right",from:"Beethoven, Für Elise opening"},
    {id:"5 1 2 3 4 5 1 1",genres:["classical"],path:["Melody","Classical","Minuet climb"],code:"5 1 2 3 4 5 1 1",hand:"right",from:"Minuet in G (Petzold)"},
    {id:"3 3 4 5 5 4 3 2",genres:["classical"],path:["Melody","Classical","Stepwise phrase"],code:"3 3 4 5 5 4 3 2",hand:"right",from:"Beethoven, Ode to Joy"},
    {id:"1 1 5 5 6 6 5",genres:["classical","pop"],path:["Melody","Folk","Leap and step down"],code:"1 1 5 5 6 6 5",hand:"right",from:"Twinkle, Twinkle, Little Star"},
    {id:"b3 3 5 3 1",genres:["blues","jazz"],path:["Melody","Blues","Blue-note slide"],code:"b3 3 5 3 1",hand:"right",from:"blues and boogie-woogie licks"},
    {id:"6 5 3 1",genres:["pop","blues"],path:["Melody","Gospel","Six-five-three"],code:"6 5 3 1",hand:"right",from:"gospel and soul piano"},
    {id:"8 7 b7 6 5",genres:["jazz"],path:["Melody","Jazz","Bebop scale down"],code:"8 7 b7 6 5",hand:"right",from:"bebop lines (Charlie Parker)"},
    {id:"2 7, 1",genres:["jazz"],path:["Melody","Jazz","Enclosure"],code:"2 7, 1",hand:"right",from:"bebop lines: the target note approached from above and below"},
    {id:"1 1 1 1",path:["Repeated notes","On the root"],code:"1 1 1 1",hand:"right"},
    {id:"3 3 3",path:["Repeated notes","On the third"],code:"3 3 3",hand:"right"},
    {id:"b7 b7 b7 5",genres:["jazz","blues"],path:["Repeated notes","Blues seventh"],code:"b7 b7 b7 5",hand:"right",from:"blues riffs"},
    {id:"5 5 5",path:["Repeated notes"],code:"5 5 5",hand:"right"}
  ];
  /* ---- Chord progressions (Carter, 2026-12-05): common progressions worked out from theory, right hand only ----
     Each progression is written in triads and in 7th chords, starting from every right-hand inversion of its first
     chord, two ways: moving to the nearest inversion of each next chord (smooth), and keeping the same inversion
     throughout (staying near where it started). Each also comes with the right hand's lowest note doubled an octave up on top, where that still fits
     in one hand (an octave, five keys at most).
     Named the way the Carter created patterns page names a recorded progression: the group is the progression
     ("triad ii V I"), the name is each chord's type and inversion ("minor triad 2nd, major triad 1st, major triad Root").
     Codes are "exact": every number counts from the first chord's root along that root's own major scale, so the
     chords keep the same types and inversions wherever the figure is placed. Ids are the codes, so never change them. */
  const PROG_FAM="Chord progressions";
  (()=>{
    const PROGS=[["I IV V I",[0,3,4,0]],["ii V I",[1,4,0]],["I ii V I",[0,1,4,0]],["I V vi IV",[0,4,5,3]],["I vi IV V",[0,5,3,4]],
      ["I vi ii V",[0,5,1,4]],["iii vi ii V",[2,5,1,4]],["vi IV I V",[5,3,0,4]],["I IV I V",[0,3,0,4]]];
    const SC=[0,2,4,5,7,9,11],LET="CDEFGAB",pitch=d=>SC[((d%7)+7)%7]+12*Math.floor(d/7);
    const KINDS={"4,7":"major triad","3,7":"minor triad","3,6":"diminished triad","4,7,11":"major 7th","4,7,10":"dom 7th","3,7,10":"minor 7th","3,6,10":"half-dim 7th"};
    const INV=["Root","1st","2nd","3rd"],INVW=["root position","1st inversion","2nd inversion","3rd inversion"];
    /* a chord on scale degree r (0 = I): its tones as scale indices (r, r+2, r+4, r+6), its type and Roman numeral */
    const chord=(r,size)=>{const t=[0,2,4,6].slice(0,size).map(i=>r+i),iv=t.slice(1).map(d=>pitch(d)-pitch(r)).join(","),kind=KINDS[iv];
      const n=["I","II","III","IV","V","VI","VII"][r];return{r,t,kind,num:/^(minor|diminished|half-dim)/.test(kind)?n.toLowerCase():n}};
    /* a close-position voicing: inversion k with its lowest tone on or above scale index lo */
    const voice=(c,k,lo)=>{let b=c.t[k];while(b<lo)b+=7;while(b-7>=lo)b-=7;const v=[b];for(let i=1;i<c.t.length;i++){let d=c.t[(k+i)%c.t.length];while(d<=v[i-1])d+=7;while(d-7>v[i-1])d-=7;v.push(d)}return{k,v}};
    /* the voicing of chord c nearest the previous one (least total movement, then the lowest note moving least) */
    const nearest=(c,prev)=>{let best=null,bc=Infinity;
      for(let k=0;k<c.t.length;k++)for(const lo of[prev.v[0]-7,prev.v[0]-3,prev.v[0]]){const x=voice(c,k,lo),
        cost=x.v.reduce((s,d,i)=>s+Math.abs(pitch(d)-pitch(prev.v[i])),0)*10+Math.abs(pitch(x.v[0])-pitch(prev.v[0]));if(cost<bc){bc=cost;best=x}}
      return best};
    /* a note as a code number counted from the first root's own major scale, spelled by its letter: e.g. from D, C is b7 */
    const tok=(d,d0)=>{const s=d-d0,o=Math.floor(s/7),k=s-7*o,alt=pitch(d)-pitch(d0)-(SC[k]+12*o);
      return(alt<0?"b".repeat(-alt):"#".repeat(alt))+(o<0?(k+1)+",".repeat(-o):String(s+1))};
    const seen=new Set();
    for(const[nm,degs]of PROGS)for(const size of[3,4]){const cs=degs.map(r=>chord(r,size)),d0=cs[0].r,sz=size===3?"triad":"7th";
      const group=sz+" "+cs.map(c=>c.num).join(" ");
      for(const way of["nearest","same"])for(let k=0;k<size;k++){
        /* the same inversion stays within a few keys of where the first chord's lowest note was, so it doesn't climb away */
        let v=voice(cs[0],k,d0);const vs=[v],b0=v.v[0];for(const c of cs.slice(1)){v=way==="nearest"?nearest(c,v):voice(c,k,b0-3);vs.push(v)}
        for(const oct of[false,true]){
          const notes=vs.map(x=>oct?[...x.v,x.v[0]+7]:x.v);
          if(oct&&notes.some(n=>n.length>5||pitch(n[n.length-1])-pitch(n[0])>12))continue;
          const code=notes.map(n=>"["+n.map(d=>tok(d,d0)).join(" ")+"]").join(" ");if(seen.has(code))continue;seen.add(code);
          const name=cs.map((c,i)=>c.kind+" "+INV[vs[i].k]).join(", ")+(oct?" (octave on top)":"");
          const desc="Chords: "+cs.map((c,i)=>LET[c.r]+" "+c.kind+", "+INVW[vs[i].k]).join("; ")+(oct?"; the lowest note doubled an octave up on top":"")+
            " (shown in C major; "+(way==="nearest"?"each chord moves to its nearest inversion":"the same inversion throughout")+")";
          /* root: the first chord's root as a pitch class in C major (2 = D for ii V I), so a page can show it in C */
          NOTES.push({id:code,path:[PROG_FAM,group,name],code,hand:"right",exact:true,desc,root:pitch(d0)})}}}
  })();
  const RHYTHMS=[
    {id:"q",level:1,path:["Even","Quarters"],code:"q"},
    {id:"e e",level:1,path:["Even","Eighths"],code:"e e"},
    {id:"h",level:1,path:["Even","Halves"],code:"h"},
    {id:"q e e",level:1,path:["Long–short","Quarter and two eighths"],code:"q e e"},
    {id:"e e q",level:1,path:["Long–short","Two eighths and quarter"],code:"e e q"},
    {id:"h q q",level:1,path:["Long–short","Half and two quarters"],code:"h q q"},
    {id:"q. e",level:2,path:["Dotted","Dotted quarter and eighth"],code:"q. e"},
    {id:"q. e q. e",level:2,genres:["bossa"],path:["Dotted","Bossa nova bass"],code:"q. e q. e",from:"bossa nova"},
    {id:"e q e",level:2,genres:["jazz","pop","bossa","blues"],path:["Syncopation","Eighth, quarter, eighth"],code:"e q e"},
    {id:"q. e rh",level:2,genres:["jazz"],path:["Syncopation","Charleston"],code:"q. e rh",from:"1920s dance bands"},
    {id:"q. q. q",level:2,genres:["pop","bossa"],path:["Syncopation","3+3+2"],code:"q. q. q",from:"tresillo, heard across Latin, pop and rock"},
    {id:"q. e q q",level:2,genres:["classical","bossa"],path:["Syncopation","Habanera"],code:"q. e q q",from:"Bizet, Carmen (Habanera)"},
    {id:"e q q q e",level:2,genres:["pop"],path:["Syncopation","Pop push"],code:"e q q q e",from:"pop piano comping"},
    {id:"q q q. e",level:2,genres:["pop","blues"],path:["Syncopation","Anticipation"],code:"q q q. e",from:"pop and rock, the last eighth pushes into the next bar"},
    {id:"s s s s",level:3,path:["Sixteenths","Four sixteenths"],code:"s s s s"},
    {id:"e s s",level:3,path:["Sixteenths","Gallop"],code:"e s s",from:"Rossini, William Tell Overture"},
    {id:"s s e",level:3,path:["Sixteenths","Reverse gallop"],code:"s s e"},
    {id:"e. s",level:3,genres:["blues","pop","classical"],path:["Sixteenths","Dotted eighth and sixteenth"],code:"e. s",from:"marches and rock and roll shuffles"},
    {id:"s e s",level:3,genres:["pop","bossa"],path:["Sixteenths","Syncopated"],code:"s e s",from:"funk, pop and samba"},
    {id:"e3 e3 e3",level:3,path:["Triplets","Eighth-note triplets"],code:"e3 e3 e3",from:"Beethoven, Moonlight Sonata, 1st movement"},
    {id:"q3 e3",level:3,genres:["jazz","blues"],path:["Triplets","Swing / shuffle"],code:"q3 e3",from:"swing and blues shuffles"},
    {id:"q3 q3 q3",level:3,genres:["jazz","pop","classical"],path:["Triplets","Quarter-note triplets"],code:"q3 q3 q3"},
    {id:"h q",level:1,genres:["classical","pop"],path:["Three-four","Waltz long–short"],code:"h q",sig:[3],from:"waltz melodies"},
    {id:"q h",level:1,genres:["classical"],path:["Three-four","Short–long"],code:"q h",sig:[3],from:"Baroque sarabandes"},
    {id:"h.",level:1,path:["Three-four","Whole bar"],code:"h.",sig:[3]},
    {id:"q. e q",level:2,genres:["classical"],path:["Three-four","Dotted waltz"],code:"q. e q",sig:[3],from:"Viennese waltzes"},
    {id:"q e e e e",level:2,genres:["classical"],path:["Three-four","Minuet"],code:"q e e e e",sig:[3],from:"Minuet in G (Petzold)"}
  ];
  const BASE={w:8,h:4,q:2,e:1,s:0.5};
  /* ---- Carter created patterns: figures recorded from the piano (mypatterns.js) and named by hand ----
     Kept in this browser under localStorage "myPatterns" as {notes:[...],rhythms:[...]}, each entry shaped like the ones
     above plus mine:true and a "made" date. Their ids start "mine:" and never change, like the library's. */
  /* renamed "Known figures" / "Known rhythms" (Carter, 2026-12-08). Saved entries and synced copies may still carry the
     old family names: they are read under the new names (mineStore), and written with them on their next save, so
     nothing saved is lost and ids (and statistics) never change */
  const MINE_KEY="myPatterns",MINE_FAM="Known figures",MINE_RFAM="Known rhythms",OLD_FAM={"Carter created patterns":MINE_FAM,"Carter created rhythms":MINE_RFAM};
  const newFam=e=>e&&Array.isArray(e.path)&&OLD_FAM[e.path[0]]?{...e,path:[OLD_FAM[e.path[0]],...e.path.slice(1)]}:e;
  /* "edited" stamps each change and "deleted" remembers removed ids with when, so two browsers' copies can be merged
     (pattern-sync.js) */
  const mineStore=()=>{try{const m=JSON.parse(localStorage.getItem(MINE_KEY));return{notes:Array.isArray(m&&m.notes)?m.notes.map(newFam):[],rhythms:Array.isArray(m&&m.rhythms)?m.rhythms.map(newFam):[],deleted:m&&m.deleted&&typeof m.deleted==="object"?m.deleted:{}}}catch(e){return{notes:[],rhythms:[],deleted:{}}}};
  function loadMine(){
    for(const L of[NOTES,RHYTHMS])for(let i=L.length-1;i>=0;i--)if(L[i].mine)L.splice(i,1);
    const m=mineStore();
    for(const p of m.notes)try{parseNotes(p.code);NOTES.push({...p,mine:true})}catch(e){}
    for(const r of m.rhythms)try{parseRhythm(r.code);RHYTHMS.push({...r,mine:true})}catch(e){}
    compiled=null;
  }
  function saveMine(m,from){
    try{localStorage.setItem(MINE_KEY,JSON.stringify(m))}catch(e){return false}
    loadMine();try{dispatchEvent(new CustomEvent("patternlib-change",{detail:{from:from||"here"}}))}catch(e){}return true;
  }
  const newId=()=>"mine:"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const mine={
    FAMILY:MINE_FAM,RFAMILY:MINE_RFAM,list:mineStore,
    /* adds a note pattern: {name, group?, code, hand, rhythm?} — returns the saved entry */
    /* needs: marked "needs practice" (a problem measure from Learn mode); src: where it came from {piece, name, m} */
    add({name,group,code,desc,hand="any",rhythm,rhythmId,bpm,genres,exact,played,pair,needs,src}){
      parseNotes(code);const m=mineStore(),p={id:newId(),path:[MINE_FAM,...(group?[group]:[]),name],code,hand,made:Date.now(),edited:Date.now()};
      if(exact)p.exact=true;if(desc)p.desc=desc;if(played&&played.length)p.played=played;if(pair)p.pair=pair;if(rhythmId)p.rhythmId=rhythmId;if(bpm)p.bpm=bpm;if(rhythm)p.rhythm=rhythm;if(genres&&genres.length)p.genres=genres;if(needs)p.needs=true;if(src)p.src=src;m.notes.push(p);return saveMine(m)?p:null},
    addRhythm({name,code,level=2}){
      parseRhythm(code);const m=mineStore(),r={id:newId(),path:[MINE_RFAM,name],code,level,made:Date.now(),edited:Date.now()};m.rhythms.push(r);return saveMine(m)?r:null},
    /* changes the name, group, code or hand of one of them; its id (and so its statistics) stays */
    edit(id,{name,group,code,hand,desc,rhythm,rhythmId,needs}){
      const m=mineStore(),p=m.notes.find(x=>x.id===id)||m.rhythms.find(x=>x.id===id);if(!p)return false;
      const isR=m.rhythms.includes(p);if(code!==undefined){(isR?parseRhythm:parseNotes)(code);p.code=code}
      if(name!==undefined||group!==undefined){const old=p.path.slice(1),nm=name??old[old.length-1],gr=group!==undefined?group:(old.length>1?old[0]:"");p.path=[isR?MINE_RFAM:MINE_FAM,...(gr&&!isR?[gr]:[]),nm]}
      if(hand&&!isR)p.hand=hand;if(needs!==undefined){if(needs)p.needs=true;else delete p.needs}if(desc!==undefined){if(desc)p.desc=desc;else delete p.desc}
      /* a note pattern's rhythm (and the rhythm entry it links to); a rhythm entry's new code is copied to the patterns linked to it */
      if(!isR&&rhythm!==undefined){if(rhythm){parseRhythm(rhythm);p.rhythm=rhythm;if(rhythmId)p.rhythmId=rhythmId;else delete p.rhythmId}else{delete p.rhythm;delete p.rhythmId}}
      if(isR&&code!==undefined)for(const q of m.notes)if(q.rhythmId===id){q.rhythm=code;q.edited=Date.now()}
      p.edited=Date.now();return saveMine(m)},
    remove(id){const m=mineStore();m.notes=m.notes.filter(x=>x.id!==id);m.rhythms=m.rhythms.filter(x=>x.id!==id);m.deleted[id]=Date.now();return saveMine(m)},
    /* the whole store at once, from a sync (from: "sync", so the sync doesn't answer its own change) */
    replace(m,from){return saveMine({notes:(m.notes||[]).map(newFam),rhythms:(m.rhythms||[]).map(newFam),deleted:m.deleted||{}},from)},
    OLD_FAM,
    reload:loadMine
  };
   /* lengths in eighths */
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
    return code.trim().split(/\s+/).map(t=>{const x=t.match(/^(r?)([whqes])(\.?)(3?)$/);if(!x)throw Error("Can't read rhythm "+t+" in "+code);
      return{len:BASE[x[2]]*(x[3]?1.5:1)*(x[4]?2/3:1),rest:!!x[1]}});
  }
  const name=p=>[...p.path,p.code].join(" › ");
  /* a pattern's parsed steps. An "exact" pattern (recorded ones by default) keeps the very intervals it was played with
     in every key and on every chord: each plain number counts from the chord root's own major scale, as b and # do */
  const stepsOf=p=>{const st=parseNotes(p.code);if(p.exact)st.forEach(g=>g.forEach(t=>t.fixed=true));return st};
  /* whether a rhythm belongs in a bar of this many quarter beats */
  const fitsTime=(r,beats)=>(!r.sig||r.sig.includes(beats))&&Math.round(6*parseRhythm(r.code).reduce((t,x)=>t+x.len,0))<=beats*12;
  /* finds a pattern by its id, or by its current code for anything saved before ids existed */
  const byCode=(list,k)=>list.find(p=>p.id===k)||list.find(p=>p.code===k);
  /* the lowest and highest step a pattern reaches above its root */
  const reach=steps=>{const all=steps.flat().map(n=>n.step);return[Math.min(...all),Math.max(...all)]};
  /* ---- recognition: finds library patterns and rhythms in any notes, written or played ---- */
  const MAJ=[0,2,4,5,7,9,11],ON0=100;
  const fifthsOf=pc=>{const f=(pc*7)%12;return f>6?f-12:f};
  /* the key's scale as rising semitones from its tonic, e.g. G: 7 9 11 12 14 16 18 */
  const scaleOf=fifths=>{const t=((fifths*7)%12+12)%12;return MAJ.map(x=>t+x)};
  /* semitones from root R up to a pattern note: plain numbers follow the key; b and # follow the root's own major scale */
  function semis(R,t,scale){
    const k=((t.step%7)+7)%7,o=Math.floor(t.step/7),i=scale.findIndex(x=>x%12===R%12);
    if(i<0||t.alter||t.fixed)return MAJ[k]+12*o+t.alter;
    const j=i+t.step,jj=((j%7)+7)%7;return scale[jj]+12*Math.floor(j/7)-scale[i];
  }
  let compiled=null;
  const lib=()=>compiled||(compiled=NOTES.map(p=>{const steps=stepsOf(p).map(g=>[...g].sort((a,b)=>a.step-b.step));return{code:p.id,steps,size:steps.reduce((t,g)=>t+g.length,0)}}).sort((a,b)=>b.size-a.size||b.steps.length-a.steps.length));
  /* does pattern pat start at groups[i]? Each group is a sorted list of MIDI notes struck together. tol = wrong steps allowed */
  function matchAt(groups,i,pat,scale,tol){
    const L=pat.steps.length;if(i+L>groups.length)return null;
    const g0=groups[i].midis,first=pat.steps[0][0];
    for(let R=g0[0]-40;R<=g0[0]+40;R++){if(R+semis(R,first,scale)!==g0[0])continue;
      const hits=pat.steps.map((st,j)=>{const want=st.map(t=>R+semis(R,t,scale)).sort((a,b)=>a-b),got=groups[i+j].midis;return want.length===got.length&&want.every((x,k)=>x===got[k])});
      const miss=hits.filter(h=>!h).length;
      if(miss<=tol&&hits[0]&&(L<2||hits[1]))return{R,hits};
    }
    return null;
  }
  /* greedy, longest patterns first; a figure of one or two steps only counts when it comes twice in a row */
  function recognize(groups,scale,tol=0){
    const out=[];let i=0;
    while(i<groups.length){let found=null;
      /* exact matches win over near misses, so a slip never turns one pattern into another */
      for(const t0 of tol?[0,tol]:[0]){for(const pat of lib()){const L=pat.steps.length,t=L>=4?t0:0,m=matchAt(groups,i,pat,scale,t);if(!m||(t0&&!t))continue;
        if(L<=2||pat.size<3){const again=matchAt(groups,i+L,pat,scale,0);if(!again)continue;found=[{i,L,p:pat.code,...m},{i:i+L,L,p:pat.code,...again}];break}
        found=[{i,L,p:pat.code,...m}];break}if(found)break}
      if(found){out.push(...found);i=found[found.length-1].i+found[found.length-1].L}else i++}
    return out;
  }
  const TOK=[[8,"w"],[6,"h."],[4,"h"],[3,"q."],[2,"q"],[1.5,"e."],[4/3,"q3"],[1,"e"],[2/3,"e3"],[0.5,"s"]];
  /* lengths in eighths to a rhythm code, named after a library rhythm when it repeats one */
  function rhythmOf(lens){
    /* the nearest written length, when it is close enough to the played one */
    const toks=lens.map(l=>{const[v,t]=TOK.reduce((a,b)=>Math.abs(b[0]-l)<Math.abs(a[0]-l)?b:a);return Math.abs(v-l)<=Math.max(.12,v*.12)?t:"~"});
    for(const r of[...RHYTHMS].filter(r=>!/r/.test(r.code)).sort((a,b)=>b.code.length-a.code.length)){const T=r.code.split(" ");if(toks.length>=T.length&&toks.every((t,k)=>t===T[k%T.length]))return r.id}
    return toks.slice(0,8).join(" ");
  }
  /* a written score: tags every note that belongs to a pattern, keyed like the saved note rows */
  const scoreCache=new Map();
  function tagScore(score,cacheKey){
    if(cacheKey&&scoreCache.has(cacheKey))return scoreCache.get(cacheKey);
    const tags={},found=[],scale=scaleOf((score.measures[0]||{}).fifths||0);let start=0;const begin=score.measures.map(m=>{const s=start;start+=m.length;return s});
    for(const left of[0,1]){const g=new Map();
      score.measures.forEach((m,mi)=>{for(const n of m.notes){if(n.tieStop||((n.staff>1?1:0)!==left))continue;const rel=Math.round(n.at*100)/100,k=mi+"|"+rel;if(!g.has(k))g.set(k,{m:mi,rel,beat:begin[mi]+n.at,dur:n.dur,midis:[]});g.get(k).midis.push(n.midi)}});
      const groups=[...g.values()].sort((a,b)=>a.beat-b.beat);groups.forEach(x=>x.midis.sort((a,b)=>a-b));
      recognize(groups,scale,0).forEach((x,ii)=>{const seq=groups.slice(x.i,x.i+x.L),next=groups[x.i+x.L];
        const lens=seq.map((q,k)=>2*((k+1<seq.length?seq[k+1].beat:next&&next.beat-q.beat<=4?next.beat:q.beat+q.dur)-q.beat)),r=rhythmOf(lens);
        found.push({p:x.p,r,hand:left?"left":"right",m:seq[0].m});
        seq.forEach(q=>q.midis.forEach(mi=>tags[q.m+"|"+q.rel+"|"+mi+"|"+left]=[x.p,r,ii,""]))})}
    const res={tags,found};if(cacheKey)scoreCache.set(cacheKey,res);return res;
  }
  /* ---- which hand played each key (Carter, 2026-12-04; chords only for now) ----
     groups: the keys struck together, in time order, each a list of MIDI numbers. Returns, for each group, "l" or "r"
     for each of its keys. A chord wider than one hand can reach (reach, in semitones; an octave by default) splits at
     its widest gap where both halves fit in a hand (the widest gap overall if none does). A chord that fits in one hand
     goes to the hand that last played nearest it, or by middle C before either hand has played. Once both hands have
     played, every key (single notes too) goes to the hand that last played nearest it. */
  function hands(groups,reach=12){
    let lastL=null,lastR=null;const mean=a=>a.reduce((t,x)=>t+x,0)/a.length;
    return groups.map(g=>{const ms=[...g].sort((a,b)=>a-b),lo=ms[0],hi=ms[ms.length-1];
      if(hi-lo>reach){let best=-1,bg=-1,any=1,ag=-1;
        for(let i=1;i<ms.length;i++){const d=ms[i]-ms[i-1];if(d>ag){ag=d;any=i}if(ms[i-1]-lo<=reach&&hi-ms[i]<=reach&&d>bg){bg=d;best=i}}
        const cut=best>0?best:any;lastL=mean(ms.slice(0,cut));lastR=mean(ms.slice(cut));return g.map(m=>m<ms[cut]?"l":"r")}
      /* once both hands have played, the keys go to the hands that last played nearest them (the right hand's keys never
         below the left hand's), so two hands playing single notes or close chords at the same moment are told apart */
      /* (splitting a chord that one hand could reach costs a little, so a close chord stays in one hand) */
      if(lastL!==null&&lastR!==null){let cut=ms.length,bc=Infinity;
        for(let c=0;c<=ms.length;c++){const L=ms.slice(0,c),R=ms.slice(c);if(L.length&&L[L.length-1]-L[0]>reach||R.length&&R[R.length-1]-R[0]>reach)continue;
          const cost=L.reduce((t,m)=>t+Math.abs(m-lastL),0)+R.reduce((t,m)=>t+Math.abs(m-lastR),0)+(L.length&&R.length?6:0);if(cost<bc){bc=cost;cut=c}}
        const L=ms.slice(0,cut),R=ms.slice(cut);if(L.length)lastL=mean(L);if(R.length)lastR=mean(R);return g.map(m=>ms.indexOf(m)<cut?"l":"r")}
      if(ms.length<2){const h=lastL!==null?(Math.abs(lo-lastL)<=reach?"l":"r"):lastR!==null?(Math.abs(lo-lastR)<=reach?"r":"l"):lo>=60?"r":"l";if(h==="l")lastL=lo;else lastR=lo;return[h]}
      const mid=(lo+hi)/2,h=lastL!==null?(Math.abs(mid-lastL)<=reach?"l":"r"):lastR!==null?(Math.abs(mid-lastR)<=reach?"r":"l"):mid>=60?"r":"l";
      if(h==="l")lastL=mid;else lastR=mid;return g.map(()=>h)});
  }
  /* live playing in Free play and Jazz improv: notes are grouped, split into hands (hands() above), and checked after a pause */
  const live={notes:[],timer:null,ctx:null,ped:false};
  /* the piano's own MIDI timestamp for the key being handled (noteTime in note-tracker.html), or the clock now when there is none */
  const stamp=()=>typeof noteTime==="function"?noteTime():performance.now();
  function hear(midi,src,ctx,vel){
    const t=stamp();live.ctx={src,...ctx};live.notes.push({t,midi,v:vel||null,ped:live.ped,dur:null});clearTimeout(live.timer);
    live.timer=setTimeout(()=>flush(true),1500);if(live.notes.length>60)flush(false);
  }
  /* key releases and the sustain pedal, for how long each note was held (articulation in the pattern matrix) */
  function release(midi){const t=stamp();if(window.matrixTag&&matrixTag.release)matrixTag.release(midi,t);for(let i=live.notes.length-1;i>=0;i--){const n=live.notes[i];if(n.midi===midi){if(n.dur===null)n.dur=t-n.t;return}}}
  function pedal(v){live.ped=!!v;if(window.matrixTag&&matrixTag.pedal)matrixTag.pedal(!!v,stamp())}
  /* key names for statistics split by key */
  const PCN=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"],keyName=f=>["Gb","Db","Ab","Eb","Bb","F","C","G","D","A","E","B","F#"][Math.max(-6,Math.min(6,f))+6]+" major";
  /* the major key the notes fit best; among keys that fit equally, the one whose tonic is the lowest or first note
     (so D F# A, which fits G and D, reads as D major), then the one with fewer sharps or flats */
  function guessKey(notes){if(!notes.length)return 0;const lo=Math.min(...notes.map(n=>n.midi))%12,first=notes[0].midi%12;let best=0,bs=-Infinity;
    for(let f=-6;f<=6;f++){const sc=scaleOf(f).map(x=>x%12),t=sc[0]%12,s=notes.filter(n=>sc.includes(n.midi%12)).length*10+(t===lo?3:0)+(t===first?2:0)-Math.abs(f)*.1;if(s>bs){bs=s;best=f}}return best}
  function flush(final){
    const ctx=live.ctx;if(!ctx||!live.notes.length)return;
    const keep=final?0:16,use=live.notes.slice(0,live.notes.length-keep);live.notes=live.notes.slice(live.notes.length-keep);
    /* the tempo: found from your playing (matrix-tag.js) unless that's switched off, else the BPM box */
    const heard=window.matrixTag?matrixTag.tempo(use.map(n=>n.t)):null,bpm=heard||ctx.bpm||80;
    const fifths=ctx.fifths??guessKey(use),unit=30000/Math.min(240,Math.max(30,bpm)),scale=scaleOf(fifths),plays=[];
    /* keys within 60 ms are one chord; each chord's keys are given to a hand */
    {const all=[];for(const n of use){const g=all[all.length-1];if(g&&n.t-g.last<60&&n.t-g.t<150){g.ns.push(n);g.last=n.t}else all.push({t:n.t,last:n.t,ns:[n]})}
      const H=hands(all.map(g=>g.ns.map(n=>n.midi)));all.forEach((g,i)=>g.ns.forEach((n,k)=>n.left=H[i][k]==="l"?1:0))}
    for(const left of[0,1]){const groups=[];
      for(const n of use.filter(n=>n.left===left)){const g=groups[groups.length-1];if(g&&n.t-g.last<60&&n.t-g.t<150){g.last=n.t;if(!g.midis.includes(n.midi))g.midis.push(n.midi)}else groups.push({t:n.t,last:n.t,midis:[n.midi]})}
      groups.forEach(g=>g.midis.sort((a,b)=>a-b));
      for(const x of recognize(groups,scale,1)){const seq=groups.slice(x.i,x.i+x.L),next=groups[x.i+x.L];
                /* the last note's length is unknown when nothing follows soon, so it takes the length of the one before */
        const lens=seq.map((q,k)=>((k+1<seq.length?seq[k+1].t:next&&next.t-q.t<unit*8?next.t:q.t+(k?q.t-seq[k-1].t:2*unit))-q.t)/unit),r=rhythmOf(lens);
        /* on time: how close each note falls to the eighth-note grid that starts on the pattern's first note */
        const on=seq.filter(q=>{const e=(q.t-seq[0].t)/unit,err=Math.abs(e-Math.round(e*2)/2)*unit;return err<=(typeof ONTIME!=="undefined"?ONTIME:ON0)}).length;
        /* the key it was played in (the one given, or the one the notes around it fit best) and the chord root it was played on */
        plays.push({date:Date.now(),src:ctx.src,p:x.p,r,hand:left?"left":"right",n:x.L,hit:x.hits.filter(Boolean).length,on,key:keyName(fifths),root:PCN[((x.R%12)+12)%12]})}}
    /* counted only once the piece is over and analysed (matrix-tag.js end(); Carter, 2026-12-05) */
    if(plays.length){if(window.matrixTag&&matrixTag.holdPlays)matrixTag.holdPlays(plays);else if(window.stats&&stats.addPlays)stats.addPlays(plays)}
    /* and the pattern matrix's reading: chords, links and melody lines */
    if(window.matrixTag)matrixTag.hear(use.map(n=>({t:n.t,midi:n.midi,left:n.left,dur:n.dur,v:n.v,ped:n.ped})),{src:ctx.src,bpm:ctx.metro?ctx.bpm:bpm,auto:!ctx.metro&&!!heard,fifths:ctx.fifths,beats:ctx.beats,metro:!!ctx.metro,grid:ctx.grid});
  }

  /* ---- scoring each pattern from saved first reads ---- */
  const ON=()=>typeof ONTIME!=="undefined"?ONTIME:100,pc=v=>Math.round(v)+"%";
  /* level 0 = family, 1 = group, 2 = the exact pattern */
  const at=(code,level)=>{if(typeof code==="string"&&code.startsWith("mx:")&&window.patternMatrix)return patternMatrix.patName(code,level);const p=byCode(NOTES,code);if(!p)return code;return level+1>=p.path.length?name(p):p.path.slice(0,level+1).join(" › ")};
  const rName=c=>c==="fill"?"Filler":c;
  const pieces=()=>{try{return window.library?library.list():[]}catch(e){return[]}};
  const pieceTags=p=>{try{return tagScore(parseScore(p.xml),p.id+":"+p.xml.length)}catch(e){return{tags:{},found:[]}}};
  /* one row per note: sight reading and songs from saved note rows, free play and improv from spotted patterns */
  /* the note rows of one saved try (kind "sight" or "songs") or one spotted pattern (kind "plays") */
  function rowsOf(kind,a,out=[],ps){
    const note=(n,t,s,opts,key)=>out.push({p:t[0],r:t[1],v:t[3]||"",hand:n[2]?"left":"right",hit:n[3],on:n[3]&&n[4]!==null&&Math.abs(n[4])<=ON()?1:0,opts,src:s,key:key||""});
    if(kind==="sight"){if(a.pat&&a.notes)a.notes.forEach((n,i)=>{const t=a.pat[i];if(t)note(n,t,"sight",a.opts,a.opts&&a.opts.keyName?a.opts.keyName:a.opts&&a.opts.key?a.opts.key+" major":"")})}
    else if(kind==="songs"){const p=a.notes&&(ps||pieces()).find(x=>x.id===a.piece);if(!p)return out;const tags=pieceTags(p).tags;
      for(const n of a.notes){if(n[6]===undefined)continue;const t=tags[n[0]+"|"+Math.round(n[6]*100)/100+"|"+n[1]+"|"+n[2]];if(t)note(n,t,"songs")}}
    else if(kind==="plays")for(let k=0;k<a.n;k++)out.push({p:a.p,r:a.r,v:"",hand:a.hand,hit:k<a.hit?1:0,on:k<a.on?1:0,src:a.src,key:a.key||""});
    return out;
  }
  function rows(data,src="all"){
    const out=[];
    if(src==="all"||src==="sight")for(const a of(data.sight||[]).filter(a=>a.pat&&a.notes).slice(-80))rowsOf("sight",a,out);
    if(src==="all"||src==="songs"){const ps=pieces();for(const a of(data.songs||[]).filter(a=>a.notes).slice(-80))rowsOf("songs",a,out,ps)}
    for(const x of(data.plays||[]).slice(-1500))if(src==="all"||src===x.src)rowsOf("plays",x,out);
    return out;
  }
  /* ---- lasting totals ----
     Note-by-note detail is trimmed from older tries to save room, so each try is also added, once, to a running total per
     source, pattern, rhythm, hand and blend, with a count per week. Totals are never trimmed. data.patTotals holds them,
     keyed "src|pattern id|rhythm id|hand|blend", each {n notes, hit right, on on time, first, last, wk:{monday:[n,hit,on]}}.
     data.patTallied remembers the date of the newest try already added from each list. */
  const KINDS=["sight","songs","plays"];
  const monday=t=>{const d=new Date(t);d.setDate(d.getDate()-(d.getDay()+6)%7);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  const bag=(o)=>o&&typeof o==="object"&&!Array.isArray(o)?o:{};
  function addRows(data,list,date,sign){
    const T=data.patTotals;
    for(const x of list){const k=[x.src,x.p,x.r,x.hand,x.v||""].join("|"),w=monday(date);
      const t=T[k]||(T[k]={n:0,hit:0,on:0,first:date,last:date,wk:{}}),c=t.wk[w]||(t.wk[w]=[0,0,0]);
      t.n+=sign;t.hit+=sign*x.hit;t.on+=sign*x.on;c[0]+=sign;c[1]+=sign*x.hit;c[2]+=sign*x.on;
      if(sign>0){t.first=Math.min(t.first,date);t.last=Math.max(t.last,date)}
      /* per key it was played in: keys:{"D major":[n,hit,on]} */
      if(x.key){const K=t.keys||(t.keys={}),kc=K[x.key]||(K[x.key]=[0,0,0]);kc[0]+=sign;kc[1]+=sign*x.hit;kc[2]+=sign*x.on;if(kc[0]<=0)delete K[x.key]}
      if(!c[0])delete t.wk[w];if(t.n<=0)delete T[k]}
  }
  /* adds every try not yet counted; stats calls this on each save, before old detail is trimmed */
  function tally(data){
    data.patTotals=bag(data.patTotals);const mark=data.patTallied=bag(data.patTallied),ps=pieces();
    for(const kind of KINDS){const list=Array.isArray(data[kind])?data[kind]:[],from=mark[kind]||0;let top=from;
      /* songs are scored against the piece, so wait until the library has loaded */
      if(kind==="songs"&&!ps.length&&list.some(a=>a.date>from&&a.notes))continue;
      for(const a of list)if(a.date>from){addRows(data,rowsOf(kind,a,[],ps),a.date,1);top=Math.max(top,a.date)}
      mark[kind]=top}
  }
  /* takes deleted tries back out of the totals, where their note detail is still there to say what they added */
  function untally(data,kind,items){
    if(!KINDS.includes(kind)||!data.patTotals)return;const from=bag(data.patTallied)[kind]||0;
    for(const a of items)if(a&&a.date<=from)addRows(data,rowsOf(kind,a),a.date,-1);
  }
  const score=l=>({n:l.length,notes:100*l.reduce((s,x)=>s+x.hit,0)/l.length,on:100*l.reduce((s,x)=>s+x.on,0)/l.length});
  const group=(l,k)=>{const g=new Map();for(const x of l){const key=k(x);if(!g.has(key))g.set(key,[]);g.get(key).push(x)}return g};
  function statsHTML(data,level=2,hand="both",src="all",byKey=false){
    const all=rows(data,src).filter(x=>hand==="both"||x.hand===hand);
    const btn=(k,v,t,on)=>`<button data-${k}="${v}"${on?" class='sel'":""}>${t}</button>`;
    let h="<div class='tabs'>"+[["all","Everything"],["sight","Sight reading"],["songs","Songs"],["free","Free play"],["improv","Jazz improv"],["mypat","Known figures"]].map(([v,t])=>btn("psrc",v,t,v===src)).join("")+"</div><div class='tabs'>"+[[0,"Families"],[1,"Groups"],[2,"Exact patterns"]].map(([v,t])=>btn("plevel",v,t,v===level)).join("")+"</div><div class='tabs'>"+[[0,"All keys together"],[1,"Split by key"]].map(([v,t])=>btn("pkey",v,t,v===(byKey?1:0))).join("")+"</div><div class='tabs'>"+[["both","Both hands"],["right","Right hand"],["left","Left hand"]].map(([v,t])=>btn("phand",v,t,v===hand)).join("")+"</div>";
    const found=piecesHTML();
    if(!all.length)return h+"<p>No pattern scores here yet. They come from first reads in Sight reading → Patterns, from songs you practice, and from patterns spotted while you play in Free play or Jazz improv.</p>"+found;
    const order=[...RHYTHMS.map(r=>r.id),"fill"],rs=[...new Set(all.map(x=>x.r))].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    const cell=l=>{if(!l||!l.length)return"<td></td>";const s=score(l);return`<td style="background:hsla(${Math.round(Math.max(0,Math.min(100,s.notes))*1.2)},60%,40%,${l.length<4?.25:.6})" title="${s.n} notes">${pc(s.notes)}<br><small>${pc(s.on)} on time · ${s.n}</small></td>`};
    /* split by key: one row per pattern and the key it was played in (songs, whose key isn't kept, show "key not known") */
    const pats=[...group(all,x=>at(x.p,level)+(byKey?" · <b>"+(x.key||"key not known")+"</b>":""))].map(([k,l])=>({k,l,s:score(l)})).sort((a,b)=>a.s.notes-b.s.notes);
    h+="<p><small>Each cell: notes right, then on time and how many notes. Sight reading and songs use your last 80 tries; in Free play and Jazz improv, notes right means how cleanly a spotted pattern was played, and rhythm comes from the BPM setting. Weakest patterns first. Faded cells have fewer than 4 notes.</small></p>";
    h+="<div class='tw'><table><tr><th>Pattern</th><th>All rhythms</th>"+rs.map(r=>{const R=byCode(RHYTHMS,r);return`<th title="${esc(R?name(R):rName(r))}">${r==="fill"?"Filler":rhythmSVG(R?R.code:r)}</th>`}).join("")+"</tr>"+
      pats.map(p=>{const by=group(p.l,x=>x.r);return"<tr><td>"+p.k+"</td>"+cell(p.l)+rs.map(r=>cell(by.get(r))).join("")+"</tr>"}).join("")+"</table></div>";
    const bl=[...group(all.filter(x=>x.v),x=>x.v)];
    if(bl.length)h+="<h4>Blended figures</h4><div class='tw'><table><tr><th>How the motif was changed</th><th>Score</th></tr><tr><td>Played as written</td>"+cell(all.filter(x=>!x.v))+"</tr>"+bl.map(([v,l])=>"<tr><td>"+({join:"Joined with another motif",reverse:"Played backwards",invert:"Turned upside down",shift:"Moved up"}[v]||v)+"</td>"+cell(l)+"</tr>").join("")+"</table></div>";
    return h+found;
  }
  /* which patterns the recogniser finds in each piece in your library */
  function piecesHTML(){
    const ps=pieces();if(!ps.length)return"";
    return"<h4>Patterns found in your pieces</h4><div class='tw'><table><tr><th>Piece</th><th>Most common patterns (times found)</th></tr>"+ps.map(p=>{const f=pieceTags(p).found,c=[...group(f,x=>at(x.p,2)+" @ "+rName(x.r)+" ("+x.hand[0].toUpperCase()+"H)")].sort((a,b)=>b[1].length-a[1].length).slice(0,5);
      return"<tr><td>"+String(p.name||p.id).replace(/[<&]/g,"")+"</td><td>"+(c.length?c.map(([k,l])=>k+" ×"+l.length).join("<br>"):"none found yet")+"</td></tr>"}).join("")+"</table></div>";
  }
  /* the weakest exact pattern and rhythm pairs, for What to practice */
  function weakest(data){
    const all=rows(data).filter(x=>x.src==="sight");if(all.length<20)return[];const base=score(all).notes;
    /* Pattern matrix figures aren't library patterns, so they aren't drilled from here */
    return[...group(all.filter(x=>!String(x.p).startsWith("mx:")),x=>x.p+"|"+x.r+"|"+x.hand)].map(([k,l])=>({p:l[0].p,r:l[0].r,hand:l[0].hand,opts:l[l.length-1].opts,...score(l.slice(-40))}))
      .filter(x=>x.n>=12&&x.notes<75&&base-x.notes>=10).sort((a,b)=>a.notes-b.notes).slice(0,3)
      .map(x=>({severity:base-x.notes+15,kind:"Weak pattern",title:at(x.p,2)+" @ "+rName(x.r)+", "+x.hand+" hand",
        why:pc(x.notes)+" of notes right and "+pc(x.on)+" on time over "+x.n+" notes, against "+pc(base)+" across all patterns.",
        action:x.opts?{type:"sightPattern",opts:{...x.opts,hand:x.hand,cat:"patterns",blend:false,[x.hand==="left"?"lpat":"rpat"]:[x.p],rhythms:x.r==="fill"?x.opts.rhythms:[x.r]}}:null}));
  }
  /* a rhythm code drawn as a small single-line staff: heads, stems, beams, flags, dots, rests and triplet brackets */
  function rhythmSVG(code,{h=26}={}){
    let toks;try{toks=code.trim().split(/\s+/).map(t=>{const x=t.match(/^(r?)([whqes])(\.?)(3?)$/);if(!x)throw 0;return{rest:!!x[1],b:x[2],dot:!!x[3],tri:!!x[4],len:BASE[x[2]]*(x[3]?1.5:1)*(x[4]?2/3:1)}})}catch(e){return esc(code)}
    const LY=22,TOP=9;let x=6,t=0,s="";
    for(const k of toks){k.x=x;k.t=t;x+=11+Math.min(k.len,4)*4+(k.dot?3:0);t+=k.len}
    const W=x,beam=k=>!k.rest&&(k.b==="e"||k.b==="s");
    /* beams join eighths and sixteenths that start in the same quarter beat */
    const groups=[];let g=null;for(const k of toks){if(beam(k)&&g&&Math.floor(k.t/2+1e-6)===Math.floor(g[0].t/2+1e-6))g.push(k);else{g=beam(k)?[k]:null;if(g)groups.push(g)}}
    for(const k of toks){const hx=k.x+4;
      if(k.rest){
        if(k.b==="w")s+=`<rect x="${hx-4}" y="${LY}" width="8" height="3"/>`;
        else if(k.b==="h")s+=`<rect x="${hx-4}" y="${LY-3}" width="8" height="3"/>`;
        else if(k.b==="q")s+=`<path d="M${hx-1} ${LY-11}l3.5 4-3 3.5 3.5 4.5c-3-1.5-5 0-2.5 3c-4-2-4-5-1-5.5l-3.5-4.5 3-3.5z"/>`;
        else{s+=`<circle cx="${hx-1.5}" cy="${LY-6}" r="1.6"/><path d="M${hx-1.5} ${LY-5}q3 1 4.5-1.5L${hx} ${LY+4}" fill="none" stroke="currentColor" stroke-width="1.2"/>`;if(k.b==="s")s+=`<circle cx="${hx-2.5}" cy="${LY-1.5}" r="1.6"/><path d="M${hx-2.5} ${LY-.5}q3 1 4.2-1.5" fill="none" stroke="currentColor" stroke-width="1.2"/>`}
      }else{
        const open=k.b==="w"||k.b==="h";
        s+=`<ellipse cx="${hx}" cy="${LY}" rx="3.9" ry="2.8" transform="rotate(-20 ${hx} ${LY})"${open?` fill="none" stroke="currentColor" stroke-width="1.3"`:""}/>`;
        if(k.b!=="w")s+=`<line x1="${hx+3.5}" x2="${hx+3.5}" y1="${LY-1}" y2="${TOP}" stroke="currentColor" stroke-width="1.1"/>`;
        const lone=beam(k)&&!groups.some(gr=>gr.length>1&&gr.includes(k));
        if(lone)for(let i=0;i<(k.b==="s"?2:1);i++)s+=`<path d="M${hx+3.5} ${TOP+i*4}c1 3 5 4 3.5 9" fill="none" stroke="currentColor" stroke-width="1.3"/>`;
      }
      if(k.dot)s+=`<circle cx="${hx+(k.rest?6:7)}" cy="${LY-(k.rest?4:1.5)}" r="1.3"/>`;
    }
    for(const gr of groups){if(gr.length<2)continue;const sx=k=>k.x+7.5;
      s+=`<rect x="${sx(gr[0])}" y="${TOP}" width="${sx(gr[gr.length-1])-sx(gr[0])+.6}" height="2.6"/>`;
      gr.forEach((k,i)=>{if(k.b!=="s")return;const n=gr[i+1],p=gr[i-1];
        if(n&&n.b==="s")s+=`<rect x="${sx(k)}" y="${TOP+4}" width="${sx(n)-sx(k)+.6}" height="2.6"/>`;
        else if(!(p&&p.b==="s"))s+=n?`<rect x="${sx(k)}" y="${TOP+4}" width="5" height="2.6"/>`:`<rect x="${sx(k)-5}" y="${TOP+4}" width="5.6" height="2.6"/>`})}
    /* triplet brackets close when the group adds up to a whole number of quarter beats */
    let run=[],sum=0;const bracket=r=>{const a=r[0].x+1,b=r[r.length-1].x+9,m=(a+b)/2;s+=`<path d="M${a} 5V2H${m-3}M${m+3} 2H${b}V5" fill="none" stroke="currentColor" stroke-width=".8"/><text x="${m}" y="5" font-size="7" text-anchor="middle" font-style="italic">3</text>`};
    for(const k of toks){if(!k.tri){run=[];sum=0;continue}run.push(k);sum+=k.len;if(Math.abs(sum/2-Math.round(sum/2))<1e-6){bracket(run);run=[];sum=0}}
    return`<svg class="rhy" viewBox="0 0 ${W} 28" height="${h}" width="${(W*h/28).toFixed(1)}" fill="currentColor" role="img" aria-label="rhythm ${esc(code)}" style="vertical-align:middle"><title>${esc(code)}</title><line x1="0" x2="${W}" y1="${LY}" y2="${LY}" stroke="currentColor" stroke-opacity=".45" stroke-width=".8"/>${s}</svg>`;
  }
  /* a pattern's notes as MIDI numbers from root R in a key (fifths), one list per step: used to play a pattern back */
  const midisOf=(code,R,fifths=0,exact=false)=>{const sc=scaleOf(fifths);return stepsOf({code,exact}).map(g=>g.map(t=>R+semis(R,t,sc)))};
  loadMine();
  return{mine,midisOf,stepsOf,hands,rhythmSVG,GENRES,inStyle:(p,style)=>!style||!p.genres||p.genres.includes(style),NOTES,RHYTHMS,parseNotes,parseRhythm,name,fitsTime,reach,statsHTML,weakest,recognize,tally,untally,tagScore,scaleOf,fifthsOf,hear,release,pedal,flush,rhythmOf,note:c=>byCode(NOTES,c),rhythm:c=>byCode(RHYTHMS,c),
    noteName:c=>{const p=byCode(NOTES,c);return p?name(p):c},rhythmName:c=>{const p=byCode(RHYTHMS,c);return p?name(p):c}};
})();
window.patternLib=patternLib;
