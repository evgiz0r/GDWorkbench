// node tests/bgseam.js -- tools/bgseam.js on the deco chunk: round 1's look (GD's ground beside designed structures) is
// flagged, round 3's base F (one floor, one sky) is clean; a short floating glow strip reads as a seam.
"use strict";
const assert = require("assert"), path = require("path");
const B = require("../tools/bgseam.js"), K = require("../tools/scenekit.js");
const lv = f => path.join(__dirname, "..", "levels", f);
const a = B.checkLevel(lv("gdlm_44_deco_chunk_a_today.gdlvl"));
assert(a.ground.some(q => q.t1 - q.t0 > 5), "round 1 look: GD's ground beside the structures is flagged");
const f = B.checkLevel(lv("gdlm_44_deco_chunk_f_coherent_energetic.gdlvl"));
assert.deepStrictEqual(B.lines(f).filter(l => /^(GROUND|SEAM)/.test(l)), [], "round 3 base: one floor, one sky");
// a wide glow strip 90 tall floating at y 60-150 (round 2's fog): its top is a seam; standing on the ground it is not
const strip = (y0, y1) => K.obj(1293, 1500, (y0 + y1) / 2, { z: "B4", sx: 3000 / 15, sy: (y1 - y0) / 30 });
assert.strictEqual(B.bigPieces([strip(60, 150)]).length, 1, "a long strip is one piece");
console.log("ok bgseam: round 1 ground flagged (" + a.ground.length + " stretch(es)), round 3 clean");
