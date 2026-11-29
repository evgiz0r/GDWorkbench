// usage: node tools/livesvs.js [attempts dir]  -- a GDLM 87 lives lab run (probe mod v0.8.0 watch) per attempt: teleports
//   (per-tick x, p[8]), death / clear, and each watched group's objects as <visible><disabled> (LIVES.md "Checked in GD").
//   Default dir: the probe mod's attempts folder. labvs.js does not read per-attempt stations yet.
const fs=require("fs"),path=require("path");const D=process.argv[2]||path.join(process.env.LOCALAPPDATA||"","GeometryDash","geode","mods","gdlm.probe","attempts");
for(const f of fs.readdirSync(D).filter(f=>/GDLM_87_lives_lab_\d+\.jsonl$/.test(f)).sort()){
 const L=fs.readFileSync(path.join(D,f),"utf8").trim().split("\n").map(JSON.parse);
 const st=L[0];let prev=null;const tps=[];
 for(const l of L){if(l.t!=="tick")continue;const x=l.p[8];if(prev&&Math.abs(x-prev.p[8])>20)tps.push(`tick ${l.n}: x ${prev.p[8].toFixed(1)} -> ${x.toFixed(1)} (y ${l.p[1]})`);prev=l;}
 const end=L.find(l=>l.t==="end"),death=L.find(l=>l.t==="death");
 console.log(`== attempt ${st.attempt} (${f}): ${end.result} at tick ${end.n}${death?` x ${death.x.toFixed(1)} by ${death.obj} at ${death.ox}`:` x ${prev.p[8].toFixed(1)}`}`);
 tps.forEach(t=>console.log("  teleport "+t));
 for(const o of L.filter(l=>l.t==="objs")){const g={};for(const r of o.o){const k=r[0]+":"+r[1];(g[k]=g[k]||[]).push(`${r[13]}${r[14]}${Math.abs(r[5]-r[3])>1?` x->${r[5].toFixed(0)}`:""}`);}
  console.log(`  n ${o.n}: `+Object.entries(g).map(([k,v])=>k+"="+[...new Set(v)].join("/")).join(" "));}
}
