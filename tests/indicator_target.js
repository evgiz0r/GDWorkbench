// node tests/indicator_target.js -- jump marks point into a block from one distance (Evgeni 2026-11-30, Hellgate:
// "they should always point to a block, not outside. if its set of blocks, just point into that last block").
const D = require("../tools/decorate.js"), assert = require("assert");
const run = [0, 1, 2].map(i => ({ kind: "solid", x0: 300 + 30 * i, x1: 330 + 30 * i, y0: 60, y1: 90 }));
// a press with the feet still on the run's edge (centre past its last block) -> that last block
assert.deepStrictEqual(D.takeoffBlock(run, 395, 90, true), { cx: 375, face: 90 });
// a press over the middle block -> that block's centre
assert.deepStrictEqual(D.takeoffBlock(run, 340, 90, true), { cx: 345, face: 90 });
// upside down under the run -> its bottom face
assert.deepStrictEqual(D.takeoffBlock(run, 320, 60, false), { cx: 315, face: 60 });
// in the air over nothing -> no target
assert.strictEqual(D.takeoffBlock(run, 600, 90, true), null);
// the check: a mark centred INDICATOR.lift over a block passes, one over the gap or off-centre fails
const w = { items: run }, mk = (x, y) => ({ id: 460, x, y, props: { 57: String(D.INDICATOR.group) } });
assert.strictEqual(D.targetIssues([mk(375, 90 + D.INDICATOR.lift)], w).length, 0);
assert.strictEqual(D.targetIssues([mk(420, 90 + D.INDICATOR.lift)], w).length, 1);
assert.strictEqual(D.targetIssues([mk(390, 90 + D.INDICATOR.lift)], w).length, 1);
console.log("indicator target: ok");
// every jump has a mark (Evgeni 2026-11-30: "missing indicator before 2 spikes"): a ground jump with no mark is flagged
{ const path = [{ x: 400, mode: "cube", grounded: true, grav: 1 }, { x: 402, mode: "cube", grounded: false, grav: 1, act: "jump", vy: 11 }];
  assert.strictEqual(D.missingMarks([], path).length, 1);
  assert.strictEqual(D.missingMarks([mk(375, 90 + D.INDICATOR.lift)], path).length, 0);
  console.log("missing marks: ok"); }
