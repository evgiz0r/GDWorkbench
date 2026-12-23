// node tools/freeclick.js <level.gdlvl ...> [--spec specs/NN.json] [--x 1.8]
//   -> CLICKS TOO FREE FOR THEIR TIER (Evgeni 2026-12-02 on GDLM 101's ball, 14.78-21.73 s: "click too free", "fake timing
//      as it jumps so late"; robot 30.07 s: "bit too easy to just hold, need to block some timings"; GENERATOR_ISSUES
//      g050, g053-g056). Every press and release of the route in a ground mode (cube, ball, robot, spider, ufo) against its
//      section's tier window (sectiongen WINDOW_MS, the spec's sectionsInfo tier; without one the level's median): FREE when
//      the window is open (nothing ever stops it) or over X times the target (default 1.8). The fix lives in the generator:
//      sectiongen tuneWindows tunes every edge (holds too) and adds a spike where nothing bounds one (boundBy).
//   Exported: check(file, opts) -> {from, items[], issues[]}.
"use strict";
const FREE_X = 1.8, MODES = ["cube", "ball", "robot", "spider", "ufo"];
function check(file, opts = {}) {
  const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { from: null, items: [], issues: [] };
  if (!GD.difficulty) Object.assign(GD, require("../lib/difficulty.js"));
  const WMS = require("./sectiongen.js").WINDOW_MS, X = opts.x || FREE_X;
  let spec = opts.spec; if (!spec) { const base = path.basename(file).replace(/^gdlm_/, "").replace(/\.gdlvl$/, ""), f = path.join(__dirname, "..", "specs", base + ".json"); if (fs.existsSync(f)) spec = f; }
  const info = spec ? (JSON.parse(fs.readFileSync(spec, "utf8")).sectionsInfo || []) : [];
  const w = GD.makeWorld(L.level.objects, L.level.header); require("./solutions.js").warmWindows(w, L.levelStr); const ev = R.events.filter(e => typeof e === "object"), run = GD.run(w, ev).path;
  const modeAt = t => (run[Math.min(t, run.length - 1)] || {}).mode, ticks = ev.map(e => e.tick).filter(t => MODES.includes(modeAt(t)));
  const acts = ticks.length ? GD.measureWindows(w, ev, { ticks }) : [];
  const med = acts.map(q => q.ms).sort((a, b) => a - b)[Math.floor(acts.length / 2)] || 250;
  const items = acts.map(q => { const bl = q.x / 30, s = info.find(z => bl >= z.from && bl < z.to), target = s && WMS[s.tier] ? WMS[s.tier] : med;
    return { t: +(q.tick / 240).toFixed(2), block: +bl.toFixed(1), type: q.type, mode: modeAt(q.tick), ms: Math.round(q.ms), open: !!q.open, tier: s ? s.tier : null, target,
      free: !!q.open || q.ms > target * X }; });
  return { from: R.from, items, issues: items.filter(q => q.free).map(q => `FREE: ${q.mode} ${q.type} at ${q.t} s (block ${q.block}): ${q.open ? "open window" : q.ms + " ms"} against ${q.target} ms${q.tier ? " (" + q.tier + ")" : " (the level's median)"} (Evgeni 2026-12-02: "click too free")`) };
}
module.exports = { check, FREE_X };
if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), files = a.filter(x => x.endsWith(".gdlvl")), op = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  for (const f of files) { const r = check(f, { spec: op("--spec"), x: op("--x") ? +op("--x") : null });
    console.log(`${f}: ${r.from ? r.items.length + " inputs in ground modes (" + r.from + ")" : "no route"}, ${r.issues.length} too free`);
    for (const s of r.issues) console.log("  " + s); }
}
