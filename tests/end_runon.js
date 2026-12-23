// node tests/end_runon.js   -- the ground under the end sign comes from the level being built, not from the build before it (~5 s)
// tools/make.js ownRun: after section 8 of Hellgate 1:34 was swapped, the first build put the run-on on the roof, where the OLD level's
// ball had ended, and only the second one put it under the player (2026-12-23). Here the same level (same name, so the same saved
// route of the last build on disk) is built from a spec that ends upside down and from one that ends on the floor.
"use strict";
const M = require("../tools/make.js");
let bad = 0; const ok = (c, what) => { console.log((c ? "ok   " : "FAIL ") + what); if (!c) bad++; };
// The name is a committed level's, so a build has a last build's route to be misled by.
// a cube on a floor at row 5, a jump over a spike; ud: a gravity portal and a roof at row 10 before the spike, so it ends upside down
const row = (r, c0, c1) => Array.from({ length: c1 - c0 }, (_, i) => ["block", c0 + i, r]);
const spec = ud => ({ name: "GDLM 110 hellgate 90", song: 0, signature: {}, spawn: 6,
  objects: [...row(5, 0, 60), ...(ud ? [["upside down", 20, 6], ...row(10, 18, 60)] : []), ["spike", 50, ud ? 9 : 6, ud ? { rot: 180 } : {}]],
  seedPresses: [{ x: 48.3 * 30 }] });
function endRow(s) {
  const say = []; const l = console.log; console.log = (...a) => say.push(a.join(" ")); let b;
  try { b = M.build(s, "end_runon"); } finally { console.log = l; }
  const m = say.join("\n").match(/run-on to x \d+ on \d+ blocks \((floor|roof), (\w+)\)/); return m ? m[1] : say.filter(x => /signature/.test(x)).join(" ").trim().slice(0, 160); }
ok(endRow(spec(true)) === "roof", "a play that ends upside down runs on under a roof (" + endRow(spec(true)) + ")");
ok(endRow(spec(false)) === "floor", "one that ends on the floor runs on over a floor (" + endRow(spec(false)) + ")");
process.exit(bad ? 1 : 0);
