// usage: node tools/snowcut.js <lpwork.json> <endX> <out.gdlvl> [--lead <secs>] [--entrance <secs>]: the Snow Games editor's layout (db lpwork doc, read with ArtifactData) cut after x, checked with his own presses (prints the run); his presses -> <out>.planned.json for wip.js --plan
const {GD,writeGdlvl}=require("/home/claude/gdworkbench/tools/io.js");const fs=require("fs");
const [,, f, ex, out]=process.argv; const X=+ex;
const d=JSON.parse(fs.readFileSync(f));const lv=GD.parseLevel(d.level);
lv.objects=lv.objects.filter(o=>o.x<X);
const ev=(typeof d.events==="string"?JSON.parse(d.events.replace(/'/g,'"')):d.events).sort((a,b)=>a.tick-b.tick);
// --entrance S: S seconds more of empty lane right after the START gate (the first mode portal), so the player comes out of the gate and
// the camera (tilt, the static camera chain: GD parks the first attempt's camera ~0.8 s) is set before the first hazard (Evgeni
// 2026-12-04: "lets make the entrance like 2 seconds longer where we start of the player going through the gate")
// --lead S: S seconds more of run-up BEFORE the start gate, so the skier is seen passing through it once the start cover and GD's
// parked first-attempt camera are gone (Evgeni 2026-12-04: "the game appears after we pass the gate. I want to see us passing the gate")
const il=process.argv.indexOf("--lead");
if(il>0){const S=+process.argv[il+1];const gate=lv.objects.filter(o=>[12,13,47,111,660,745,1331,1933].includes(o.id)).sort((a,b)=>a.x-b.x)[0];
  const r0=GD.run(GD.makeWorld(lv.objects,lv.header),ev);const vx=(r0.path[60].x-r0.path[20].x)/40, cut=gate.x-45;
  const n=Math.round(S*240*vx/30), DX=n*30, k=r0.path.findIndex(q=>q.x>cut-60), DT=Math.round(DX/vx);
  for(const o of lv.objects) if(o.x>=cut) o.x+=DX;
  for(const e of ev) if(e.tick>k) e.tick+=DT;
  console.log("lead +"+n+" columns ("+DX+" units, "+DT+" ticks) before the gate, now at x "+gate.x);
  // the run-up is part of the lane (Evgeni 2026-12-04: "The first entrance goes through a gate there"): the cube walked on GD's ground a
  // row under the lane's floor and met the gate from outside the fence. So the lane's floor goes down onto GD's ground (everything one
  // row down, the slope up onto the floor gone) and the gate column's floor and roof blocks reach back to the start.
  const gc=Math.floor(gate.x/30), sol=lv.objects.filter(o=>Math.floor(o.x/30)===gc&&o.id===1).sort((a,b)=>a.y-b.y);
  if(sol.length>=2&&sol[0].y<30){ lv.objects=lv.objects.filter(o=>!(o.id===1338&&o.x<gate.x)); for(const o of lv.objects) o.y-=30;
    const fl=sol[0], rf=sol[sol.length-1], have=new Set(lv.objects.filter(o=>o.id===1).map(o=>Math.floor(o.x/30)+","+Math.floor(o.y/30)));
    let k=0; for(let cc=0;cc<gc;cc++) for(const b of [fl,rf]){ const key=cc+","+Math.floor(b.y/30); if(have.has(key)) continue; lv.objects.push(Object.assign({},b,{x:cc*30+15,props:Object.assign({},b.props)})); k++; }
    console.log("run-up in the lane: everything 1 row down, +"+k+" floor / roof blocks before the gate"); } }
const ia=process.argv.indexOf("--entrance");
if(ia>0){const S=+process.argv[ia+1];const gate=lv.objects.filter(o=>[12,13,47,111,660,745,1331,1933].includes(o.id)).sort((a,b)=>a.x-b.x)[0];
  const r0=GD.run(GD.makeWorld(lv.objects,lv.header),ev);const k=r0.path.findIndex(q=>q.x>gate.x+45);const vx=(r0.path[k+40].x-r0.path[k].x)/40;
  const n=Math.round(S*240*vx/30), DX=n*30, DT=Math.round(DX/vx), cx=gate.x+30;   // whole columns, whole ticks
  const col=lv.objects.filter(o=>Math.abs(o.x-cx)<1&&GD.objInfo&&o.id===1);
  for(const o of lv.objects) if(o.x>cx-1) o.x+=DX;
  for(let i=0;i<n;i++) for(const c of col) lv.objects.push(Object.assign({},c,{x:cx+i*30,props:Object.assign({},c.props)}));
  const tk=k; for(const e of ev) if(e.tick>tk) e.tick+=DT;
  console.log("entrance +"+n+" columns ("+DX+" units, "+DT+" ticks) after the gate at x "+gate.x);}
const w=GD.makeWorld(lv.objects,lv.header);const r=GD.run(w,ev);
// keep presses up to the end of the run
const end=r.path.length; const keep=ev.filter(e=>e.tick<end); if(keep.length&&keep[keep.length-1].type==="press") keep.push({tick:end-1,type:"release"});
const r2=GD.run(w,keep);console.log("cut objects",lv.objects.length,"done",r2.done,"dead",r2.dead,"secs",(r2.path.length/240).toFixed(1),"presses",keep.filter(e=>e.type==="press").length);
const rec=GD.newRecord("GDLM Snow Games","");writeGdlvl(out,rec,lv);
fs.writeFileSync(out.replace(/\.gdlvl$/,".planned.json"),JSON.stringify({events:keep}));
