/* shared ratings: sight reading 👍 / 👎 votes from everyone who uses the app, pooled in a small free database (Supabase).
   Each browser sends its votes with a random id (nothing personal) and fetches everyone else's totals,
   which sight.js blends with its own ratings. With no database set up, or offline, only this browser's ratings are used.
   Setup: setup/shared-ratings.sql and README ("Shared ratings"). The key below is Supabase's public (publishable / anon) key,
   which is meant to be in web pages; the database only lets it call the two functions in that file. */
const sharedRatings=(()=>{
  const URL="https://bwrlskkooumrzbdnxind.supabase.co",KEY="sb_publishable_hkbI1pkQjw7qzl17aIGoVg_4RDIMD8l";   /* Supabase project URL and publishable (or anon) key */
  const on=!!(URL&&KEY),CACHE="srPooled",QUEUE="srPoolQueue",AGE=30*60*1000;
  const client=(()=>{try{let c=localStorage.getItem("srClient");if(!c){c=crypto.randomUUID?crypto.randomUUID():"10000000-1000-4000-8000-100000000000".replace(/[018]/g,d=>(d^crypto.getRandomValues(new Uint8Array(1))[0]&15>>d/4).toString(16));localStorage.setItem("srClient",c)}return c}catch(e){return"00000000-0000-4000-8000-000000000000"}})();
  const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
  const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  const call=(fn,body)=>fetch(URL.replace(/\/$/,"")+"/rest/v1/rpc/"+fn,{method:"POST",
    headers:{"Content-Type":"application/json",apikey:KEY,...(KEY.startsWith("eyJ")?{Authorization:"Bearer "+KEY}:{})},body:JSON.stringify(body)})
    .then(r=>{if(!r.ok)throw new Error(r.status);return r.status===204?null:r.json()});
  let pooled=load(CACHE,{at:0,score:{}}).score,busy=false;
  function refresh(force){
    const c=load(CACHE,{at:0});if(!on||busy||(!force&&Date.now()-c.at<AGE))return;busy=true;
    call("sr_pooled",{p_client:client}).then(rows=>{const s={};for(const r of rows||[])s[r.id]={score:+r.score,voters:+r.voters};pooled=s;keep(CACHE,{at:Date.now(),score:s})})
      .catch(()=>{}).finally(()=>busy=false);
  }
  /* votes wait in a queue until they reach the database, so ratings made offline are sent later */
  function flush(){
    if(!on)return;const q=load(QUEUE,[]);if(!q.length)return;const rec=q[0];
    call("sr_rate",{p_client:client,p_t:rec.t,p_up:!!rec.up,p_tags:rec.tags||[],p_style:rec.style||"",p_diff:rec.diff==null?null:+rec.diff,p_ids:(rec.ids||[]).slice(0,40)})
      .then(()=>{keep(QUEUE,load(QUEUE,[]).filter(x=>x.t!==rec.t));flush()})
      .catch(e=>{if(/^4/.test(e.message))keep(QUEUE,load(QUEUE,[]).filter(x=>x.t!==rec.t))});
  }
  function send(rec){if(!on)return;keep(QUEUE,load(QUEUE,[]).filter(x=>x.t!==rec.t).concat(rec).slice(-200));flush()}
  /* how much everyone else's votes nudge an id's score: grows with the net votes but never outweighs your own ratings */
  function score(id){const p=pooled[id];if(!p)return 0;return Math.max(-2,Math.min(2,p.score/(2+Math.sqrt(p.voters))))}
  if(on){addEventListener("online",flush);setTimeout(()=>{flush();refresh()},2000)}
  return{on,send,score,refresh:()=>refresh(true),voters:()=>Object.values(pooled).reduce((m,p)=>Math.max(m,p.voters),0)};
})();
