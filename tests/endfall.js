// node tests/endfall.js -- tools/endfall.js: a platform that stops short of GD's end (last object + 35, triggers count) is a FALL;
// islandkit tuckEnd takes what stands past the end out of the way and keeps it on screen; the RGB dream ends on its feet.
const assert = require("assert"), path = require("path");
const { check } = require("../tools/endfall.js"), IK = require("../tools/islandkit.js"), { GD } = require("../tools/io.js");
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props });
const floor = n => Array.from({ length: n }, (_, i) => o(1, 15 + 30 * i, -15)), header = GD.DEFAULT_HEADER || "";
const press = [{ tick: 60, type: "press" }, { tick: 64, type: "release" }];
const pit = [o(1, 15, 300)].concat(Array.from({ length: 60 }, (_, i) => o(8, 3000 + 30 * i, 15)));   // what waits past the edge
assert.deepStrictEqual(check({ objects: floor(40), header }, press).issues, []);
{ const f = check({ objects: floor(80).concat(pit), header }, press).issues; assert(f.length && /^FALL/.test(f[0]), f.join()); }
{ const l = check({ objects: floor(80).concat([o(1007, 60 * 60, 900, { 51: "5" })]), header }, press).issues; assert(l.some(q => /^LONG|^FALL/.test(q)), l.join()); }
{ const t = IK.tuckEnd([o(1, 100, 15), o(211, 900, 15), o(1007, 950, 15), o(211, 990, 15, { 57: "7" })], 500, 600, 9690);
  assert.strictEqual(t.filter(q => q.id === 211).length, 2); assert(!t.some(q => q.id === 1007)); assert(t.every(q => q.x <= 500));
  assert.strictEqual(t.find(q => q.x === 390).props[57], "7.9690"); assert(t.some(q => q.id === 901 && q.x < 0)); }
assert.deepStrictEqual(check(path.join(__dirname, "../levels/lab/gdlm_rgb_real.gdlvl")).issues, []);
console.log("ok endfall");
