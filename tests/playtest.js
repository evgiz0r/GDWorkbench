// node tests/playtest.js : tools/playtest.js without the game (picture times, and telling a person from GD's own start)
"use strict";
const assert = require("assert"), { shotTicks, watcher } = require("../tools/playtest.js");
assert.deepStrictEqual(shotTicks("1:2:0.5", 10000), [240, 360, 480]);
assert.deepStrictEqual(shotTicks("1:2:0.5,2:2.5:0.5", 500), [240, 360, 480]);   // no doubles, nothing past the end
assert.deepStrictEqual(shotTicks("2", 1000), [60, 540]);
assert.deepStrictEqual(shotTicks(undefined, 1000), []);
assert.throws(() => shotTicks("5:4:1", 9999));
const feed = (rows) => { const w = watcher(); return rows.map(r => w(...r)).indexOf(true); };
const quiet = Array.from({ length: 60 }, (_, i) => [i, i < 8 && i > 5 ? 100 : 99999, 500, 500]);
assert.strictEqual(feed(quiet), -1, "GD's start blips are not a person");
assert.strictEqual(feed(quiet.map(r => r[0] === 40 ? [40, 99999, 520, 500] : r)), 40, "a moved mouse is");
assert.strictEqual(feed(quiet.map(r => r[0] >= 40 ? [r[0], 100, 500, 500] : r)), 43, "so is typing");
console.log("ok");
