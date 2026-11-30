// node tests/tophug.js -- tools/tophug.js: a flying stretch riding its roof is flagged, one using its band is not; on maps the roof
// rider scores a penalty, a spread route none
"use strict";
const assert = require("assert"), TH = require("../tools/tophug.js");
const run = f => Array.from({ length: 240 * 4 }, (_, k) => ({ mode: "ship", floorY: 0, ceilY: 300, y: f(k / 240) }));
const top = TH.hugOfPath(run(() => 270)), wide = TH.hugOfPath(run(t => 150 + 120 * Math.sin(t * 3)));
assert.ok(top.stretches[0].why && top.flyTop > 0.9, "a ship at the roof is flagged");
assert.ok(!wide.stretches[0].why && wide.flyTop < 0.4, "a ship over its band is fine");
const map = Array(10).fill(".".repeat(60));
const roof = Array.from({ length: 60 }, (_, c) => [c, 8.5]), spread = Array.from({ length: 60 }, (_, c) => [c, 4.5 + 4 * Math.sin(c / 5)]);
assert.ok(TH.hugOfMap(map, roof, "ship").penalty >= 80, "roof rider scored down");
assert.strictEqual(TH.hugOfMap(map, spread, "ship").penalty, 0, "a spread route is not");
assert.strictEqual(TH.hugOfMap(map, roof, "cube").penalty, 0, "ground modes are not judged");
console.log("ok: tophug");
