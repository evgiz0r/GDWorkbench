// node tests/intentcheck.js -- tools/intentcheck.js's mechanical checks on a tiny built scene (no files, no pictures):
// a flat auto run, group 5 = a deco block that rides ahead in view and moves, group 6 = a block sitting on the player's line,
// group 7 = a block far above the view.
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), IC = require("../tools/intentcheck.js");
const objs = ["1,1,2,15,3,-15"];                                   // a floor block at the start
for (let x = 45; x < 3000; x += 30) objs.push(`1,1,2,${x},3,-15`);   // floor
objs.push("1,211,2,300,3,90,57,5");                                  // g5: deco 3 blocks up, near the start
objs.push("1,901,2,60,3,200,51,5,28,1500,29,0,10,6");                // move g5 along with the player for 6 s
objs.push("1,211,2,600,3,15,57,6");                                  // g6: deco right on the player's line
objs.push("1,211,2,900,3,2000,57,7");                                // g7: deco far above
const level = GD.parseLevel("kA4,0;" + objs.join(";") + ";");
const w = GD.makeWorld(level.objects, level.header), P = GD.run(w, []).path;
const r = IC.check({ level, path: P }, [
  { id: "seen", check: "visible", groups: [5], t0: 0.5, t1: 4 },
  { id: "two", check: "visible", groups: [5, 7], t0: 0.5, t1: 4, min: 2 },
  { id: "clearA", check: "clear", groups: [5], t0: 0, t1: 4 },
  { id: "clearB", check: "clear", groups: [6] },
  { id: "moves", check: "moves", groups: [5], t0: 0.5, t1: 4, units: 300 },
  { id: "still", check: "moves", groups: [6], units: 30 },
  { id: "hid", check: "hidden", groups: [7] },
  { id: "none", check: "visible", groups: [99] },
  { id: "pic", check: "vision", say: "x" },
]);
const by = Object.fromEntries(r.map(x => [x.id, x]));
assert(by.seen.pass, "g5 in view: " + by.seen.got); assert(!by.two.pass, "g7 never in view: " + by.two.got);
assert(by.clearA.pass, by.clearA.got); assert(!by.clearB.pass, by.clearB.got);
assert(by.moves.pass, by.moves.got); assert(!by.still.pass, by.still.got);
assert(by.hid.pass, by.hid.got); assert(!by.none.pass && /no objects/.test(by.none.why)); assert(by.pic.pending);
const rv = IC.parseReview("three | PASS | all three on screen\n- dark | miss | they are bright red\nvibe | MISS | too slow");
assert(rv.three.pass && !rv.dark.pass && !rv.vibe.pass);
console.log("ok: intentcheck " + r.map(x => x.id + (x.pending ? "…" : x.pass ? "+" : "-")).join(" "));
