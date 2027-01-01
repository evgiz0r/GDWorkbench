// node tools/ladderlab/twotaps.js <id> <route file> <from> <to> <end tick> <x0> <x1> <y0> <y1> [step 1] : from the route's state at <from> (its later presses dropped), every one or two taps
// (3 ticks each) before <to>; which of them bring the player through the box by <end tick>. Steps from saved states, so hundreds of pairs a second, not one whole run each
const fs=require("fs"),{GD,readGdlvl}=require("../io.js");const [id,f,...n]=process.argv.slice(2),[A,B,E,X0,X1,Y0,Y1,ST=1]=n.map(Number);
const L=readGdlvl("local/community/"+id+".gdlvl").level,w=GD.playWorld(GD.makeWorld(L.objects,L.header)),on=new Map(JSON.parse(fs.readFileSync(f)).events.map(e=>[e.tick,e.type]));
const s=GD.startState(w);let h=false;while(!s.dead&&!s.done&&s.tick<A){const e=on.get(s.tick);if(e)h=e==="press";GD.step(w,s,{press:e==="press",held:h,spNow:!e&&on.get(s.tick+1)==="press"})}
console.log("at",s.tick,s.x.toFixed(0),s.y.toFixed(1),s.mode,"g"+s.grav,h?"held":"");if(h){GD.step(w,s,{press:false,held:false})}
const tap=q=>{for(let i=0;i<3&&!q.dead;i++)GD.step(w,q,{press:i===0,held:true});GD.step(w,q,{press:false,held:false})},hit=[];let tried=0;const t0=Date.now();
const see=(q,name)=>{tried++;let best=null;while(!q.dead&&!q.done&&q.tick<E){GD.step(w,q,{press:false,held:false});if(q.x>=X0&&q.x<=X1&&(best===null||q.y>best))best=q.y}if(best!==null)hit.push([best,name,q.tick,q.dead?q.why:""])};
const a=GD.cloneState(s);see(GD.cloneState(a),"no tap");for(;a.tick<B&&!a.dead&&Date.now()-t0<60000;){const b=GD.cloneState(a),ta=a.tick;tap(b);see(GD.cloneState(b),"tap "+ta);
  while(b.tick<B&&!b.dead){const c=GD.cloneState(b),tb=b.tick;tap(c);see(c,"taps "+ta+" "+tb);for(let i=0;i<ST&&!b.dead;i++)GD.step(w,b,{press:false,held:false})}
  for(let i=0;i<ST&&!a.dead;i++)GD.step(w,a,{press:false,held:false})}
hit.sort((p,q)=>q[0]-p[0]);console.log(tried,"tried,",hit.filter(q=>q[0]>=Y0&&q[0]<=Y1).length,"in the box;",((Date.now()-t0)/1000).toFixed(0)+" s");console.log(hit.slice(0,20).map(q=>q[0].toFixed(1)+" "+q.slice(1).join(" ")).join("\n"));
