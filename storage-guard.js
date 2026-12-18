/* Storage guard (2026-12-12): this browser gives the app about 5 MB of localStorage. When it filled up, every save failed
   silently (pieces, Time & sheet, Analysis, practice stats). Now, when a save doesn't fit, the oldest records of the
   re-readable chord/line/link stores (mxPlayed, mxLinks: rebuilt when a piece is read again) are dropped a quarter at a
   time until it fits; if it still won't fit, a banner says storage is full. Also: those two stores are kept to a size
   cap so they can't crowd out the rest again. storageGuard.usage() = characters used. */
(function(){
  const S=Storage.prototype,set=S.setItem,FREE=["mxPlayed","mxLinks"];
  const full=e=>e&&(e.name==="QuotaExceededError"||e.code===22||e.code===1014);
  function trim(k,skip){if(k===skip)return false;let a;try{a=JSON.parse(localStorage.getItem(k))}catch(e){return false}
    if(!Array.isArray(a)||a.length<8)return false;a.splice(0,Math.ceil(a.length/4));try{set.call(localStorage,k,JSON.stringify(a));return true}catch(e){return false}}
  let warned=false;
  function warn(key){if(warned)return;warned=true;try{console.warn("storage full: couldn't save",key);
    const d=document.createElement("div");d.id="storageFull";d.setAttribute("role","alert");
    d.style.cssText="position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:99999;background:#7f1d1d;color:#fff;padding:8px 14px;border-radius:8px;font:14px system-ui;max-width:90vw";
    d.innerHTML="The app's storage in this browser is full, so the last thing you did wasn't saved. Export a backup from Statistics. <button type=button style='margin-left:8px'>OK</button>";
    d.querySelector("button").onclick=()=>d.remove();(document.body||document.documentElement).appendChild(d)}catch(e){}}
  S.setItem=function(k,v){if(this!==localStorage)return set.call(this,k,v);
    try{return set.call(this,k,v)}catch(e){if(!full(e))throw e;
      for(let i=0;i<12;i++){let freed=false;for(const f of FREE)freed=trim(f,k)||freed;if(!freed)break;try{return set.call(this,k,v)}catch(e2){if(!full(e2))throw e2}}
      warn(k);throw e}};
  const usage=()=>{let n=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+(localStorage.getItem(k)||"").length}return n};
  window.storageGuard={usage,trim:k=>trim(k,null),raw:(k,v)=>set.call(localStorage,k,v)};
})();
/* Big store (2026-12-18): localStorage filled up again (5.06 MB), mostly with written-music caches that are rebuilt from
   the Music library: mxScores (library pieces read for Analysis) and mxScoreFigs (figures found in each library piece).
   Those two now live in IndexedDB ("pianoBig"), which has far more room. Reads stay instant: the values are kept in memory
   and written to the database in the background. bigStore.ready resolves once the database has been read. A value still
   in localStorage from before is moved over on the first load and then removed from localStorage. */
(function(){
  const KEYS=["mxScores","mxScoreFigs"],mem={},dirty=new Set();let dbp=null,timer=null;
  const open=()=>dbp||(dbp=new Promise((res,rej)=>{if(!window.indexedDB)return rej(Error("no IndexedDB"));const r=indexedDB.open("pianoBig",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const tx=(mode,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction("kv",mode),r=fn(t.objectStore("kv"));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}));
  function flush(){timer=null;const ks=[...dirty];dirty.clear();if(!ks.length)return Promise.resolve();
    return tx("readwrite",s=>{for(const k of ks)mem[k]==null?s.delete(k):s.put(mem[k],k)}).catch(e=>console.warn("big store: couldn't save",e))}
  const later=()=>{if(!timer)timer=setTimeout(flush,50)};
  /* what was in localStorage is taken now, so nothing reads an empty value while the database opens */
  const moved=[];for(const k of KEYS){let v=null;try{v=localStorage.getItem(k)}catch(e){}if(v!=null){mem[k]=v;dirty.add(k);moved.push(k)}}
  const ready=(async()=>{try{const got=await tx("readonly",s=>{const o={};for(const k of KEYS)o[k]=s.get(k);return{result:o}});
      for(const k of KEYS)if(!(k in mem)){const v=got[k].result;if(v!=null)mem[k]=v}
      await flush();for(const k of moved)try{localStorage.removeItem(k)}catch(e){}}catch(e){console.warn("big store: database unavailable",e)}})();
  window.bigStore={KEYS,ready,has:k=>KEYS.includes(k),get:k=>k in mem?mem[k]:null,set(k,v){mem[k]=v==null?null:String(v);dirty.add(k);later()},
    remove(k){mem[k]=null;dirty.add(k);later()},flush,size:()=>KEYS.reduce((n,k)=>n+(mem[k]?mem[k].length:0),0)};
})();
