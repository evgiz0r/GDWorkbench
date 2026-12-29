// node map.js id route tick x0 x1 y0 y1 step [events json tail]
const fs=require("fs");const {GD,readGdlvl}=require("../io.js");const [id,r,tk,X0,X1,Y0,Y1,st]=process.argv.slice(2).map((v,i)=>i===1?v:+v);const L=readGdlvl("local/community/"+id+".gdlvl").level,w=GD.playWorld(GD.makeWorld(L.objects,L.header));let ev=JSON.parse(fs.readFileSync(r)).events;if(process.argv[10]){const c=+process.argv[10];ev=ev.filter(e=>e.tick<c).concat(JSON.parse(process.argv[11]||"[]"))}
const s=GD.run(w,ev,{asGame:true}).path;const z=s[Math.min(tk,s.length-1)],e=s[s.length-1];console.log("ends",s.length-1,e.x.toFixed(0),e.y.toFixed(0),e.why,e.p2&&("p2 "+(e.p2.x||e.x).toFixed(0)+" "+e.p2.y.toFixed(0)));
const pc=new GD.PoseCache(new Map());const g=[];for(let y=Y1;y>Y0;y-=st)g.push(Array(Math.ceil((X1-X0)/st)).fill("."));
const put=(x0,x1,y0,y1,c)=>{for(let k=0;k<g[0].length;k++)for(let i=0;i<g.length;i++){const x=X0+(k+.5)*st,y=Y1-(i+.5)*st;if(x>=x0&&x<=x1&&y>=y0&&y<=y1)g[i][k]=c;}const k=Math.floor(((x0+x1)/2-X0)/st),i=Math.floor((Y1-(y0+y1)/2)/st);if(g[i]&&g[i][k])g[i][k]=c};
const ch={solid:"#",slope:"/",hazard:"x",orb:"o",pad:"_",mode:"M",dual:"D",gravity:"G",size:"S",teleport:"T",speed:">"};const pr=k=>["solid","slope"].includes(k)?0:k==="hazard"?1:k==="dual"||k==="mode"?2:3;
const all=[];for(const b of w.items)if(ch[b.kind])all.push([b,0,0,0]);for(const b of w.dyn||[]){if(!ch[b.kind])continue;const p=GD.poseOf(w,z,b.o,b.groups,b.rots,pc);if(!p)continue;all.push([b,p[0]-b.o.x,p[1]-b.o.y,1])}
if(process.env.RAW)console.log(JSON.stringify(GD.poseOf(w,z,w.dyn[0].o,w.dyn[0].groups,w.dyn[0].rots,pc)));
all.sort((a,b)=>pr(a[0].kind)-pr(b[0].kind));for(const [b,dx,dy] of all){if(b.x1+dx<X0||b.x0+dx>X1)continue;put(b.x0+dx,b.x1+dx,b.y0+dy,b.y1+dy,ch[b.kind])}
for(const q of s.slice(tk-300))for(const p of [q,q.p2])if(p){const i=Math.floor((Y1-p.y)/st),k=Math.floor(((p.x||q.x)-X0)/st);if(g[i]&&g[i][k]!==undefined)g[i][k]=p===q?"1":"2"}
g.forEach((r,i)=>console.log(String(Y1-i*st).padStart(5),r.join("")));
