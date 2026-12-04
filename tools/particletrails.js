// node tools/particletrails.js <out.json>  -- GD particle objects (2065) locked to the player (901 key 58/59, 1814) in local/community levels:
//   distinct key-145 settings ranked by how many levels use them -> knowledge/particles/player_trails.json (numbers only). For trail / spray effects (Snow Games ski trail, 2026-12-04).
const R=require("path").join(__dirname,"..")+"/";const fs=require("fs"),p=require("path");const io=require(R+"tools/io.js");
const dir=R+"local/community"; const seen=new Map(); let lv0=0, lvHit=0, all=0, locked=0;
for(const f of fs.readdirSync(dir)){ if(!f.endsWith(".gdlvl"))continue; let L; try{L=io.readGdlvl(p.join(dir,f)).level;}catch(e){continue}
 const objs=L.objects, parts=objs.filter(o=>+o.id===2065); if(!parts.length)continue; lv0++;
 const lockG=new Map(); // group -> kind
 for(const o of objs){ const P=o.props||{}; const t=P[51]; if(!t)continue;
   if(+o.id===901 && (P[58]==="1"||P[59]==="1")) lockG.set(t,(P[58]==="1"?"X":"")+(P[59]==="1"?"Y":""));
   if(+o.id===1814) lockG.set(t,"followY"); }
 let hit=false;
 for(const q of parts){ all++; const gs=(q.props[57]||"").split("."); const k=gs.map(g=>lockG.get(g)).filter(Boolean); if(!k.length)continue; locked++; hit=true;
   const s=q.props[145]; const key=s; const e=seen.get(key)||{settings:s,uses:0,levels:new Set(),lock:new Set(),scale:[q.props[128]||"1",q.props[129]||"1"],rot:q.rot||0};
   e.uses++; e.levels.add(f.replace(".gdlvl","")); k.forEach(x=>e.lock.add(x)); seen.set(key,e); }
 if(hit) lvHit++; }
const rows=[...seen.values()].sort((a,b)=>b.levels.size-a.levels.size||b.uses-a.uses).slice(0,30).map(e=>({levels:[...e.levels].slice(0,5),nLevels:e.levels.size,uses:e.uses,lock:[...e.lock],scale:e.scale,rot:e.rot,settings145:e.settings}));
const out={made:"2026-12-04",what:"GD particle objects (2065) in rated community levels on the PC whose group a lock-to-player move (901 key 58/59) or follow-player-Y (1814) targets: player trails / emitters. settings145 = the object's key 145 string as GD stores it. Numbers only, from local/community (not committed).",scanned:{levelsWithParticles:lv0,levelsWithPlayerLocked:lvHit,particles:all,playerLocked:locked,distinct:seen.size},top:rows};
fs.writeFileSync(process.argv[2],JSON.stringify(out,null,1));
console.log(JSON.stringify(out.scanned)); rows.slice(0,8).forEach(r=>console.log(r.nLevels,r.uses,r.lock.join(),r.settings145.slice(0,80)));
