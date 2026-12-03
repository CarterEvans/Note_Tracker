/* Library screen and the open piece */
const music=(()=>{
  let current=null;
  const status=p=>window.stats?stats.status(p.id):"";
  async function enter(){await library.ready();if(current&&!$("song").hidden){window.practice&&practice.refresh();return}showList()}
  function showList(){
    window.practice&&practice.close();current=null;$("lib").hidden=false;$("song").hidden=true;
    const box=$("libList");box.innerHTML=library.list().length?"":"No pieces yet. Import a MusicXML file.";
    for(const p of library.list()){const d=document.createElement("div");d.className="row";
      d.innerHTML=`<button class="main">${esc(p.name)}<small>${esc(status(p))}</small></button><button class="ren">Rename</button><button class="del">Delete</button>`;
      d.querySelector(".main").onclick=()=>open(p);
      d.querySelector(".ren").onclick=async()=>{const n=prompt("New name",p.name);if(n&&n.trim()){await library.rename(p,n.trim());showList()}};
      d.querySelector(".del").onclick=async()=>{if(confirm('Delete "'+p.name+'" from your library?')){await library.remove(p);showList()}};
      box.appendChild(d)}
  }
  async function open(p){
    let score;try{score=parseScore(p.xml)}catch(e){$("libMsg").textContent=e.message;return}
    current=p;$("libMsg").textContent="";$("lib").hidden=true;$("song").hidden=false;$("songTitle").textContent=p.name+(score.composer?" · "+score.composer:"");
    for(const id of ["prSetup","prRun","prReview"])$(id).innerHTML="";
    const view=showSheet($("sheetBox"),p.xml,score);
    window.practice&&practice.open(p,score,view);center();
  }
  $("toLib").onclick=showList;
  $("toHome").onclick=()=>document.querySelector("#music > .back").click();
  $("sideBtn").onclick=()=>{$("song").classList.toggle("noside");setTimeout(()=>practice.refit(),50)};
  $("fsBtn").onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else{$("song").classList.add("noside");const p=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();p&&p.catch(()=>{});setTimeout(()=>practice.refit(),300)}};
  document.addEventListener("fullscreenchange",()=>{const on=!!document.fullscreenElement;$("fsBtn").textContent=on?"✕ Exit full screen":"⛶ Full screen";if(!on)$("song").classList.remove("noside")});
  let resizeTimer;
  addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(mode==="music"&&current&&!practice.running())practice.refit()},400)});
  $("libFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;$("libMsg").textContent="Reading…";
    try{const p=await library.add(f);$("libMsg").textContent="Added "+p.name}catch(x){$("libMsg").textContent=x.message}e.target.value="";showList()};
  return{enter,showList,leave(){window.practice&&practice.stop()}};
})();
window.music=music;
