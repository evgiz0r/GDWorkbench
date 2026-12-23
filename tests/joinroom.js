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
// THE MOUTH STAYS IN THE FLYER'S BAND (Hellgate's full song at 124 s, 2026-12-22: a smooth ship, its walls free objects, left at row 7
// with its band's floor at row 6; the map read open down to the ground, so the join's mouth went to rows 4-6: dead for every wave seed)
{ const S = []; for (let r = 11; r < 17; r++) S.push({ t: "#", c: 15, r });   // open but for the roof in the last column
  const V = []; for (let c = 0; c < 10; c++) { for (const r of [0, 1, 11, 12]) V.push({ t: "#", c, r }); } V.push({ t: "\\", c: 0, r: 2 });
  const ship = { T: S, w: 16, h: 17, mode: "ship", flyRow: 7 }, wave = { T: V, w: 10, h: 13, mode: "wave" };
  const jj = TB.joinPad(ship, wave, 0, null, 0, null, "normal"), at = new Set(jj.tiles.filter(q => "#/\\r7".includes(q.t)).map(q => q.c + "," + q.r));
  for (let c = 0; c < jj.portalAt; c++) assert(!at.has(c + ",7") && (!at.has(c + ",6") || !at.has(c + ",8")), `column ${c}: the ship's own row 7 is closed`);
  const old = TB.joinPad({ ...ship, flyRow: undefined }, wave, 0, null, 0, null, "normal");
  assert(old.tiles.some(q => q.r === 7 && "#7".includes(q.t)), "the case no longer shows the fault without flyRow"); }
console.log("joinroom ok: a flying exit's row stays open to the portal");
