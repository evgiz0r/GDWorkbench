// node tools/missedportals.js <id> <route.json> [from x] [to x]: portals along the route, taken (*) or passed by, with the route's height there
const fs=require("fs"),{GD,readGdlvl}=require("./io.js");const [id,rf,a,b]=process.argv.slice(2);const L=readGdlvl(require("path").join(__dirname,"..","local","community",id+".gdlvl")).level,w=GD.playWorld(GD.makeWorld(L.objects,L.header));
const S=GD.run(w,JSON.parse(fs.readFileSync(rf)).events,{asGame:true}).path;const u=new Set();for(const s of S)for(const i of s.used||[])u.add(i);
const P=w.items.filter(q=>["mode","gravity","speed","size","teleport","dual","solo","mirror"].includes(q.kind)&&q.o.x>=(+a||0)&&q.o.x<=(+b||1e9)).sort((p,q)=>p.o.x-q.o.x);
for(const q of P){const i=S.findIndex(s=>s.x>=q.o.x),s=S[i];console.log(u.has(q.i)?"*":" ",Math.round(q.o.x),Math.round(q.o.y),q.o.id,q.d.name,q.kind==="teleport"?"to y "+(q.o.y+(+q.o.props["54"]||0)):"","| tick",i,s?s.mode+" y "+s.y.toFixed(0)+(s.p2?" p2 "+s.p2.y.toFixed(0):""):"-")}
