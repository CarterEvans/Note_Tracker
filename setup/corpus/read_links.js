const {chromium}=require('playwright');const path=require('path');const fs=require('fs');const ROOT=path.join(__dirname,'..','..');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.route('https://cdn.jsdelivr.net/**',rt=>rt.fulfill({status:404,body:''}));
await p.route('http://app.test/**',async rt=>{const f=path.join(ROOT,decodeURIComponent(new URL(rt.request().url()).pathname));try{await rt.fulfill({path:f})}catch(e){await rt.fulfill({status:404,body:''})}});
await p.goto('http://app.test/note-tracker.html');await p.waitForTimeout(1200);
const data=JSON.parse(fs.readFileSync('chorales.json'));
const r=await p.evaluate(data=>{const tally=new Map();let nl=0,chords=0,types={};
  for(const c of data){let x;try{x=matrixTag.read(c.notes,{src:"corpus",bpm:60,fifths:c.fifths,beats:4})}catch(e){continue}
    chords+=x.chords.length;x.chords.forEach(ch=>types[ch.type]=(types[ch.type]||0)+1);
    for(const l of x.links){if(l.implied||l.from.deg===null||l.to.deg===null)continue;nl++;
      const k=[l.from.deg,l.from.type,l.from.inv,l.to.deg,l.to.type,l.to.inv,l.bass,l.top,l.low,l.common,l.hand].join("|");tally.set(k,(tally.get(k)||0)+1)}}
  return{nl,chords,types,rows:[...tally].map(([k,n])=>[...k.split("|"),n])}},data);
console.log(r.nl,r.chords,JSON.stringify(r.types),r.rows.length);fs.writeFileSync('rows.json',JSON.stringify(r.rows));await b.close()})();
