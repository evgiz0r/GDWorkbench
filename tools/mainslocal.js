// node tools/mainslocal.js <out levels.local.js>
//   The main levels as a viewer levels.local.js from local/official_NN.json + the routes in git (knowledge/mains/routes.json),
//   each route replayed on TODAY's physics first (ok = it still clears). For mainmoments.js / mainshots / mainhard in the cloud,
//   where no private viewer build exists. Prints one line per main: its route's physics stamp and whether it clears now.
const fs=require("fs"),path=require("path");const R=path.resolve(__dirname, "..");
const {GD}=require(R+"/tools/io.js");
const routes=JSON.parse(fs.readFileSync(R+"/knowledge/mains/routes.json","utf8")).levels;const out=[];
for(const r of routes){const f=R+`/local/official_${String(r.n).padStart(2,"0")}.json`;if(!fs.existsSync(f))continue;
 const d=JSON.parse(fs.readFileSync(f,"utf8"));const ev=(r.events||[]).slice().sort((a,b)=>a.tick-b.tick);
 const sha=require("crypto").createHash("sha1").update(d.level).digest("hex").slice(0,12);
 let ok=false,pct=0;if(ev.length){const lv=GD.parseLevel(d.level),w=GD.makeWorld(lv.objects),run=GD.run(w,ev);ok=!!run.done;pct=run.pct||0}
 console.log(r.n,r.name,"stamp",r.physics,"clears now:",ok,ok?"":("died "+(pct||"?")),"sameLevel",sha===r.levelSha);
 out.push({name:`official ${r.n}: ${r.name}`,level:d.level,solution:{ok,events:ev}});}
fs.writeFileSync(process.argv[2],"window.GD_LEVELS_LOCAL="+JSON.stringify(out)+";");
