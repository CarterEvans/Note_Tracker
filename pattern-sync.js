/* Shared pattern library: keeps "Known figures" (formerly Carter created patterns) (patternLib.mine) the same in every browser that uses the
   same sync code, through the free Supabase project already used for shared sight reading ratings.
   Setup: setup/shared-patterns.sql (run once in the Supabase SQL editor) and README ("Shared patterns").
   The sync code is kept in this browser (localStorage "myPatternsSync"). The database only stores a hash of it, and
   the public key can only get or save a library through pl_get / pl_put, so a library can't be read without its code.
   Syncing merges both copies entry by entry: the newer edit of each pattern wins, and a deletion wins over older edits. */
const patternSync=(()=>{
  const URL="https://bwrlskkooumrzbdnxind.supabase.co",KEY="sb_publishable_hkbI1pkQjw7qzl17aIGoVg_4RDIMD8l";
  const M=window.patternLib&&patternLib.mine,CODE_KEY="myPatternsSync";
  let code="",busy=false,again=false,timer=null,state={ok:null,at:0,msg:"Not syncing."};
  try{code=localStorage.getItem(CODE_KEY)||""}catch(e){}
  const call=(fn,body)=>fetch(URL+"/rest/v1/rpc/"+fn,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY},body:JSON.stringify(body)})
    .then(async r=>{if(!r.ok){let t="";try{t=(await r.json()).message||""}catch(e){}throw new Error(t||("error "+r.status))}return r.status===204?null:r.json()});
  const stamp=x=>x.edited||x.made||0;
  /* both copies merged: every entry from either side, the newer edit of each, minus anything deleted after its last edit */
  function merge(a,b){
    const deleted={...(a.deleted||{})};for(const[k,v]of Object.entries(b.deleted||{}))deleted[k]=Math.max(deleted[k]||0,v);
    const one=(x,y)=>{const m=new Map();for(const e of[...(x||[]),...(y||[])]){const o=m.get(e.id);if(!o||stamp(e)>stamp(o))m.set(e.id,e)}
      return[...m.values()].filter(e=>!(deleted[e.id]>=stamp(e))).sort((p,q)=>(p.made||0)-(q.made||0))};
    return{notes:one(a.notes,b.notes),rhythms:one(a.rhythms,b.rhythms),deleted};
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function tell(ok,msg){state={ok,at:Date.now(),msg};try{dispatchEvent(new CustomEvent("patternsync-status",{detail:state}))}catch(e){}}
  async function sync(){
    if(!code||!M)return;if(busy){again=true;return}busy=true;
    try{
      const rows=await call("pl_get",{p_code:code}),remote=rows&&rows[0]?rows[0].data:{notes:[],rhythms:[],deleted:{}};
      const local=M.list(),merged=merge(local,remote);
      if(!same(merged,local))M.replace(merged,"sync");
      if(!same(merged,merge(remote,{})))await call("pl_put",{p_code:code,p_data:merged});
      tell(true,"Synced "+merged.notes.length+" patterns and "+merged.rhythms.length+" rhythms at "+new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+".");
    }catch(e){tell(false,/Failed to fetch|NetworkError|Load failed/i.test(e.message)?"Couldn't reach the shared library (offline?). Your patterns are safe here and will sync later.":
      /pl_get|pl_put|function|404/i.test(e.message)?"The shared library isn't set up in the database yet (run setup/shared-patterns.sql in Supabase).":"Couldn't sync: "+e.message)}
    finally{busy=false;if(again){again=false;sync()}}
  }
  const soon=()=>{clearTimeout(timer);timer=setTimeout(sync,1500)};
  /* a code that is easy to type on another device: four words and a number */
  const WORDS="amber anchor apple arrow aspen bamboo banjo basil beacon birch bison bloom bluff bongo brass breeze bridge bronze cactus candle canyon cedar cello chime cider citrus clover cobalt comet copper coral cosmo cotton crane cricket crystal cypress dahlia delta denim drift dune eagle ember fable falcon fern fiddle fjord flint forest fossil fox galaxy garnet geyser ginger glacier granite grove harbor harp hazel heron honey indigo iris ivory jasper jazz juniper kayak kettle kiwi lagoon lantern laurel lemon lilac linen lotus lunar maple marble meadow melody mesa meteor mint mosaic moss nectar nova oak oasis olive onyx opal orbit orchid otter palm pebble pepper piano pine plum polar poppy prairie prism quartz quill raven reef ripple river robin rumba saffron sage salsa sapphire sequoia shadow sierra silver sonata spruce summit swan tango thistle thunder tide timber topaz tulip tundra velvet violet walnut willow zephyr".split(" ");
  function newCode(){const r=crypto.getRandomValues(new Uint32Array(5));return[0,1,2,3].map(i=>WORDS[r[i]%WORDS.length]).join("-")+"-"+(r[4]%90+10)}
  function use(c){c=String(c||"").trim().toLowerCase();if(c&&c.length<12)return false;code=c;try{c?localStorage.setItem(CODE_KEY,c):localStorage.removeItem(CODE_KEY)}catch(e){}
    if(c){tell(null,"Syncing…");sync()}else tell(null,"Not syncing.");return true}
  if(M){addEventListener("patternlib-change",e=>{if(!(e.detail&&e.detail.from==="sync"))soon()});
    addEventListener("focus",soon);addEventListener("online",soon);document.addEventListener("visibilitychange",()=>{if(!document.hidden)soon()});
    if(code){state.msg="Syncing…";setTimeout(sync,1500)}}
  return{code:()=>code,use,newCode,sync,merge,status:()=>state};
})();
window.patternSync=patternSync;
