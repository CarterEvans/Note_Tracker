/* Library screen and the open piece */
const music=(()=>{
  let current=null;
  const status=p=>window.stats?stats.status(p.id):"";
  async function enter(){await library.ready();if(current&&!$("song").hidden){window.practice&&practice.refresh();return}showList()}
  function showList(){
    window.practice&&practice.close();current=null;$("lib").hidden=false;$("song").hidden=true;
    const box=$("libList");box.innerHTML=library.list().length?`<div id="libFigs" style="color:#aaa;font-size:12px;margin:4px 0"></div>`:"No pieces yet. Import a MusicXML file.";autoFigures();
    for(const p of library.list()){const d=document.createElement("div");d.className="row";
      d.innerHTML=`<button class="main">${esc(p.name)}<small>${esc(status(p))}</small></button><button class="fig" title="Read the written music for its chords and figures (patterns of play), shown on the Analysis page">🔍 Figures</button><button class="ren">Rename</button><button class="del">Delete</button>`;
      d.querySelector(".main").onclick=()=>open(p);
      d.querySelector(".fig").onclick=()=>{$("libMsg").textContent="Reading "+p.name+"…";setTimeout(()=>{let id=null;try{id=matrixTag.scorePiece(p)}catch(e){console.warn("score figures",e)}
        $("libMsg").textContent=id?"":"Couldn't read figures from this piece.";if(id&&matrixTag.analysis)matrixTag.analysis.open(id)},30)};
      d.querySelector(".ren").onclick=async()=>{const n=prompt("New name",p.name);if(n&&n.trim()){await library.rename(p,n.trim());showList()}};
      d.querySelector(".del").onclick=async()=>{if(confirm('Delete "'+p.name+'" from your library?')){await library.remove(p);showList()}};
      box.appendChild(d)}
  }
  async function open(p){
    let score;try{score=parseScore(p.xml)}catch(e){$("libMsg").textContent=e.message;return}
    current=p;$("libMsg").textContent="";$("lib").hidden=true;$("song").hidden=false;document.querySelectorAll(".songName").forEach(e=>e.textContent=p.name+(score.composer?" · "+score.composer:""));
    practice.open(p,score,()=>showSheet($("sheetBox"),p.xml,score));
  }
  /* every piece is read for its figures in the background (Carter, 2026-12-08): on load, when a piece is added or removed */
  function autoFigures(){if(!window.matrixTag||!matrixTag.scoreScan)return;matrixTag.scoreScan(library.list(),(d,t)=>{const el=document.getElementById("libFigs");
    if(el)el.textContent=t?(d<t?"🔍 Reading figures in your pieces… "+d+" of "+t:"🔍 Figures read in all "+t+" pieces (see Known figures → Discovered)"):""})}
  Promise.all([library.ready(),window.bigStore?bigStore.ready:null]).then(()=>setTimeout(autoFigures,3000)).catch(()=>{});
  $("toLib").onclick=showList;
  $("prFs").onclick=toggleFull;
  let resizeTimer;
  const refit=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(mode==="music"&&current&&!practice.running())practice.refit()},300)};
  addEventListener("resize",refit);document.addEventListener("fullscreenchange",refit);
  $("libFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;$("libMsg").textContent="Reading…";
    try{const p=await library.add(f);$("libMsg").textContent="Added "+p.name}catch(x){$("libMsg").textContent=x.message}e.target.value="";showList()};
  /* open a piece with settings filled in, used by the practice suggestions */
  async function goTo(id,o){go("music");await library.ready();const p=library.get(id);if(!p){showList();$("libMsg").textContent="That piece is no longer in your library.";return}await open(p);practice.preset(o)}
  return{goTo,enter,showList,leave(){window.practice&&practice.stop()}};
})();
window.music=music;
