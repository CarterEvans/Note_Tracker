/* Saved recordings: kept in the browser's database, which holds far more than localStorage,
   with an optional copy of each one (.json to bring it back, .mid to open anywhere) in a folder on the computer */
const recStore=(()=>{
  const OLD="pianoTakes",o={mode:"readwrite"};
  let dbp,dir=null;
  function open(){return dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open("pianoRecordings",1);
    r.onupgradeneeded=()=>{r.result.createObjectStore("takes",{keyPath:"id"});r.result.createObjectStore("meta")};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))}
  async function tx(stores,mode,fn){const d=await open();return new Promise((res,rej)=>{const t=d.transaction(stores,mode),out=fn(t);
    t.oncomplete=()=>res(out&&out.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||Error("aborted"))})}
  const when=id=>parseInt(id)||0,order=a=>a.sort((x,y)=>when(y.id)-when(x.id));
  const meta=k=>tx(["meta"],"readonly",t=>t.objectStore("meta").get(k));
  const setMeta=(k,v)=>tx(["meta"],"readwrite",t=>v==null?t.objectStore("meta").delete(k):t.objectStore("meta").put(v,k));
  const all=async()=>order((await tx(["takes"],"readonly",t=>t.objectStore("takes").getAll()))||[]);
  let asked=false;
  /* ask the browser not to clear this data when the disk gets full */
  function keepSafe(){if(asked)return;asked=true;try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}}

  /* first visit after the move: recordings in localStorage are copied over, then removed from there */
  async function load(){
    let old=null;try{old=JSON.parse(localStorage.getItem(OLD))}catch(e){}
    if(old&&Array.isArray(old.takes)){
      await tx(["takes","meta"],"readwrite",t=>{const s=t.objectStore("takes"),m=t.objectStore("meta");for(const tk of old.takes)if(tk&&tk.id)s.put(tk);
        const r=m.get("count");r.onsuccess=()=>m.put(Math.max(r.result||0,old.count||0,old.takes.length),"count")});
      try{localStorage.removeItem(OLD)}catch(e){}
    }
    const takes=await all(),count=(await meta("count"))||takes.length;
    if(window.showDirectoryPicker)dir=(await meta("folder").catch(()=>null))||null;
    return{takes,count};
  }
  const put=tk=>{keepSafe();return tx(["takes"],"readwrite",t=>t.objectStore("takes").put(tk))};
  const del=id=>tx(["takes"],"readwrite",t=>t.objectStore("takes").delete(id));
  const setCount=n=>setMeta("count",n);
  /* used by Restore: the device ends up with exactly the backup's recordings */
  const replace=(takes,count)=>tx(["takes","meta"],"readwrite",t=>{const s=t.objectStore("takes");s.clear();for(const tk of takes)if(tk&&tk.id)s.put(tk);t.objectStore("meta").put(count||takes.length,"count")});
  async function snapshot(){try{return{takes:await all(),count:(await meta("count"))||0}}catch(e){return null}}

  /* ---- the folder copy (Chrome and Edge on a computer) ---- */
  const canFolder=!!window.showDirectoryPicker;
  /* the browser may need you to allow the folder again after a restart; that can only be asked from a click */
  async function access(ask){if(!dir)return null;try{if(await dir.queryPermission(o)==="granted")return dir;if(ask&&await dir.requestPermission(o)==="granted")return dir}catch(e){}return null}
  const pad=n=>String(n).padStart(2,"0");
  function base(tk){const d=new Date(when(tk.id)||Date.now()),safe=String(tk.name||"Recording").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"-").replace(/^[.\s]+|[.\s]+$/g,"").slice(0,60)||"Recording";
    return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+" "+pad(d.getHours())+"."+pad(d.getMinutes())+" "+safe}
  async function save(d,name,data){const f=await d.getFileHandle(name,{create:true}),w=await f.createWritable();await w.write(data);await w.close()}
  async function unlink(d,b){for(const x of [".json",".mid"])try{await d.removeEntry(b+x)}catch(e){}}
  /* writes the recording's files, renaming them if the recording was renamed. Returns true when the copy is in the folder */
  async function write(tk,ask){const d=await access(ask);if(!d)return false;
    try{const b=base(tk);await save(d,b+".json",JSON.stringify({app:"piano-practice-recording",version:1,take:{...tk,file:b}}));await save(d,b+".mid",midi(tk));
      if(tk.file&&tk.file!==b)await unlink(d,tk.file);if(tk.file!==b){tk.file=b;await put(tk).catch(()=>{})}return true}catch(e){return false}}
  async function remove(tk,ask){const d=await access(ask);if(d&&tk.file)await unlink(d,tk.file)}
  /* choosing a folder copies every recording into it and brings back any recording that's only in the folder */
  async function choose(takes){
    const d=await showDirectoryPicker({id:"piano-recordings",mode:"readwrite",startIn:"documents"});
    if(await d.requestPermission(o)!=="granted")throw Error("denied");dir=d;await setMeta("folder",d);
    const have=new Set(takes.map(t=>t.id)),found=[];
    for await(const [n,h] of d.entries()){if(h.kind!=="file"||!n.endsWith(".json"))continue;
      try{const j=JSON.parse(await (await h.getFile()).text()),tk=j&&j.take;if(j.app==="piano-practice-recording"&&tk&&tk.id&&Array.isArray(tk.ev)&&!have.has(tk.id)){have.add(tk.id);found.push(tk);await put(tk)}}catch(e){}}
    let copied=0;for(const tk of takes)if(await write(tk))copied++;
    return{found,copied,name:d.name};
  }
  async function forget(){dir=null;await setMeta("folder",null)}

  /* a standard MIDI file of exactly what was played: 480 ticks per quarter at the recording's tempo */
  function midi(tk){
    const vl=n=>{const b=[n&127];while(n>>=7)b.unshift((n&127)|128);return b},t=[],us=Math.round(6e7/tk.bpm);let last=0;
    const add=(k,bytes)=>{k=Math.max(k,last);t.push(...vl(k-last),...bytes);last=k};
    add(0,[0xff,0x51,3,us>>16&255,us>>8&255,us&255]);add(0,[0xff,0x58,4,tk.beats,2,24,8]);
    for(const e of [...tk.ev].sort((a,b)=>a[0]-b[0])){const k=Math.round(e[0]*tk.bpm/125);
      add(k,e[1]===1?[0x90,e[2],Math.max(1,Math.min(127,e[3]||64))]:e[1]===0?[0x80,e[2],0]:[0xb0,64,e[2]?127:0])}
    add(last,[0xff,0x2f,0]);const n=t.length;
    return new Uint8Array([0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,1,224,0x4d,0x54,0x72,0x6b,n>>>24&255,n>>16&255,n>>8&255,n&255,...t]);
  }
  return{load,put,del,setCount,replace,snapshot,order,canFolder,folderName:()=>dir&&dir.name,write,remove,choose,forget,midi};
})();
window.recStore=recStore;
