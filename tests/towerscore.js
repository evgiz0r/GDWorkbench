// node tests/towerscore.js -- a random tower that knows how hard it is: every pick adds the room's points to a persistent item, read
// back near the end as one of three faces (RANDOM_LAYOUTS.md "Tower score"). 300 rolls in the sim, ~5 s.
const R = "../"; const {GD}=require(R+"tools/io.js"),LP=require(R+"lib/layoutpick.js");
const o=(id,x,y,p)=>({id,x,y,rot:0,flipX:false,flipY:false,props:Object.fromEntries(Object.entries(p||{}).map(([k,v])=>[k,String(v)]))});
const S=[3,3,3,3,3],IT=[30,31,32,33,34],D=60,L=LP.lane({slots:S,items:IT,number:50,g0:9000,row:600}),G=L.groups,ob=L.objects.slice();
ob.push(o(3641,0,500,{80:D,491:1}));
S.forEach((K,s)=>{for(let v=2;v<=K;v++)ob.push(LP.inG(o(1817,8,2000+60*s+30*v,{80:D,77:v-1,62:1}),G.pick(s,v)))});
// end faces: score <4, 4..6, >6 -> mark items
ob.push(o(1811,900,500,{80:D,77:4,51:8001,56:1,88:2}),o(1811,900,530,{80:D,77:6,51:8003,56:1,88:1}));
for(const g of [8001,8003]){ob.push(o(1049,1,520+g-8000,{51:g,56:0}));ob.push(LP.inG(o(1817,960,540+30*(g-8000),{80:g===8001?61:63,77:1}),g))}
ob.push(o(1,2500,15));
const h={},f={};let bad=0,seen=new Set;
for(let r=1;r<=300;r++){const w=GD.makeWorld(ob,"");w.rseed=r*7919;const P=GD.run(w,[],{until:3000,maxT:900});const s=(Array.isArray(P)?P:P.path||P.states)
const e=s[s.length-1].it||{};const pts=IT.reduce((a,i)=>a+((e[i]||1)-1),0);if((e[D]||0)!==pts)bad++;const want=pts<4?"low":pts>6?"high":"mid",got=e[61]?"low":e[63]?"high":"mid";if(want!==got)bad++;h[pts]=(h[pts]||0)+1;f[got]=(f[got]||0)+1;seen.add(e[50]);}
console.log({bad,h,f,numbers:seen.size});
if (bad || Object.keys(f).length !== 3) { console.log("FAIL"); process.exit(1); } console.log("ok   300 towers: points and face right every time");
