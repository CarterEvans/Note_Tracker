/* Line figures (line-figures.js, Carter 2026-12-18): scale runs, melody lines, trills, tremolos, repeated notes, walking bass.
   Run with: node tests/line-figures.js */
const fs=require("fs"),vm=require("vm"),path=require("path"),ROOT=path.join(__dirname,"..");
const win={console};win.window=win;vm.createContext(win);vm.runInContext(fs.readFileSync(path.join(ROOT,"line-figures.js"),"utf8"),win);
const LF=win.lineFigures,fails=[],want=(n,got,exp)=>{if(JSON.stringify(got)!==JSON.stringify(exp))fails.push(n+": got "+JSON.stringify(got)+", expected "+JSON.stringify(exp))};
const time={beats:Array.from({length:40},(_,i)=>i*500),bpm:120,sig:"4/4"};
/* 1: C D E F (in C) and G A B C are the same scale run, different starting note; a run in other steps isn't */
{const pieces={R:[{kind:"scale",t:0,to:1000,notes:[60,62,64,65],rhythm:"e e e e"},{kind:"scale",t:4000,to:5000,notes:[67,69,71,72],rhythm:"e e e e"},
    {kind:"scale",t:8000,to:9000,notes:[60,64,67,72],rhythm:"e e e e"},{kind:"line",t:12000,to:13000,notes:[72,71,74,72],rhythm:"q q q q"}],L:[]};
  const chords=[{t:0,e:4000,name:"C"},{t:4000,e:8000,name:"G"},{t:8000,e:16000,name:"C"}];
  const r=LF.analyse([],{pieces,time,keyPc:0,chords}),g=r.groups;
  want("1 groups",g.map(x=>[x.kind,x.places.length]),[["scale",2],["scale",1],["line",1]]);
  want("1 steps in the scale",g[0].steps,[1,1,1]);want("1 chords under",g[0].places.map(q=>q.chords),[["C"],["G"]]);
  want("1 label",g[0].label,"Scale run, 4 notes up")}
/* 2: walking bass A B C (each within a beat) is one figure; a slow C B A G (a bar each) isn't */
{const ns=[{t:0,midi:45,dur:400,left:1},{t:500,midi:47,dur:400,left:1},{t:1000,midi:48,dur:400,left:1},{t:1000,midi:64,dur:400,left:0},
    {t:4000,midi:48,dur:2000,left:1},{t:6000,midi:47,dur:2000,left:1},{t:8000,midi:45,dur:2000,left:1},{t:10000,midi:43,dur:2000,left:1}];
  const r=LF.analyse(ns,{pieces:{R:[],L:[]},time,keyPc:0,chords:[{t:0,e:1000,name:"Am"},{t:1000,e:4000,name:"C"}]});
  want("2 one walk",r.groups.map(x=>[x.kind,x.places[0].notes,x.places[0].chords]),[["walk",[45,47,48],["Am","C"]]])}
console.log(JSON.stringify({fails}));if(fails.length)process.exitCode=1;
