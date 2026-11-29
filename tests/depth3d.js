// node tests/depth3d.js -- the 3D-on-a-table recipe's rules (tools/depth3d.js, DEPTH3D.md) catch what they should
"use strict";
const assert = require("assert"), D3 = require("../tools/depth3d.js"), FX = require("../tools/effects.js");
const xOfT = t => t * 311.58, tOfX = x => x / 311.58;
const spike = t => ({ id: 8, x: xOfT(t), y: 15, rot: 0, props: {} });
const base = { t: [1.7, 8.2], path: [[1.2, 20, 55], [8.2, 860, 55]], follow: 0.75, table: { Lu: 900, Lv: 110, x: -185, y: 50 }, xOfT, tOfX };
const fails = o => D3.check(D3.station(Object.assign({}, base, o))).filter(n => n.level === "FAIL").map(n => n.what.slice(0, 7));
assert.deepStrictEqual(fails({ objects: [spike(2)] }), [], "the lab's first station is fine");
assert.ok(fails({ path: [[0.1, 20, 100], [7.1, 120, 15]] }).includes("rule 2:"), "a steep leg away from you");
assert.ok(fails({ table: { Lu: 360, Lv: 110, x: -185, y: 180 } }).includes("rule 3:"), "the cube out of view");
assert.ok(fails({ path: [[0.1, 20, 55], [7.1, 120, 55]], objects: [spike(2)] }).includes("rule 4:"), "too slow: a hop in place");
assert.ok(fails({ path: [[0.1, 20, 30], [2.2, 120, 30], [7.1, 300, 80]], objects: [spike(2)] }).includes("rule 5:"), "a turn by a spike");
assert.ok(fails({ path: [[1.2, 20, 55], [8.2, 950, 55]] }).includes("rule 6:"), "the path off the table");
// built: stand-ins for the spike, a locked cover, the cube's locks and moves
const path = []; for (let i = 0; i < 2400; i++) path.push({ x: xOfT(i / 240), y: 15 });
const ctx = FX.context({ path, group0: 4101, ch0: 600 }), out = D3.build(D3.station(Object.assign({}, base, { objects: [spike(2)] })), ctx);
assert.ok(out.filter(o => o.id === 901).length >= 5 && out.filter(o => o.id === 1612).length === 1 && out.length > 100);
console.log("depth3d: ok");
