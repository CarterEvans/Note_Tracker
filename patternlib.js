/* Pattern library: named note patterns and rhythm patterns that can be crossed (any pattern in any rhythm).
   Each pattern sits in a tree (family › group › …) and its own name is its notation.

   Note code, counted from the root of the chord in force:
     1 root, 2 3 4 5 6 7 scale steps above it, 8 the root an octave up (9 = 2 an octave up, and so on)
     '  raises a note an octave, ,  lowers it      e.g. 3' = the third an octave up, 7, = the seventh below
     [ ] notes played together; spaces separate notes played one after another
     b or # before a number moves it a semitone outside the key, e.g. b7
   Rhythm code, one length per note: w whole, h half, q quarter, e eighth; a dot after it makes it dotted;
     r in front makes it a rest, e.g. "q. e rh" */
const patternLib=(()=>{
  const NOTES=[
    {path:["Arpeggios","From an octave","Up"],code:"[1 8] 3' 5' 8'",hand:"left"},
    {path:["Arpeggios","Root position","Up"],code:"1 3 5 8",hand:"any"},
    {path:["Arpeggios","Root position","Up and back"],code:"1 3 5 8 5 3",hand:"any"},
    {path:["Broken chords","Alberti"],code:"1 5 3 5",hand:"left"},
    {path:["Broken chords","Up and back"],code:"1 3 5 3",hand:"any"},
    {path:["Bass","Root and fifth"],code:"1 5",hand:"left"},
    {path:["Bass","Octaves"],code:"[1 8]",hand:"left"},
    {path:["Block chords","Root position"],code:"[1 3 5]",hand:"any"},
    {path:["Stride"],code:"1, [1 3 5]",hand:"left"},
    {path:["Scale runs","Up"],code:"1 2 3 4 5",hand:"right"},
    {path:["Scale runs","Down"],code:"5 4 3 2 1",hand:"right"},
    {path:["Neighbour notes","Upper"],code:"3 4 3",hand:"right"},
    {path:["Neighbour notes","Lower"],code:"1 7, 1",hand:"right"},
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
    {path:["Syncopation","Eighth, quarter, eighth"],code:"e q e"},
    {path:["Syncopation","Charleston"],code:"q. e rh"},
    {path:["Syncopation","3+3+2"],code:"q. q. q"}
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
  return{NOTES,RHYTHMS,parseNotes,parseRhythm,name,reach,note:c=>byCode(NOTES,c),rhythm:c=>byCode(RHYTHMS,c),
    noteName:c=>{const p=byCode(NOTES,c);return p?name(p):c},rhythmName:c=>{const p=byCode(RHYTHMS,c);return p?name(p):c}};
})();
window.patternLib=patternLib;
