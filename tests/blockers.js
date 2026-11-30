// node tests/blockers.js -- deliberate blockers (Evgeni 2026-11-30): sectiongen opts.blockers puts hazards where a spammed tap
// or a held press got through, the plan still clears; tools/blockers.js measures them; genscore and difficulty count them.
"use strict";
process.env.GDLM_HEAVY = "off";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), GS = require("../tools/genscore.js");
const q = z => { const l = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key: "closecube" }, z), { every: 1 }); } finally { console.log = l; } };
let placed = 0;
for (const seed of [1, 2, 3]) {
  const z = SG.make("closecube", { seed, tier: "hard", cols: 48, blockers: 0.5 });
  assert.ok(q(z).ok, `seed ${seed}: the plan clears with its blockers`);
  for (const b of z.blockers || []) { const [c, r] = b.cell; const row = z.map[z.map.length - 1 - r]; assert.strictEqual(row[c], b.ch, `seed ${seed}: blocker ${b.ch} sits at ${c},${r}`); }
  placed += (z.blockers || []).length;
  const off = SG.make("closecube", { seed, tier: "hard", cols: 48 }); assert.ok(!off.blockers || !off.blockers.length, "no blockers unless asked");
}
assert.ok(placed >= 3, `closecube at hard got ${placed} blockers over 3 seeds (want 3+)`);
// genscore: a piece with blockers scores higher than the same piece without
const pc = { mode: "cube", secs: 4, rows: 8, open: 8, path: [[0, 0], [1, 2], [2, 0], [3, 1], [4, 0]], presses: [0.5, 1.5, 2.5, 3.5], things: {} };
assert.ok(GS.score(Object.assign({}, pc, { blockers: 2 })).score > GS.score(pc).score, "genscore counts blockers");
// tools/blockers.js on a plain piece made a level: the counts are shares, the blocked press ticks a Set
const B = require("../tools/blockers.js"); assert.strictEqual(typeof B.blockersOf, "function"); assert.ok(B.blockedTicks({ rows: [{ next: 5, spam: true, hold: false }, { next: 9, spam: false, hold: false }] }).has(5));
console.log(`ok: ${placed} blockers on closecube (3 seeds), plan clears, genscore +, blockedTicks`);
