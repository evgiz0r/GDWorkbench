// node tests/bandride.js -- tools/bandride.js: a ball on its band's bare floor is a ride, the same ball on blocks is not, the cells
// it names are the ones that put a structure there, and a cube (no band) never rides one
"use strict";
const assert = require("assert"), GD = require("../tools/io.js").GD, B = require("../tools/bandride.js");
const O = (c, r) => ({ id: 1, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} });
const world = cells => GD.makeWorld([O(200, 0), ...cells.map(([c, r]) => O(c, r))], GD.parseLevel("kA4,0,kA6,0;").header);
// 1.5 s along y 195 with the band's floor at 180, or under its roof at 210
const path = (mode, o) => Array.from({ length: 360 }, (_, i) => Object.assign({ x: 600 + i * 1.3, y: 195, mode, mini: false }, o));
const FL = { floorY: 180, ceilY: 450 }, RO = { floorY: -60, ceilY: 210 };
for (const [o, e, row] of [[FL, "band floor", 5], [RO, "band roof", 7]]) {
  const r = B.rides(world([]), path("ball", o)); assert.strictEqual(r.length, 1, e); assert.strictEqual(r[0].e, e);
  const cells = B.cells(r[0]); assert(cells.length >= 14 && cells.every(c => c[1] === row), `${e}: cells on row ${row}`);
  const left = B.rides(world(cells), path("ball", o)).reduce((u, s) => u + s.i1 - s.i0 + 1, 0); assert(left < 30, `${e}: ${left} ticks left on a filled edge`);
  assert.strictEqual(B.rides(world([]), path("cube", o)).length, 0, "a cube has no band");
}
assert.strictEqual(B.rides(world([]), path("ship", { y: 300, floorY: 180, ceilY: 450 })).length, 0, "free flight is no ride");
console.log("bandride: ok");
