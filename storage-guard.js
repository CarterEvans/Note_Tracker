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
