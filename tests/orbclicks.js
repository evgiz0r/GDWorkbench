// node tests/orbclicks.js -- orb clicks in the generators (tools/sectiongen.js orbClicks; Evgeni 2026-12-02: "any click could
// be orb, or a click in the air for some kind of orb"): pieces of several modes take yellow / blue orbs, every plan still
// clears, every orb is needed (the same presses with that orb gone die), and the piece leaves at the height it did without.
"use strict";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
const q = (key, z) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), {}); } finally { console.log = log; } };
const got = {}, solverCheck = [];
for (const [key, mode] of [["my-mwz1637w", "cube"], ["flappy", "ufo"], ["my-mwz7nxue", "spider"], ["my-mwzejbmf", "robot"]]) {
  for (const seed of [1, 2, 3]) { const z = SG.make(key, { cols: 60, seed, tier: "normal", orbs: 0.6, orbKinds: ["Y", "B"] }), H = z.map.length;
    const c = q(key, z); assert(c.ok, `${key} seed ${seed}: plan with orbs dies at ${c.dieCol}`);
    const z0 = SG.make(key, { cols: 60, seed, tier: "normal" }), c0 = q(key, z0), W = z.map[0].length, W0 = z0.map[0].length, end = (p, w = W) => p.filter(x => x[0] > w - 1.5 && x[0] <= w).map(x => x[1]);
    if ((z.orbClicks || []).length) { const a = end(c.path), b = end(c0.path, W0); /* each its own width: trimHead may cut either lead-in */ if (a.length && b.length) assert(Math.abs(a[a.length - 1] - b[b.length - 1]) < 1, `${key} seed ${seed}: exit moved ${b[b.length - 1]} -> ${a[a.length - 1]}`); }
    if ((z.orbClicks || []).length && mode !== "robot") solverCheck.push(z);
    for (const o of z.orbClicks || []) { got[mode] = (got[mode] || 0) + 1; assert(!(mode === "ufo" && o.kind === "Y"), `${key}: a yellow orb in the ufo only repeats its tap`); const m = z.map.slice(), li = H - 1 - o.row;
      assert(/[YOB]/.test(m[li][o.c]), `${key}: orb not on its cell`); m[li] = m[li].slice(0, o.c) + "." + m[li].slice(o.c + 1);
      assert(!q(key, Object.assign({}, z, { map: m })).ok, `${key} seed ${seed}: the ${o.kind} orb at col ${o.c} is not needed`); } } }
// every way needs the orb (Evgeni 2026-12-02: "need to check that cant skip an orb"): the solver on the piece with that orb
// taken out fails (a robot's solve takes ~25 s: its orbs are checked in sectiongen only)
assert(Object.values(got).reduce((a, b) => a + b, 0) >= 4, "too few orb clicks: " + JSON.stringify(got));
for (const z of solverCheck) { const H = z.map.length; for (const o of z.orbClicks) { const m = z.map.slice(), li = H - 1 - o.row; m[li] = m[li].slice(0, o.c) + "." + m[li].slice(o.c + 1);
  const log = console.log; console.log = () => {}; let c; try { c = LC.check(Object.assign({}, z, { map: m, presses: null, ticks: null, planRoute: false, noNatural: true })); } finally { console.log = log; }
  assert(!c.ok, `${z.key || z.mode}: the ${o.kind} orb at col ${o.c} can be skipped`); } }
// off by default: a piece asked for none has none
assert(!SG.make("opencube", { cols: 40, seed: 1, tier: "normal" }).orbClicks);
console.log("orbclicks ok", JSON.stringify(got));
