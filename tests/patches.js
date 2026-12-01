// tests/patches.js -- tools/patches.js counts what the fixers added, per section. Usage: node tests/patches.js
"use strict";
const assert = require("assert"), PT = require("../tools/patches.js");
const info = [{ seed: 11, type: "a", from: 0, to: 40 }, { seed: 22, type: "b", from: 40, to: 90 }];
const before = { sectionsInfo: info, objects: ["// c", ["block", 5, 1], ["spike", 10, 2], ["block", 50, 1]] };
const after = { sectionsInfo: info, objects: ["// c", ["block", 5, 1], ["block", 50, 1], ["block", 51, 1], ["block", 52, 2], ["spike", 30, 1, {}], ["slope", 60, 0]] };
const s = PT.summary(before, after);
assert.strictEqual(s.blocks, 3); assert.strictEqual(s.hazards, 1); assert.strictEqual(s.removed, 1);
assert.deepStrictEqual(s.bySection.map(q => [q.blocks, q.hazards]), [[0, 1], [3, 0]]);
assert.ok(/patched blocks: 3/.test(PT.line(s)));
// the same block twice counts twice (a multiset)
assert.strictEqual(PT.summary({ objects: [["block", 1, 1]] }, { objects: [["block", 1, 1], ["block", 1, 1]] }).blocks, 1);
console.log("patches: ok");
