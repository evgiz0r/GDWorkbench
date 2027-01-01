// tools/slop/balance.js -- how GDLM 140 "Claude Slop" is balanced: per chapter the clicks a second (and per 8 beats), the timing windows, how much of the time there is talk and how
// fast it has to be read; then every stretch of more than 3 beats without a press. Usage: node tools/slop/balance.js   (~10 s; windows.json must be current)
"use strict";
const PL=require("./play.js"),W=require("./windows.json"),{LINES}=require("./script.js");
const P=PL.layout(),b=e=>((e.tick/240)-PL.T0)/PL.PERIOD;const pr=P.events.filter(e=>e.type==="press").map(b);
for(const [n,a,z] of PL.PARTS){const s=(Math.min(z,PL.ENDB)-a)*PL.PERIOD;let row=[];for(let u=a;u<z;u+=8)row.push(pr.filter(q=>q>=u&&q<u+8).length);
 const w=W.filter(q=>q.b>=a&&q.b<z).map(q=>q.ms).sort((x,y)=>x-y);let talk=0,ch=0;for(const[l,m,,t]of LINES){const o=Math.min(m,z)-Math.max(l,a);if(o>0){talk+=o;ch+=t.length*o/(m-l)}}
 console.log(n.padEnd(7),"clicks/s",(pr.filter(q=>q>=a&&q<z).length/s).toFixed(2),"per 8 beats",row.join(" "),"| win min/p25/med",w[0],w[w.length>>2],w[w.length>>1],"<150:",w.filter(q=>q<150).length,"| talk",Math.round(100*talk/(Math.min(z,PL.ENDB)-a))+"% ",(ch/s).toFixed(1),"letters/s");}
let g=[];pr.forEach((q,i)=>{if(i&&q-pr[i-1]>3)g.push(`${pr[i-1].toFixed(1)}-${q.toFixed(1)}`)});console.log("gaps >3 beats",g.join(", "));
