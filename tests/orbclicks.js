// node tests/orbclicks.js -- orb clicks in the generators (tools/sectiongen.js orbClicks; Evgeni 2026-12-02: "any click could
// be orb, or a click in the air for some kind of orb"): pieces of several modes take yellow / blue orbs, every plan still
// clears, every orb is needed (the same presses with that orb gone die), and the piece leaves at the height it did without.
"use strict";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
const q = (key, z) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), {}); } finally { console.log = log; } };
const got = {};
for (const [key, mode] of [["my-mwz1637w", "cube"], ["flappy", "ufo"], ["my-mwz7nxue", "spider"], ["my-mwzejbmf", "robot"]]) {
  for (const seed of [1, 2, 3]) { const z = SG.make(key, { cols: 60, seed, tier: "normal", orbs: 0.6, orbKinds: ["Y", "B"] }), H = z.map.length;
    const c = q(key, z); assert(c.ok, `${key} seed ${seed}: plan with orbs dies at ${c.dieCol}`);
    const z0 = SG.make(key, { cols: 60, seed, tier: "normal" }), c0 = q(key, z0), W = z.map[0].length, end = p => p.filter(x => x[0] > W - 1.5 && x[0] <= W).map(x => x[1]);
    if ((z.orbClicks || []).length) { const a = end(c.path), b = end(c0.path); if (a.length && b.length) assert(Math.abs(a[a.length - 1] - b[b.length - 1]) < 1, `${key} seed ${seed}: exit moved ${b[b.length - 1]} -> ${a[a.length - 1]}`); }
    for (const o of z.orbClicks || []) { got[mode] = (got[mode] || 0) + 1; const m = z.map.slice(), li = H - 1 - o.row;
      assert(/[YB]/.test(m[li][o.c]), `${key}: orb not on its cell`); m[li] = m[li].slice(0, o.c) + "." + m[li].slice(o.c + 1);
      assert(!q(key, Object.assign({}, z, { map: m })).ok, `${key} seed ${seed}: the ${o.kind} orb at col ${o.c} is not needed`); } } }
for (const m of ["cube", "ufo", "spider", "robot"]) assert(got[m] > 0, `no orb clicks in ${m}`);
// off by default: a piece asked for none has none
assert(!SG.make("opencube", { cols: 40, seed: 1, tier: "normal" }).orbClicks);
console.log("orbclicks ok", JSON.stringify(got));
