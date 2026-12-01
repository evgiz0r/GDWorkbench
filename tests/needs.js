// node tests/needs.js -- tools/needs.js: the fixers' finders run read-only on a generated piece's own check.
//   a clean ball piece has no finding; the stair path's turns back down (a gravity portal flips the cube off a block's
//   underside) are not read as confusing walk-offs (tools/dropread.js), and fly corridors are not dead ends.
"use strict";
const assert = require("assert");
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), N = require("../tools/needs.js");
const of = (t, seed, tier) => { const z = SG.make(t, { seed, cols: 60, tier }); z.key = z.key || t; const c = LC.check(z); assert(c.ok, t + " " + seed + " solves"); return N.ofCheck(c, z); };
const ball = of("ball", 1, "normal");
assert.strictEqual(ball.total, 0, "ball 1 normal: no finding " + JSON.stringify(ball.list));
const stair = of("my-mwz1637w", 3, "normal");
assert.strictEqual(stair.n.drops || 0, 0, "stair path 3: no drop at its gravity turns " + JSON.stringify(stair.list));
const fly = of("fly", 1, "normal");
assert.strictEqual(fly.n.deadend || 0, 0, "fly 1: a ship corridor is no dead end " + JSON.stringify(fly.list));
assert(/would-be patches: 0/.test(N.line({ ok: true, list: [], total: 0 })));
console.log("needs ok");
