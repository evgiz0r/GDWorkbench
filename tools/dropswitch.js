// node tools/dropswitch.js <community id> [...]  -- why a ladder level got worse: its newest saved route (local/difficulty/
//   c<id>.json, else .part.json) replayed on today's sim, then with each physics switch below set to its "off" value, one at a
//   time; prints the switches that change how far it gets (a switch OFF that goes further or clears = that rule blocks it).
//   Light: one child process at a time at idle priority, no path kept (seconds a level; a full-length replay minutes).
//   Results also appended to local/tmp/dropsw.txt. Run 11 (2026-12-14): Gem #4 clears with GDLM_SPAWNANY=0.
//   A kept old clear (c<id>.clear.json, difficulty_solve writes it) is replayed first: still clears = a search miss, else
//   the switches whose OFF brings it back.
//   The list is the switches added since 49f8a0dc (12-12); add new ones as they land.
try{require("os").setPriority(19)}catch(e){}
const path=require("path"), W=path.join(__dirname,"..")+"/", fs=require("fs"), cp=require("child_process");
const SW={TOUCHTRIG:"0",GRAVTRIG:"0",AFFULL:"0",AFOLLOW:"0",ASCALE:"0",BALLCOYOTE:"0",BALLHEAD:"0",BALL_FOOT:"0",BALL_LAUNCH:"0",COYOTE_AWAY:"old",FOLROT:"0",ICMP:"0",KFANIM:"0",PADSIDE:"0",PADSNAPX:"0",PFOLLOW:"0",PORTALEDGE:"0",PORTALSIZE:"0",RINGTABLE:"0",ROBOT_LJ:"0",SLOPEJUMP:"0",SLOPEPUSH:"0",SPAWNANY:"0",SPIDERORB:"0",TPORDER:"0",TPPAD:"old",UDLAUNCH:"0",UDSLOPE:"0",WAVEPAST:"0",WAVEPK:"0",WAVEPORTAL:"0",WAVESLOPE:"0",WAVESURF:"0"};
if (process.argv[2]==="--one") {
  const {GD,readGdlvl}=require(W+"tools/io.js"), id=process.argv[3], ev=JSON.parse(process.argv[4]);
  const lv=GD.parseLevel(readGdlvl(W+"local/community/"+id+".gdlvl").levelStr), w=GD.makeWorld(lv.objects,lv.header);
  const m=new Map(); for(const e of ev) m.set(e.tick,e.type); const s=GD.startState(w); let held=false, far=0; const max=60*240*10;
  while(!s.dead&&!s.done&&s.tick<max){ const t=m.get(s.tick); let press=false; if(t==="press"){press=true;held=true;} if(t==="release")held=false; GD.step(w,s,{press,held}); if(!s.dead) far=Math.max(far,GD.progressX(s)); }
  console.log(JSON.stringify({done:!!s.done&&!s.dead, far:Math.round(far), end:w.endX})); process.exit(0);
}
const D=W+"local/difficulty/"; fs.mkdirSync(W+"local/tmp",{recursive:true});
for (const id of process.argv.slice(2)) {
  for (const f of (process.argv.includes("--clear") || fs.existsSync(D+"c"+id+".clear.json")) ? [D+"c"+id+".clear.json"] : []) {   // the old clear, if kept: what broke it
    let j=null; try { j=JSON.parse(fs.readFileSync(f)); } catch(e){ continue; }
    const one=env=>JSON.parse(cp.execFileSync(process.execPath,[__filename,"--one",id,JSON.stringify(j.events)],{env:{...process.env,GDLM_RUNCACHE:"0",...env},windowsHide:true,maxBuffer:1e7}).toString().trim().split("\n").pop());
    const base=one({}), fix=[];
    if (!base.done) for (const [k,v] of Object.entries(SW)) { const r=one({["GDLM_"+k]:v}); if (r.done || r.far-base.far>30) fix.push(k+"="+v+": "+(r.done?"CLEAR":Math.round(1000*r.far/r.end)/10+"%")); }
    const line=id+" OLD CLEAR [physics "+j.physics+", "+j.events.length+" ev] now "+(base.done?"still CLEARS (a search miss)":Math.round(1000*base.far/base.end)/10+"% | switches off that bring it back: "+(fix.join("; ")||"none"));
    console.log(line); fs.appendFileSync(W+"local/tmp/dropsw.txt", line+"\n");
  }
  let ev=null, src="";
  try { const j=JSON.parse(fs.readFileSync(D+"c"+id+".json")); if(j.events&&j.events.length) {ev=j.events; src="json "+j.physics+(j.ok?" CLEAR":"");} } catch(e){}
  try { const p=JSON.parse(fs.readFileSync(D+"c"+id+".part.json")); if(p.events&&(!ev||p.x)) {ev=p.events; src="part "+p.physics;} } catch(e){}
  if (!ev) { console.log(id,"no route"); continue; }
  const one=env=>JSON.parse(cp.execFileSync(process.execPath,[__filename,"--one",id,JSON.stringify(ev)],{env:{...process.env,GDLM_RUNCACHE:"0",...env},windowsHide:true,maxBuffer:1e7}).toString().trim().split("\n").pop());
  const base=one({}), diffs=[];
  for (const [k,v] of Object.entries(SW)) { const r=one({["GDLM_"+k]:v}); if (r.done!==base.done || Math.abs(r.far-base.far)>30) diffs.push(k+"="+v+": "+(r.done?"CLEAR":Math.round(1000*r.far/r.end)/10+"%")); }
  const line=id+" ["+src+", "+ev.length+" ev] now "+(base.done?"CLEAR":Math.round(1000*base.far/base.end)/10+"%")+" | switches that change it: "+(diffs.join("; ")||"none");
  console.log(line); fs.appendFileSync(W+"local/tmp/dropsw.txt", line+"\n");
}
