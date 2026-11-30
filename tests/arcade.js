// node tests/arcade.js -- GDLM 93's builder (tools/arcade.js, ~15 s): the level builds, clears with no press, lands on its
// beat, keeps quick-trigger runs short and hides its machinery; the tetris planner fills lines.
process.env.GDLM_HEAVY = "off";
const assert = require("assert");
const FX = require("../tools/arcadefx.js");
const p = FX.plan({ cols: 10, rows: 8, pieces: 12, seed: 3 });
assert(p.moves && p.moves.length > 0, "tetris plan has moves");
assert(p.moves.some(m => m.clear.length), "tetris plan clears a line");
const B = require("../tools/arcade.js").build({}), r = B.report;
assert(!r.final.dead, "clears with no press: " + r.final.why);
assert(Math.abs(r.drop.landErrMs) < 60, "lands on beat 176: " + r.drop.landErrMs + " ms");
for (const [k, part] of Object.entries(r.parts)) assert(part.longestRun <= 4, k + ": longest quick run " + part.longestRun);
assert(r.hiddenPortals > 0 && r.cameras > 20, "machinery hidden, camera chain");
// v2 (Evgeni 2026-11-30): words GD can show (none under a same-layer block), the two start signs placed in view, the
// auto moving to the end (no flat floor in the last seconds), the blocks pulsing on the beats
assert.deepStrictEqual(require("../tools/textcover.js").check(B.level), [], "a word under a same-layer block");
assert(r.signs && r.signs.auto.y != null && r.signs.another.y != null, "start signs placed in view: " + JSON.stringify(r.signs));
{ const p = B.path; let last = 0; for (let t = 1; t < p.length; t++) if (Math.abs(p[t].y - p[t - 1].y) > 0.01 || p[t].mode !== p[t - 1].mode) last = t;
  assert(p.length - last < 1.5 * 240, "the auto moves to the end: still for " + ((p.length - last) / 240).toFixed(1) + " s"); }
assert(r.blockPulses > 100, "block pulses on the beats");
console.log("arcade ok");
