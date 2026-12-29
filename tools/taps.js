// node tools/taps.js <id> <route.json> <from tick> <goal x> [step 3] [holds 3 | 2,8,30] [secs 100] [out.json]
// Every sequence of taps that DO something (jump, tap, orb, flip) from the route's state at <from tick>, for a short stretch where
// floodroute dies everywhere: no best-of cut, only near-equal states merged. step 1 = a tap may start on any tick; more holds = more ways.
// FINE=3 merges less (try it when all dies), GOAL='z.mode==="wave"' a condition instead of the goal x, XMAX=x drops ways past x.
// "THROUGH" writes the route with its taps to out.json; else the furthest way and what killed the rest. GRIEF 149992717, ball part: 26 s.
if (require.main === module) require("./heavy.js").claim();
process.env.GDLM_ENDGD="1";const fs=require("fs"),{GD,readGdlvl}=require(process.cwd()+"/tools/io.js");const [id,route,T,goal,step=3,hold=3,secs=100,out]=process.argv.slice(2);
const L=readGdlvl("local/community/"+id+".gdlvl").level,w=GD.playWorld(GD.makeWorld(L.objects,L.header));
const ev=JSON.parse(fs.readFileSync(route)).events.filter(e=>e.tick<+T),m=new Map(ev.map(e=>[e.tick,e.type]));const s=GD.startState(w);let h=false;while(s.tick<+T){const e=m.get(s.tick);if(e)h=e==="press";GD.step(w,s,{press:e==="press",held:h,spNow:false});}
if(h){ev.push({tick:+T,type:"release"});h=false}if(s.dead)console.log("start held/dead (add a release)",h,s.dead);
const R=Math.round,FN=+(process.env.FINE||1),P=q=>[R(q.y*FN/1.5),R(q.vy*2*FN),q.grav,q.mode,q.grounded?1:0,q.used.length].join(),key=q=>P(q)+"|"+(q.p2?P(q.p2):"");
const H=String(hold).split(',').map(Number),GOAL=process.env.GOAL?new Function('z','return '+process.env.GOAL):z=>z.x>+goal,LIM=+(process.env.XMAX||1e9);
let front=[{s,e:[]}],t0=Date.now(),why=new Map(),far=null;
while(front.length&&(Date.now()-t0)/1000<+secs){const nx=new Map();
  for(const q of front){
    for(let tap=0;tap<=H.length;tap++){const z=GD.cloneState(q.s);let act=false,D=false;const HH=tap?H[tap-1]:0,n=tap?HH+1:+step,t=z.tick;
      for(let k=0;k<n&&!z.dead;k++){GD.step(w,z,{press:tap>0&&k===0,held:tap>0&&k<HH});if(z.dashing)D=true;if(k<2&&(/jump|orb|tap|flip/.test(z.act||"")||z.p2&&/jump|orb|tap|flip/.test(z.p2.act||"")))act=true;}
      if(tap&&!act&&!z.dead)continue;if(tap&&HH>20&&!z.dash&&!z.dashing&&!D)continue;
      if(z.dead){const k=(z.why||"")+(z.killer?"@"+R(z.killer.x)+","+R(z.killer.y):"");why.set(k,(why.get(k)||0)+1);continue;}
      const n1={s:z,e:tap?[...q.e,[t,HH]]:q.e};if(!far||z.x>far.s.x)far=n1;
      if(z.x>LIM)continue;if(GOAL(z)){const E=[...ev,...n1.e.flatMap(a=>[{tick:a[0],type:"press"},{tick:a[0]+a[1],type:"release"}])];console.log("THROUGH at",z.tick,z.x.toFixed(0),z.y.toFixed(0),z.mode,"g"+z.grav,z.p2?"dual":"solo","taps",n1.e.map(q=>q.join("+")).join(" "));if(out)fs.writeFileSync(out,JSON.stringify({id:+id,events:E}));process.exit()}
      const k=z.tick+"/"+key(z);if(!nx.has(k))nx.set(k,n1);}}
  front=[...nx.values()].sort((a,b)=>a.s.tick-b.s.tick);if(front.length&&front[0].s.tick%30<+step)console.log(front[0].s.tick,front.length,((Date.now()-t0)/1000).toFixed(0)+"s");if(front.length>60000){console.log("too many",front.length);break}}
console.log("furthest",far.s.tick,far.s.x.toFixed(0),"taps",far.e.map(q=>q.join("+")).join(" "),"|",[...why].sort((a,b)=>b[1]-a[1]).slice(0,8).map(q=>q.join(" x")).join(", "));
