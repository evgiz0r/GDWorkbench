// node tests/widesplit.js -- tools/widesplit.js cuts wide 211 squares into pieces <= 150 units that cover the same area
"use strict";
const assert = require("assert"), W = require("../tools/widesplit.js");
const sq = (x, y, sx, sy, ex = {}) => ({ id: 211, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 21: "5", 24: "3", 128: String(sx), 129: String(sy) }, ex) });
const lv = { objects: [sq(300, 300, 20, 1), sq(0, 0, 2, 2), sq(900, 90, 1, 12, { 57: "7" }), { id: 1346, x: 10, y: 10, props: { 51: "7" } }, Object.assign(sq(600, 600, 10, 0.5), { rot: 90 })] };
const c = W.check(lv);
assert.strictEqual(c.wide.length, 3); assert.strictEqual(c.skipped, 1);
W.split(lv);
const pieces = lv.objects.filter(o => o.id === 211);
for (const o of pieces) { if (o.props[57] === "7") continue; assert(30 * Math.abs(+o.props[128]) <= 150.5 && 30 * Math.abs(+o.props[129]) <= 150.5, "piece too wide"); }
const area = o => 900 * Math.abs(+(o.props[128] || 1) * +(o.props[129] || 1));
const near = (cx, cy) => pieces.filter(o => o.props[57] !== "7" && Math.hypot(o.x - cx, o.y - cy) < 260);
assert(Math.abs(near(300, 300).reduce((a, o) => a + area(o), 0) - 900 * 20) < 1, "area kept");
assert(pieces.some(o => o.props[57] === "7" && +o.props[129] === 12), "a turned group's square stays whole");
const rot = pieces.filter(o => Math.hypot(o.x - 600, o.y - 600) < 200);
assert(rot.length >= 2 && rot.every(o => Math.abs(o.x - 600) < 1), "a square turned 90 degrees is cut along its own axis (pieces stacked in y)");
const sky = { objects: [sq(0, 0, 200, 1, W.WHOLE), sq(0, 90, 200, 1)] };
assert.strictEqual(W.check(sky).skipped, 1); W.split(sky);
assert.strictEqual(sky.objects.filter(o => o.y === 0).length, 1, "a square marked whole stays whole"); assert(sky.objects.length > 30);
console.log("widesplit ok");
