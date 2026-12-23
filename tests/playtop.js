// node tests/playtop.js -- a portal under a structure deco piece is found and lifted over it
"use strict";
const assert = require("assert"), P = require("../tools/playtop.js");
const lv = { header: "", objects: [{ id: 12, x: 300, y: 75, props: {} }, { id: 211, x: 290, y: 90, props: { 24: "5", 25: "14" } }, { id: 1293, x: 300, y: 75, props: { 24: "7", 25: "20", 174: "1" } }, { id: 36, x: 900, y: 75, props: {} }] };
assert.strictEqual(P.check(lv).length, 1);
assert.strictEqual(P.fix(lv), 1); assert.deepStrictEqual(P.check(lv), []);
assert.strictEqual(lv.objects[0].props[24], "5"); assert.strictEqual(lv.objects[0].props[25], "15");
// a drawn orb plate over GD's own orb on the same layer (the doll house's 58 plain discs in GD, 2026-12-23) is found; under it (or on a layer below) it is not;
// objects that are never drawn (key 135) cover nothing and are not covered
const orb = (o, d) => ({ header: "", objects: [{ id: 36, x: 300, y: 75, props: { 24: "3", ...o } }, { id: 211, x: 300, y: 75, props: { 32: "1.4", ...d } }] });
assert.strictEqual(P.check(orb({ 25: "60" }, { 24: "3", 25: "716" })).length, 1);
assert.strictEqual(P.check(orb({ 25: "720" }, { 24: "1", 25: "716" })).length, 0);
assert.strictEqual(P.check(orb({ 25: "60", 135: "1" }, { 24: "3", 25: "716" })).length, 0);
assert.strictEqual(P.check(orb({ 25: "60" }, { 24: "3", 25: "716", 135: "1" })).length, 0);
// a room's closed front that a trigger fades out before he comes in, with its trim, is a scene change; the same sheet with no trigger is a cover
const room = t => ({ header: "", objects: [{ id: 36, x: 300, y: 75, props: { 24: "3", 25: "720" } }, { id: 211, x: 300, y: 75, props: { 24: "9", 128: "4", 129: "4", 57: "7" } }, { id: 211, x: 300, y: 75, props: { 24: "9", 128: "0.3", 129: "4", 57: "7" } }, ...t] });
assert.strictEqual(P.check(room([])).length, 1);
assert.strictEqual(P.check(room([{ id: 1007, x: 100, y: 0, props: { 51: "7", 35: "0", 10: "0.1" } }])).length, 0);
console.log("playtop: ok");
