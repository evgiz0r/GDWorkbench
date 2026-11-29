// node tools/holds.js <level.gdlvl | "GDLM NN"> [...] [--json out.json]
// HOLDABLE STAIRCASES (Evgeni 2026-11-28: "in some staircases in early levels you can just hold and thats the intended human
// way. pros just click but its like fake cps ... if you just hold on a click and it skips a click, then we could make it
// 'proper' gameplay and block it, forcing a release. usually its better but need to be careful. the difficulty of a
// staircase is surely smaller due to the hold"). For each run of cube taps in the level's saved route: does holding the
// button from the first press to the last release still clear the whole level? Those taps are "fake cps": the score
// (lib/difficulty.js DIFF_V2.HOLD) counts them lower, and on Hard+ a generator should block one with a forced release
// (a ceiling spike or a gap a held bounce dies in). Fine on Easy / Normal. Replays only: well under a second a level.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { GD, readGdlvl } = require("./io.js");
const DF = require("../lib/difficulty.js");
const R = path.join(__dirname, "..");

// a level string (or {objects, header}) + its route's events -> { cube, held: [{t, ticks}], runs: [[t0, t1, n]] }
function holds(levelStr, events) {
  const lv = typeof levelStr === "string" ? GD.parseLevel(levelStr) : levelStr, w = GD.makeWorld(lv.objects, lv.header);
  const ev = (events || []).filter(e => typeof e === "object"), p = GD.run(w, ev).path;
  const acts = ev.filter(e => e.type === "press").map(e => ({ tick: e.tick, type: "tap", ms: 100, mode: (p[Math.min(e.tick, p.length - 1)] || {}).mode }));
  const runs = [];
  DF.holdableOf(w, ev, acts, { debug: s => { const m = /hold ([\d.]+)-([\d.]+) s: (\d+)/.exec(s); if (m) runs.push([+m[1], +m[2], +m[3]]); } });
  return { cube: acts.filter(a => a.mode === "cube").length, held: acts.filter(a => a.held).length, heldTicks: acts.filter(a => a.held).map(a => a.tick), runs };
}

function main() {
  const args = process.argv.slice(2), ji = args.indexOf("--json"), jout = ji >= 0 ? args.splice(ji, 2)[1] : null;
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(R, "viewer", "levels.js"), "utf8"), ctx);
  const out = [];
  for (const a of args) {
    const e = ctx.window.GD_LEVELS.find(e => e.file.toLowerCase().endsWith(path.basename(a).toLowerCase()) || e.name.toLowerCase().startsWith(a.toLowerCase()));
    if (!e || !e.solution || !e.solution.events) { console.log(`${a}: no saved route`); continue; }
    const Lv = readGdlvl(path.join(R, e.file)), q = holds(Lv.level, e.solution.events);
    console.log(`${e.name}: ${q.held} of ${q.cube} cube taps a hold takes` + (q.runs.length ? ": " + q.runs.map(([a, b, n]) => `${a}-${b} s (${n})`).join(", ") : ""));
    out.push({ name: e.name, ...q });
  }
  if (jout) fs.writeFileSync(jout, JSON.stringify(out, null, 1));
}
if (require.main === module) main();
module.exports = { holds };
