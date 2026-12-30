// node tools/ladderlab/p2rows.js <play> [from] [to] : player 2 of the simulation beside GD's own player 2, tick by tick; without from: the first tick they part and the 6 before it
const {compare}=require("../gdruns.js"),fs=require("fs");const [P,a,b]=process.argv.slice(2),{sim}=compare(P),R={};
for(const l of fs.readFileSync("local/ladder/logs/"+P+".jsonl","utf8").split("\n"))if(l.includes('"p2"')){const j=JSON.parse(l);R[j.n-1]=j}
const f=(v,n=1)=>v===undefined?"?":(+v).toFixed(n),g=p=>p?[p[3],p[6]<0.8?"mini":"full",p[4]?"g-1":"g1",f(p[8]),f(p[9]-90,2),f(p[2],2)].join(" "):"-";
const row=t=>{const s=sim.path[t],q=s&&s.p2,j=R[t]||{};console.log(t,q?[q.mode,q.mini?"mini":"full","g"+q.grav,f(q.x),f(q.y,2),f(q.vy,2),q.grounded?"G":""].join(" "):"-","| gd",g(j.p2),"| gd p1",g(j.p))};
if(a)for(let t=+a;t<=+b;t++)row(t);else{const T=Object.keys(R).map(Number).sort((x,y)=>x-y);const t=T.find(t=>sim.path[t]&&sim.path[t].p2&&Math.abs(sim.path[t].p2.y-(R[t].p2[9]-90))>0.5);if(t===undefined)console.log("player 2 never parts");else for(let k=t-6;k<=t+4;k++)row(k)}
