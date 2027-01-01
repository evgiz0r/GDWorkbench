// node tools/ladderlab/ends.js <id> <route file> ... : where each route ends in today's simulation (tick, x, % of the level, why), and where it first is over 500 above or below all the level has
// there for 100 ticks (tools/floodroute.js outBy): the % after that is worth little (Force #3 110772842 at 54 %, CHAOTIC 151677971 at 73 %, 2026-12-30)
process.env.GDLM_ENDGD=process.env.GDLM_ENDGD||"1";   // GD ends a level 50 sooner
const fs=require("fs"),{GD,readGdlvl}=require("../io.js"),{outBy}=require("../floodroute.js"),[id,...fs_]=process.argv.slice(2);const L=readGdlvl("local/community/"+id+".gdlvl").level,w=GD.playWorld(GD.makeWorld(L.objects,L.header));
for(const f of fs_)try{const r=GD.run(w,JSON.parse(fs.readFileSync(f)).events,{asGame:true}),p=r.path,e=p[p.length-1],pc=x=>(100*x/w.endX).toFixed(1)+" %",t=p.findIndex((s,i)=>outBy(w,s)>500&&outBy(w,p[Math.min(i+100,p.length-1)])>500);
console.log(id,f.split("/").pop(),"ends",p.length-1,"x",e.x.toFixed(0),"y",e.y.toFixed(0),pc(e.x),r.done||e.done?"CLEARS":r.why||e.why||"",t>=0?"  OUT OF THE LEVEL from tick "+t+", x "+p[t].x.toFixed(0)+" y "+p[t].y.toFixed(0)+", "+pc(p[t].x):"")}catch(e){console.log(id,f,e.message.slice(0,90))}
