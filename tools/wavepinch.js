#!/usr/bin/env node
// node tools/wavepinch.js <spec.json> --route r.json [--dry] [--ms 150]   -- a wave corridor's one narrow spot, widened by taking teeth
// off its walls: each wave input whose player window (lib/difficulty.js measureWindows, what fairness.js "wave" flags under 150 ms) is
// far tighter than its section. A tooth = two 45-degree slopes back to back (/\ on the floor, \/ under the roof) standing on solid
// blocks, so taking it off leaves a closed flat wall; the one that opens the tight inputs round it most goes, while the route clears.
// Why (Hellgate 1:34 v25, 35.3-35.7 s): a roof dip, a floor peak and the next dip each 2 columns apart left four clicks in a row
// at 83-121 ms, in a wave whose other clicks have 190 ms and more. The wave's faster pace had put the turns closer than the teeth allow.
// typebuild's join check runs it (brief.pinchFill: false = off); what is left is fairness.js "wave ... window". Test: node tests/wavepinch.js
//   teeth(spec) -> [{c, r, up, i: [index, index]}]     up = a floor peak, else a roof dip; (c, r) its left slope
//   fix(GD, spec, events, build, {ms}) -> { done: [{t, c, r, was, now}], left: [{t, ms}], level, w }; spec.objects is changed
"use strict";
const TPS = 240, NEAR = 5, MAX_CUTS = 9;

function teeth(spec) {
  const solid = new Set(), slope = new Map(), out = [];
  spec.objects.forEach((o, i) => { if (!Array.isArray(o)) return;
    if (o[0] === "block") solid.add(o[1] + "," + o[2]);
    if (o[0] === "slope") { const p = o[3] || {}; slope.set(o[1] + "," + o[2], { i, fx: !!p.flipX, fy: !!p.flipY }); } });
  for (const [k, a] of slope) {
    const [c, r] = k.split(",").map(Number), b = slope.get(c + 1 + "," + r);
    if (!b || a.fx || !b.fx || a.fy !== b.fy) continue;
    const back = a.fy ? r + 1 : r - 1;   // the row the tooth hangs from / stands on
    if (solid.has(c + "," + back) && solid.has(c + 1 + "," + back)) out.push({ c, r, up: !a.fy, i: [a.i, b.i] });
  }
  return out;
}

function fix(GD, spec, events, build, o = {}) {
  const DF = require("../lib/difficulty.js"), MS = o.ms || 150, done = [], left = [], gave = new Set();
  let level = build(spec), w = GD.makeWorld(level.objects, level.header), run = GD.run(w, events);
  if (!run.done || run.dead) return { done, left, level, w };
  const path = run.path, wave = t => (path[Math.min(t, path.length - 1)] || {}).mode === "wave";
  const wins = (W, range) => { const m = DF.measureWindows(W, events, { range }); return (m.actions || m).filter(a => wave(a.tick)).map(a => ({ tick: a.tick, ms: a.ms })); };
  // every wave stretch
  let all = [], from = -1;
  for (let t = 0; t <= path.length; t++) { const on = t < path.length && path[t].mode === "wave"; if (on && from < 0) from = t; if (!on && from >= 0) { all = all.concat(wins(w, [from, t - 1])); from = -1; } }
  const worth = L => L.reduce((s, a) => s + Math.min(a.ms, MS), 0);
  for (let n = 0; n < MAX_CUTS; n++) {
    const q = all.filter(a => a.ms < MS && !gave.has(a.tick)).sort((a, b) => a.ms - b.ms)[0]; if (!q) break;
    const col = path[q.tick].x / 30, range = [q.tick - 130, q.tick + 130], here = all.filter(a => a.tick >= range[0] && a.tick <= range[1]);
    let best = null;
    for (const T of teeth(spec).filter(T => Math.abs(T.c + 1 - col) <= NEAR)) {
      const keep = spec.objects; spec.objects = keep.filter((_, i) => !T.i.includes(i));
      const l2 = build(spec), w2 = GD.makeWorld(l2.objects, l2.header), r2 = GD.run(w2, events), cut = spec.objects; spec.objects = keep;
      if (!r2.done || r2.dead) continue;
      const now = wins(w2, range), gain = worth(now) - worth(here);
      if (gain > 5 && (!best || gain > best.gain)) best = { gain, T, cut, l2, w2, now };
    }
    if (!best) { gave.add(q.tick); left.push({ t: +(q.tick / TPS).toFixed(2), ms: Math.round(q.ms) }); continue; }
    spec.objects = best.cut; level = best.l2; w = best.w2;
    all = all.filter(a => a.tick < range[0] || a.tick > range[1]).concat(best.now);
    done.push({ t: +(q.tick / TPS).toFixed(2), c: best.T.c, r: best.T.r, up: best.T.up, was: Math.round(q.ms), now: Math.round((best.now.find(a => a.tick === q.tick) || q).ms) });
  }
  return { done, left, level, w };
}
module.exports = { teeth, fix };

if (require.main === module) {
  const fs = require("fs"), a = process.argv.slice(2), arg = k => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : null; }, f = a.find(x => x.endsWith(".json"));
  if (!f || !arg("route")) { console.log("usage: node tools/wavepinch.js <spec.json> --route r.json [--dry] [--ms 150]"); process.exit(1); }
  require("./heavy.js").claim();
  const { GD } = require("./io.js"), MK = require("./make.js"), spec = JSON.parse(fs.readFileSync(f, "utf8")), ev = JSON.parse(fs.readFileSync(arg("route"), "utf8"));
  const build = s => { const log = console.log; console.log = () => {}; try { return MK.build(s, f).level; } finally { console.log = log; } };
  const r = fix(GD, spec, ev.events || ev, build, { ms: +arg("ms") || 150 });
  for (const q of r.done) console.log(`${q.t} s: ${q.up ? "floor peak" : "roof dip"} at col ${q.c} row ${q.r} taken off, the click ${q.was} -> ${q.now} ms`);
  for (const q of r.left) console.log(`${q.t} s: ${q.ms} ms left as it is (no tooth near it opens it)`);
  if (!r.done.length && !r.left.length) console.log("no narrow wave spot");
  if (!a.includes("--dry") && r.done.length) { fs.writeFileSync(f, JSON.stringify(spec, null, 1)); console.log("written"); }
}
