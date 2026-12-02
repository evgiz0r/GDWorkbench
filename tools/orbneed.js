#!/usr/bin/env node
// Usage: node tools/orbneed.js <level.gdlvl> [--x0 X --x1 X]   -- can a player get past the route's cube orbs WITHOUT them?
//
// Evgeni 2026-12-02, HouseAdventure round 16 -> 17: "still too many hazards under the yellow orbs" (after "1 less hazard on
// each side"). rules.js "orbs used" (skippress.js) only drops the route's own orb press and sees it die; it never asks whether
// another line of plain jumps gets through with the orb gone. Round 16's 3 + 3 spikes after the two orbs passed it, yet 36 of
// 9073 one- and two-tap lines cleared with the orbs taken out (this tool), so the orbs were already not strictly needed.
// Per orb the route takes in cube mode: the orb removed, the route up to ~0.25 s before it, then one tap or hold (2 / 30 / 80
// ticks) and an optional second tap, every 3 ticks over ~1.1 s; CLEARS = runs that get 8 blocks past the orb. A share, not a
// proof (more taps are not tried). Prints per orb: lines that clear with and without it.
if (require.main === module) require("./heavy.js").claim();
const { GD, readGdlvl } = require("./io.js");

function check(file, R, o = {}) {
  R = R || readGdlvl(file);
  const ev = require("./sceneview.js").routeOf(file, R).events || [];
  const w0 = GD.makeWorld(R.level.objects, R.level.header), run = GD.run(w0, ev), P = run.path, out = [];
  const orbItems = new Map(w0.items.filter(b => b.kind === "orb").map(b => [b.i, b]));
  const seen = new Set();
  for (let k = 1; k < P.length; k++) for (const i of P[k].used || []) {
    if (seen.has(i) || !orbItems.has(i)) continue; seen.add(i);
    const b = orbItems.get(i), s = P[k]; if ((s.mode || "cube") !== "cube") continue;
    if (o.x0 != null && b.o.x < o.x0) continue; if (o.x1 != null && b.o.x > o.x1) continue;
    const t0 = Math.max(0, k - 60), pre = ev.filter(e => e.tick < t0), goal = b.o.x + 240, T = [];
    for (let t = t0; t <= k + 210; t += 3) T.push(t);
    const tally = objs => { const w = GD.makeWorld(objs, R.level.header); let n = 0, c = 0;
      const tryEv = extra => { const q = GD.run(w, [...pre, ...extra], { maxTicks: k + 600 }).path, last = q[q.length - 1]; n++;
        if ((GD.progressX ? GD.progressX(last) : last.x) > goal) c++; };
      for (const a of T) for (const h of [2, 30, 80]) { tryEv([{ type: "press", tick: a }, { type: "release", tick: a + h }]);
        for (const t2 of T) if (t2 > a + h + 8) tryEv([{ type: "press", tick: a }, { type: "release", tick: a + h }, { type: "press", tick: t2 }, { type: "release", tick: t2 + 2 }]); }
      return { n, c }; };
    const withO = tally(R.level.objects), without = tally(R.level.objects.filter(x => x !== b.o));
    out.push({ x: b.o.x, block: Math.round(b.o.x / 30), name: b.d.name, t: +(k / 240).toFixed(2), runs: withO.n, clearsWith: withO.c, clearsWithout: without.c });
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--")), arg = k => { const i = a.indexOf(k); return i < 0 ? null : +a[i + 1]; };
  if (!f) { console.log("usage: node tools/orbneed.js <level.gdlvl> [--x0 X --x1 X]"); process.exit(1); }
  const r = check(f, null, { x0: arg("--x0"), x1: arg("--x1") });
  if (!r.length) console.log("no cube orb on the route");
  for (const e of r) console.log(`block ${e.block} (${e.t} s) ${e.name}: ${e.clearsWithout ? "NOT NEEDED" : "needed"} -- of ${e.runs} one / two tap lines, ${e.clearsWith} clear with it, ${e.clearsWithout} without`);
}
