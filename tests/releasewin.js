// node tests/releasewin.js -- release windows (Evgeni 2026-11-30: "you click and have to release not to jump again ... from a
// blue orb close to the ground its sometimes really really hard"): sectiongen quickFlip makes short ones on purpose in the orb
// piece, releaseWins measures them, genscore wants them at hard+ and not at easy, difficulty counts them when given.
"use strict";
process.env.GDLM_HEAVY = "off";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), GS = require("../tools/genscore.js");
let quick = 0, short = 0, off = 0;
for (const seed of [1, 2, 3, 4, 5, 6]) {
  const z = SG.make("my-mwz2haf0", { seed, tier: "harder", cols: 48, quickFlip: 1, releaseWin: true });
  assert.ok(z.planOk !== false, `seed ${seed}: the plan clears`);
  quick += z.quickFlips || 0; short += (z.release || []).filter(r => !r.open && r.ms < 200).length;
  const z0 = SG.make("my-mwz2haf0", { seed, tier: "harder", cols: 48, releaseWin: true }); off += (z0.release || []).filter(r => !r.open && r.ms < 200).length;
}
assert.ok(quick >= 3, `quick flips placed: ${quick} (want 3+)`);
assert.ok(short > off, `short release windows with quick flips ${short} > without ${off}`);
const pc = { mode: "cube", secs: 4, rows: 8, open: 8, path: [[0, 0], [1, 2], [2, 0], [3, 1], [4, 0]], presses: [0.5, 1.5, 2.5, 3.5], things: {}, release: [90, 400] };
assert.ok(GS.score(pc, { tier: "harder" }).score > GS.score(pc, { tier: "easy" }).score, "genscore: a short release window is wanted at harder, not at easy");
const RW = require("../tools/releasewin.js"); assert.ok(RW.releaseMap([{ tick: 5, ms: 90, open: false }, { tick: 9, ms: 600, open: true }]).get(5) === 90);
console.log(`ok: ${quick} quick flips, ${short} release windows under 200 ms (${off} without), genscore by tier, releaseMap`);
