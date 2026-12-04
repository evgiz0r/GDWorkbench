// usage: node tools/snowcut.js <lpwork.json> <endX> <out.gdlvl>: the Snow Games editor's layout (db lpwork doc, read with ArtifactData) cut after x, checked with his own presses (prints the run); his presses -> <out>.planned.json for wip.js --plan
const {GD,writeGdlvl}=require("/home/claude/gdworkbench/tools/io.js");const fs=require("fs");
const [,, f, ex, out]=process.argv; const X=+ex;
const d=JSON.parse(fs.readFileSync(f));const lv=GD.parseLevel(d.level);
lv.objects=lv.objects.filter(o=>o.x<X);
const ev=(typeof d.events==="string"?JSON.parse(d.events.replace(/'/g,'"')):d.events).sort((a,b)=>a.tick-b.tick);
const w=GD.makeWorld(lv.objects,lv.header);const r=GD.run(w,ev);
// keep presses up to the end of the run
const end=r.path.length; const keep=ev.filter(e=>e.tick<end); if(keep.length&&keep[keep.length-1].type==="press") keep.push({tick:end-1,type:"release"});
const r2=GD.run(w,keep);console.log("cut objects",lv.objects.length,"done",r2.done,"dead",r2.dead,"secs",(r2.path.length/240).toFixed(1),"presses",keep.filter(e=>e.type==="press").length);
const rec=GD.newRecord("GDLM Snow Games","");writeGdlvl(out,rec,lv);
fs.writeFileSync(out.replace(/\.gdlvl$/,".planned.json"),JSON.stringify({events:keep}));
