// node tests/slopespike.js -- a spike square on a slope is flagged, one on a block or turned to the slope is not; sectiongen leaves none
const S = require("../tools/slopespike.js"), SG = require("../tools/sectiongen.js"), assert = require("assert");
const r = S.onSlope({ objects: [{ id: 1338, x: 105, y: 15 }, { id: 8, x: 105, y: 45 }, { id: 8, x: 165, y: 45 }, { id: 1, x: 165, y: 15 }, { id: 8, x: 105, y: 45, rot: 45 }] });
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].x, 105);
for (const t of ["staircase", "my-mwz1637w", "my-mwz1s7po"]) { const m = SG.make(t, { cols: 40, seed: 5, tier: "hard" }).map, H = m.length;
  for (let q = 1; q < H; q++) for (let c = 0; c < m[0].length; c++) assert.ok(!(m[H - 1 - q][c] === "^" && "/\\".includes(m[H - q][c])), `${t}: spike on a slope at ${c},${q}`); }
console.log("ok: spike on slope flagged; generators leave none");
