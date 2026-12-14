// node tests/joinroom.js -- a ball / spider leaving on the roof keeps its roof to the gate, but the carried roof climbs
// with the join's floor ramp so the player always has 3 rows (g163: Hellgate v12's dead join at block 587, spider -> ufo).
const assert = require("assert");
const TB = require("../tools/typebuild.js");
const W = 10, T = [];
for (let c = 0; c < W; c++) { T.push({ t: "#", c, r: 0 }); for (let r = 5; r < 9; r++) T.push({ t: "#", c, r }); }
const N = []; for (let c = 0; c < 10; c++) for (let r = 0; r < 5; r++) N.push({ t: "#", c, r });
const j = TB.joinPad({ T, w: W, h: 14, mode: "spider" }, { T: N, w: 10, h: 14, mode: "ufo" }, 0, null, 0, 4, "hard");
const solid = new Set(j.tiles.filter(q => "#/\\".includes(q.t)).map(q => q.c + "," + q.r));
for (let c = 0; c < j.portalAt; c++) {
  let f = 0; while (solid.has(c + "," + f)) f++;          // floor top
  let r = f; while (r < 14 && !solid.has(c + "," + r)) r++;   // first roof cell above
  assert(r - f >= 3, `column ${c}: only ${r - f} rows between the floor and the carried roof`);
}
console.log("joinroom ok: " + j.portalAt + " columns, 3+ rows under the carried roof");
