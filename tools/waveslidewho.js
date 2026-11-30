// node tools/waveslidewho.js <level.gdlvl> <route.json>  -- the block that kills a wave held / let go into each wave exit
//   (tools/wavearm.js slides says WHICH exits fail; this says what kills it, its x / y and the band, so the roof or floor step there
//   can be levelled: Hellgate lives v14, two roof steps dropping right before a wave exit -- a D tile does not save a wave flying
//   head-on into a block face, only a level surface does)
const {GD,readGdlvl}=require("./io.js");
const R=readGdlvl(process.argv[2]),w=GD.makeWorld(R.level.objects,R.level.header),events=(e=>e.events||e)(require(require("path").resolve(process.argv[3])));
const P=GD.run(w,events).path;
for(let i=1;i<P.length;i++){if(P[i-1].mode!=="wave"||P[i].mode==="wave")continue;
 for(const back of [30,60,120])for(const hold of [true,false]){const t0=i-back;if(t0<1||P[t0].mode!=="wave")continue;
  const e2=events.filter(e=>e.tick<t0),down=e2.filter(e=>e.type==="press").length>e2.filter(e=>e.type==="release").length;if(hold!==down)e2.push({tick:t0,type:hold?"press":"release"});
  const r=GD.run(w,e2,{maxTicks:i+60}),n=r.path.length-1,k=r.killer;
  if(r.dead&&n<i+24&&k&&/solid|slope/.test((GD.objInfo(k.id)||{}).kind||""))console.log("exit tick",i,"x",P[i].x.toFixed(0),"y",P[i].y.toFixed(0),hold?"held":"let go",back,"killer",k.id,k.x,k.y,"die at",r.path[n].x.toFixed(0),r.path[n].y.toFixed(0),"band",P[i-1].floorY,P[i-1].ceilY);}}
