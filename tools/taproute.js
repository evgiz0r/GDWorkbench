// node tools/taproute.js <level.gdlvl> [planned.json] [--hold 0.08]
//   Save a level's route as the TAPS its build planned (tools/planned.js: <level>.planned.json beside it), when they clear it.
// Why: the solver's fewest-press route can be one press held over a whole stretch (the cube bouncing all the way); the
// natural plan then has only that one press to place, and the saved route -- the one the viewer, video.js and a scene's
// roll timing replay -- shows a cube nobody would play (GDLM 90, 2026-11-29). A build that knows its taps saves them instead:
// each a press held `--hold` s, replayed in the sim; saved (kind "taps") only if the run clears with no death.
"use strict";
const fs = require("fs"), path = require("path");
function save(file, planned, o = {}) {
  const io = require("./io.js"), GD = io.GD, S = require("./solutions.js"), L = io.readGdlvl(file);
  const times = planned || require("./planned.js").plannedFor(L.name, file), hold = Math.round((o.hold || 0.08) * 240);
  const events = []; for (const t of times) { const k = Math.round(t * 240) - 1; events.push({ tick: k, type: "press" }, { tick: k + hold, type: "release" }); }
  const w = GD.makeWorld(L.level.objects, L.level.header), r = GD.run(w, events), end = r.path[r.path.length - 1];
  if (!end.done) return { ok: false, why: `the taps die at x ${end.x.toFixed(0)} (${(r.path.length / 240).toFixed(2)} s)` };
  S.put(L.levelStr, { ok: true, events, kind: "taps", why: "the build's planned taps (tools/taproute.js)", plan: S.planCommit() }, L.level, w);
  return { ok: true, presses: times.length };
}
module.exports = { save };
if (require.main === module) {
  const a = process.argv.slice(2); if (!a[0]) { console.log("usage: node tools/taproute.js <level.gdlvl> [planned.json] [--hold s]"); process.exit(1); }
  const pf = a[1] && !a[1].startsWith("--") ? JSON.parse(fs.readFileSync(a[1], "utf8")) : null;
  const hi = a.indexOf("--hold"), r = save(path.resolve(a[0]), pf && (pf.planned || pf).map(e => typeof e === "number" ? e : e.t), { hold: hi >= 0 ? +a[hi + 1] : 0.08 });
  console.log(r.ok ? `saved the taps route: ${r.presses} presses` : `NOT saved: ${r.why}`); process.exit(r.ok ? 0 : 1);
}
