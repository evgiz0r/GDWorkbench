// node tests/decoair.js -- tools/decoair.js finds and cuts a one-block design strip hanging over air; dressblock.js clips copies
"use strict";
const assert = require("assert"), D = require("../tools/decoair.js"), DB = require("../tools/dressblock.js");
const blk = (c, r) => ({ id: 1, x: c * 30 + 15, y: r * 30 + 15, rot: 0, props: { 21: "601" } });
const strip = { id: 211, x: 315, y: 90, rot: 0, props: { 21: "713", 24: "5", 128: "1", 129: "4" } };   // rows 1-4 over column 10
const level = { header: "", objects: [blk(10, 1), blk(10, 2), strip] };
const hits = D.over(level, null);
assert.strictEqual(hits.length, 1, "the strip is over air"); assert.strictEqual(hits[0].cells.length, 2, "rows 3 and 4 are air");
const r = D.fix(level, null, { narrow: true });
assert.strictEqual(r.cut, 1); assert.strictEqual(strip.y, 60); assert.strictEqual(strip.props[129], "2");
assert.strictEqual(D.over(level, null).length, 0, "nothing over air after the fix");
const c = DB.clip({ id: 211, x: 810, y: 810, props: { 21: "713", 128: "1", 129: "4.01" } }, 810, 765);
assert.strictEqual(c.props[129], "1"); assert.strictEqual(c.y, 765);
assert.strictEqual(DB.clip({ id: 211, x: 810, y: 900, props: {} }, 810, 765), null, "a piece off the cell is dropped");
console.log("decoair ok");
