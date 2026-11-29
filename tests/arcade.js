// node tests/arcade.js -- GDLM 93's builder (tools/arcade.js, ~15 s): the level builds, clears with no press, lands on its
// beat, keeps quick-trigger runs short and hides its machinery; the tetris planner fills lines.
process.env.GDLM_HEAVY = "off";
const assert = require("assert");
const FX = require("../tools/arcadefx.js");
const p = FX.plan({ cols: 10, rows: 8, pieces: 12, seed: 3 });
assert(p.moves && p.moves.length > 0, "tetris plan has moves");
assert(p.moves.some(m => m.clear.length), "tetris plan clears a line");
const r = require("../tools/arcade.js").build({}).report;
assert(!r.final.dead, "clears with no press: " + r.final.why);
assert(Math.abs(r.drop.landErrMs) < 60, "lands on beat 176: " + r.drop.landErrMs + " ms");
for (const [k, part] of Object.entries(r.parts)) assert(part.longestRun <= 4, k + ": longest quick run " + part.longestRun);
assert(r.hiddenPortals > 0 && r.cameras > 20, "machinery hidden, camera chain");
console.log("arcade ok");
