// node tests/playtop.js -- a portal under a structure deco piece is found and lifted over it
"use strict";
const assert = require("assert"), P = require("../tools/playtop.js");
const lv = { header: "", objects: [{ id: 12, x: 300, y: 75, props: {} }, { id: 211, x: 290, y: 90, props: { 24: "5", 25: "14" } }, { id: 1293, x: 300, y: 75, props: { 24: "7", 25: "20", 174: "1" } }, { id: 36, x: 900, y: 75, props: {} }] };
assert.strictEqual(P.check(lv).length, 1);
assert.strictEqual(P.fix(lv), 1); assert.deepStrictEqual(P.check(lv), []);
assert.strictEqual(lv.objects[0].props[24], "5"); assert.strictEqual(lv.objects[0].props[25], "15");
console.log("playtop: ok");
