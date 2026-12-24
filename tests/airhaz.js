#!/usr/bin/env node
// node tests/airhaz.js -- tools/airhaz.js: a hidden saw in the open is caught, one under a drawing is not, and a ship's walls of hidden saws under
// drawn bands pass (Evgeni 2026-12-24: the turning tower's undrawn saws in its ship and UFO parts).
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), A = require("../tools/airhaz.js"), SC = require("../lib/scene.js");
const O = (id, x, y, props) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: props || {} });
const HID = { 135: "1" }, floor = Array.from({ length: 90 }, (q, i) => O(1, i * 30 + 15, 15));
// a ship that glides on a floor of blocks; the hidden saws hang over it
const ship = extra => { const objects = floor.concat([O(13, 300, 60), O(1, 2600, 400)], extra), s = GD.serializeLevel({ header: GD.DEFAULT_HEADER, objects }); return SC.prepare(s, []); };
const saw = (x, y, s = 0.4) => O(1705, x, y, Object.assign({ 32: String(s) }, HID)), square = (x, y, z, w = 1.5) => O(211, x, y, { 24: String(z), 128: String(w), 129: String(w) });
const one = A.check(ship([saw(1200, 140)])); assert.strictEqual(one.length, 1, "a hidden saw in the open is found"); assert.ok(one[0].fly && Math.abs(one[0].x - 1200) < 2); assert.strictEqual(A.stops(ship([saw(1200, 140)])).length, 1);
assert.strictEqual(A.check(ship([saw(1200, 140), square(1200, 140, 3)])).length, 0, "drawn over: fine");
assert.strictEqual(A.check(ship([saw(1200, 140), square(1200, 140, -3, 9)])).length, 1, "scenery behind it does not make it visible");
assert.strictEqual(A.check(ship([O(1705, 1200, 140, { 32: "0.4" })])).length, 0, "a saw that is drawn is no finding");
assert.strictEqual(A.check(ship([saw(1200, 190), square(1200, 150, 1, 1)])).length, 0, "behind something drawn, as in the smooth walls");
assert.strictEqual(A.check(ship([saw(1200, 400)])).length, 0, "far from the way: nobody meets it");
const row = [0, 1, 2, 3, 4, 5].map(i => saw(1200 + i * 20, 150)); assert.strictEqual(A.check(ship(row)).length, 6, "an undrawn wall"); assert.strictEqual(A.check(ship(row.concat([O(211, 1250, 160, { 24: "-3", 128: "6", 129: "1.2" })]))).length, 0, "a wall whose length is drawn further back can be seen");
console.log("ok airhaz");
