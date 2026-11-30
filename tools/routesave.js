// node tools/routesave.js <level.gdlvl> [route.json | --seeds <spec.json>]  -- save a level's route from its exact events ({events: [{tick, type}]}, by
//   default <level>.planned.json beside it) as the saved solution, when they clear it; so rules.js, shoot.js, the viewer and every
//   route check replay the build's own route instead of a ghost (GDLM 89, 2026-11-30: towerlab writes exact events, which the checks
//   never read, so rules.js judged the tower's ending and HUD on a ghost). tools/taproute.js does the same for a list of tap times.
//   --seeds <spec.json>: the events from the spec's seedPresses (tools/seedsolve.js timed + seedEvents: a typebuild level's
//   checked section routes), for a level built elsewhere whose saved solution this computer lacks.
"use strict";
const fs = require("fs"), path = require("path");
function save(file, events) {
  const io = require("./io.js"), GD = io.GD, S = require("./solutions.js"), L = io.readGdlvl(file);
  const w = GD.makeWorld(L.level.objects, L.level.header), r = GD.run(w, events), end = r.path[r.path.length - 1];
  if (!end.done) return { ok: false, why: `the route dies at x ${end.x.toFixed(0)} (${(r.path.length / 240).toFixed(2)} s)` };
  S.put(L.levelStr, { ok: true, events, kind: "planned", why: "the build's exact planned events (tools/routesave.js)", plan: S.planCommit() }, L.level, w);
  return { ok: true, presses: events.filter(e => e.type === "press").length };
}
module.exports = { save };
if (require.main === module) {
  const a = process.argv.slice(2); if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  let events; const si = a.indexOf("--seeds");
  if (si >= 0) { const io = require("./io.js"), SS = require("./seedsolve.js"), L = io.readGdlvl(path.resolve(a[0])), sp = JSON.parse(fs.readFileSync(a[si + 1], "utf8"));
    events = SS.seedEvents(SS.timed(io.GD.makeWorld(L.level.objects, L.level.header), sp.seedPresses || [])); }
  else { const rf = a[1] || a[0].replace(/\.gdlvl$/, ".planned.json"), j = JSON.parse(fs.readFileSync(rf, "utf8")); events = j.events || j; }
  const r = save(path.resolve(a[0]), events);
  console.log(r.ok ? `saved the route: ${r.presses} presses` : `NOT saved: ${r.why}`); process.exit(r.ok ? 0 : 1);
}
