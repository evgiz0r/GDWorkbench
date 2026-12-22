// node tests/thin.js -- tools/thin.js: deco never in view is culled, deco in view / grouped kept, block insides nothing reaches
// are hollowed (a block with an open side is kept), and the route ends the same
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), TH = require("../tools/thin.js");
const O = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props });
const objs = [];
for (let c = 20; c < 26; c++) for (let r = 0; r < 4; r++) objs.push(O(1, c * 30 + 15, r * 30 + 15));   // a 6 x 4 block on the ground
objs.push(O(1, 60 * 30 + 15, 15));                                                                       // a lone block far ahead
const seen = O(211, 22 * 30, 200), far = O(211, 40 * 30, 4000), grouped = O(211, 40 * 30, 4100, { 57: "77" });
objs.push(seen, far, grouped);
const level = { header: "kS38,1_0_2_0_3_0,kA39,1", objects: objs }, R = { level };
const events = [{ tick: 400, type: "press" }, { tick: 412, type: "release" }];
const t = TH.thin(R, events);
const has = q => R.level.objects.includes(q);
assert(has(seen), "deco in view kept"); assert(!has(far), "deco never in view culled"); assert(has(grouped), "grouped deco kept");
// the 6 x 4 block: columns 21-24 of rows 0-2 have solid neighbours all round (GD's ground under row 0) -> 12 hollowed; the top row and the ends stay
assert.strictEqual(t.hollowed, 12, "hollowed " + t.hollowed);
assert(R.level.objects.some(q => q.id === 1 && q.y === 105 && q.x === 21 * 30 + 15), "the top row stays");
assert(R.level.objects.some(q => q.id === 1 && q.x === 60 * 30 + 15), "a lone block stays");
assert(TH.hollow({ objects: [O(1, 15, 15, { 57: "3" })] }).size === 0);
console.log("thin: ok (" + t.note + ")");
