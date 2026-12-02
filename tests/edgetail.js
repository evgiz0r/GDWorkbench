// node tests/edgetail.js -- tools/edgetail.js gaps(): head, tail and the longest inner gap (a hold counts as input)
"use strict";
const assert = require("assert"), { gaps } = require("../tools/edgetail.js");
const g = gaps([5, [10, 14], 30], 40, 10);
assert.strictEqual(g.head, 0.5); assert.strictEqual(g.tail, 1); assert.strictEqual(g.gap, 1.6); assert.strictEqual(g.n, 3);
const e = gaps([], 40, 10); assert.strictEqual(e.head, 4); assert.strictEqual(e.n, 0);
console.log("edgetail ok");
