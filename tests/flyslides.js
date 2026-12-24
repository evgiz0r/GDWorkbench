// node tests/flyslides.js -- a swing piece cannot be sat out by holding or letting go (2026-12-24: the smooth swing's rounded roof
// stood over the band's own unseen edge, so a held button rode it past up to 22 presses). The piece still clears on its own
// presses, and holding or letting go from anywhere skips at most as many of them as the numbers below. ~12 s
"use strict";
const F = require("../tools/flyslides.js"), SG = require("../tools/sectiongen.js");
const ok = (c, m) => { if (!c) { console.error("FAIL " + m); process.exitCode = 1; } else console.log("ok   " + m); };
for (const [type, tier, seed, max] of [["smoothswing", "harder", 107, 0], ["smoothswing", "insane", 107, 4], ["smoothship", "harder", 107, 0]]) {
  const q = F.piece(SG, type, tier, seed, 90);
  ok(q.planOk, `${type} ${tier} ${seed}: clears on its own ${q.presses} presses`);
  ok(q.skipped <= max, `${type} ${tier} ${seed}: holding or letting go skips ${q.skipped} presses (at most ${max})`);
}
