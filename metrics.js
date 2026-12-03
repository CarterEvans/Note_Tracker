/* Per-hand measurements from note rows [measure, pitch, left, hit, ms off, wrong pitch, position] */
const metrics=(()=>{
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
  function hand(rows){
    if(!rows.length)return null;const d=rows.filter(x=>x[3]).map(x=>x[4]),mean=d.length?avg(d):0;
    return{n:rows.length,hit:d.length,notes:Math.round(100*d.length/rows.length),
      /* timing accuracy: distance from the beat. consistency: how much that distance wanders, even if always late */
      off:d.length?Math.round(avg(d.map(Math.abs))):null,spread:d.length>1?Math.round(Math.sqrt(avg(d.map(v=>(v-mean)**2)))):null,lean:d.length?Math.round(mean):null};
  }
  /* congruency: gap between the hands where both have a note written at the same moment and both were played */
  function together(rows){
    const g=new Map();for(const x of rows){if(!x[3])continue;const k=x[0]+"|"+Math.round(x[6]*96),v=g.get(k)||g.set(k,[[],[]]).get(k);v[x[2]].push(x[4])}
    const d=[...g.values()].filter(v=>v[0].length&&v[1].length).map(v=>Math.abs(avg(v[0])-avg(v[1])));
    return d.length?{n:d.length,gap:Math.round(avg(d)),close:Math.round(100*d.filter(x=>x<=50).length/d.length)}:null;
  }
  const of=rows=>({R:hand(rows.filter(x=>!x[2])),L:hand(rows.filter(x=>x[2])),B:hand(rows),C:together(rows)});
  const ms=v=>v===null||v===undefined?"–":v+" ms";
  function html(h){
    if(!h||!h.B)return"";const rows=[["Right hand",h.R],["Left hand",h.L]].concat(h.R&&h.L?[["Both hands",h.B]]:[]).filter(x=>x[1]);
    return"<div class='tw'><table><tr><th></th><th>Notes</th><th title='average distance from the beat; lower is better'>Timing accuracy</th><th title='how steady your timing is; lower is better'>Timing consistency (spread)</th></tr>"+
      rows.map(([n,x])=>"<tr><td>"+n+"</td><td>"+x.notes+"%</td><td>"+ms(x.off)+(x.lean>25?" (late)":x.lean<-25?" (early)":"")+"</td><td>±"+ms(x.spread)+"</td></tr>").join("")+"</table></div>"+
      (h.C?"<p>Hands together: "+h.C.gap+" ms apart on average; "+h.C.close+"% within 50 ms.</p>":"");
  }
  return{of,html};
})();
window.metrics=metrics;
