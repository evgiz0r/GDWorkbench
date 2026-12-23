// node tools/lastclick.js <level.gdlvl ...> [--modes ball,spider] [--all]
//   -> THE LAST CLICK OF A SECTION IS AS TIMED AS THE REST (Evgeni 2026-11-30: "in some sections, the last click is very
//      free and not blocked (spider ball) -- it just uses the merge as a huge free timing"). Per mode stretch of the
//      level's route (saved, beside it, planned), the last press before the mode changes against the stretch's own
//      median window (lib/difficulty.js windows, a player's window with later inputs re-planned): LOOSE when it is open
//      (nothing ever stops it) or over LOOSE_X x the median and LOOSE_MS more. Default modes: ball, spider, ufo, robot, cube;
//      --all = every mode. Fix: the join's first obstacle (typebuild) or a spike past the planned landing (sectiongen
//      `endBlock`) closes the window.
//   Exported: check(file, opts) -> {from, issues[], stretches[]}; lastOf(GD, w, events, opts).
"use strict";
const LOOSE_X = 1.6, LOOSE_MS = 100, MIN_PRESSES = 3;
const MODES = ["ball", "spider", "ufo", "robot", "cube"];
function lastOf(GD, w, events, opts = {}) {
  if (!GD.difficulty) Object.assign(GD, require("../lib/difficulty.js"));
  const path = GD.run(w, events).path, modes = opts.all ? null : opts.modes || MODES, out = [];
  // the stretches: runs of one mode on the route (a portal of the same mode does not cut it)
  let k0 = 0;
  const cuts = [];
  for (let k = 1; k <= path.length; k++) if (k === path.length || path[k].mode !== path[k - 1].mode) { cuts.push([k0, k - 1, path[k0].mode]); k0 = k; }
  // only the inputs inside the stretches it looks at are measured (2026-12-01, speed: the whole level's windows -- ship and wave
  // stretches too -- were 31 s of a 4 min cold tower build); the same windows difficulty(raw) gives, one replay for all
  // opts.x0 / x1 (units): only stretches that reach into that span (a --section rebuild checks the swapped part, tools/needs.js)
  const inSpan = ([a, b]) => (opts.x0 == null || path[b].x >= opts.x0) && (opts.x1 == null || path[a].x < opts.x1);
  for (let i = cuts.length - 1; i >= 0; i--) if (!inSpan(cuts[i])) cuts.splice(i, 1);
  const want = cuts.filter(([a, b, m]) => !modes || modes.includes(m)), ticks = events.filter(e => want.some(([a, b]) => e.tick >= a && e.tick <= b)).map(e => e.tick);
  const acts = ticks.length ? GD.measureWindows(w, events, { ticks }) : [];
  for (const [a, b, mode] of cuts) {
    if (modes && !modes.includes(mode)) continue;
    // a press held through the change is the next mode's way in (its free entry is the transition's grace, tools/transitions.js),
    // not this stretch's last click
    const xs = acts.filter(q => q.tick >= a && q.tick <= b && q.type !== "release" && !(q.type === "press" && !acts.some(r => r.type === "release" && r.tick > q.tick && r.tick <= b)));
    if (xs.length < MIN_PRESSES || b >= path.length - 2) continue;   // the level's own end is the sign, not a join
    const last = xs[xs.length - 1], rest = xs.slice(0, -1).map(q => q.ms).sort((p, q) => p - q), med = rest[Math.floor(rest.length / 2)];
    const loose = last.open || (last.ms > med * LOOSE_X && last.ms > med + LOOSE_MS);
    out.push({ mode, tick: last.tick, lo: last.lo, hi: last.hi, a, b, t: +(last.tick / 240).toFixed(2), block: Math.round(last.x / 30), ms: Math.round(last.ms), open: !!last.open, median: Math.round(med), presses: xs.length, loose, toEnd: +((b - last.tick) / 240).toFixed(2) });
  }
  return out;
}
function check(file, opts = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { from: null, issues: [], stretches: [] };
  const w = GD.makeWorld(L.level.objects, L.level.header); require("./solutions.js").warmWindows(w, L.levelStr);
  const st = lastOf(GD, w, R.events.filter(e => typeof e === "object"), opts);
  return { from: R.from, stretches: st, issues: st.filter(s => s.loose).map(s => `${s.mode} ending ${s.t} s (block ${s.block}): its last press has ${s.open ? "an open window" : s.ms + " ms"} against the stretch's ${s.median} ms`) };
}
module.exports = { check, lastOf, LOOSE_X, LOOSE_MS };
if (require.main === module) {
  if (require.main === module) require("./heavy.js").claim();
  const a = process.argv.slice(2), files = a.filter(x => x.endsWith(".gdlvl")), i = a.indexOf("--modes");
  const opts = { all: a.includes("--all"), modes: i >= 0 ? a[i + 1].split(",") : null };
  let n = 0;
  for (const f of files) { const r = check(f, opts);
    console.log(`${f}: ${r.from ? r.stretches.length + " stretches checked (" + r.from + ")" : "no route"}, ${r.issues.length} loose last click(s)`);
    for (const s of r.stretches) console.log(`  ${s.loose ? "LOOSE" : "ok   "} ${s.mode.padEnd(6)} ${s.t} s block ${s.block}: last ${s.open ? "open" : s.ms + " ms"} vs median ${s.median} (${s.presses} presses, ${s.toEnd} s to the change)`);
    n += r.issues.length; }
  process.exitCode = 0;
}
