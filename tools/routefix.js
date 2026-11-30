// node tools/routefix.js <level.gdlvl>   -- a planned route that dies on its finished level, repaired where it dies
//
// TowerOfSkill v8 (2026-11-30): the route cleared the built tower, then the lives step moved it by the start lane and the ship
// clipped a spike on the top floor (x is a 32-bit float: a shifted start lands sub-tick positions differently). seedsolve keeps
// every press and searches only where the run dies; writes <level>.planned.json back when it clears. towerlab.js runs it last.
// fix(file) -> {ok, repairs}
"use strict";
const fs = require("fs"), { GD, readGdlvl } = require("./io.js"), SS = require("./seedsolve.js");

function fix(file, o = {}) {
  const pf = file.replace(/\.gdlvl$/, ".planned.json"), R = readGdlvl(file), pj = JSON.parse(fs.readFileSync(pf, "utf8"));
  const ev = pj.events.slice().sort((a, b) => a.tick - b.tick), w = GD.makeWorld(R.level.objects, R.level.header), r0 = GD.run(w, ev);
  if (r0.done && !r0.dead) return { ok: true, repairs: 0 };
  const seeds = [];
  for (let i = 0; i < ev.length; i++) if (ev[i].type === "press") { const rl = ev.slice(i + 1).find(e => e.type === "release");
    seeds.push({ t: ev[i].tick / 240, hold: ((rl ? rl.tick : ev[i].tick + 2) - ev[i].tick) / 240 }); }
  const sv = SS.solveSeeded(w, seeds, { through: r => !!r.done && !r.dead, maxRepairs: o.maxRepairs ?? 30, repairMs: o.repairMs ?? 120000 });
  if (sv.ok) { pj.events = sv.events; fs.writeFileSync(pf, JSON.stringify(pj)); }
  return { ok: sv.ok, repairs: sv.repairs, why: r0.why };
}
module.exports = { fix };

if (require.main === module) {
  const f = process.argv[2];
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = fix(f); console.log(r.ok ? (r.repairs ? `repaired (${r.repairs} repair(s); it died: ${r.why})` : "the route clears: nothing to fix") : "could not repair it");
  process.exit(r.ok ? 0 : 1);
}
