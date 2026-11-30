// node tests/emptyview.js -- tools/emptyview.js finds bare-sky views and tools/bgfill.js fills them
"use strict";
process.env.GDLM_HEAVY = "off";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const EV = require("../tools/emptyview.js"), BF = require("../tools/bgfill.js");
// round 1's A ends in an empty run-out (2+ s of bare sky)
const a = path.join(ROOT, "levels/gdlm_44_deco_chunk_a_today.gdlvl");
if (fs.existsSync(a)) { const r = EV.check(a); assert(r.runs.some(q => q.t1 - q.t0 >= 1.5), "A's empty run-out found"); console.log("ok emptyview: A has", r.runs.length, "empty stretches"); }
// bgfill: a flat floor and a route along it -> towers; a view full of blocks -> none
const route = []; for (let k = 0; k < 2400; k++) route.push({ x: k * 311.58 / 240, y: 15 });
const flat = []; for (let c = 0; c < 110; c++) flat.push({ id: 1, x: c * 30 + 15, y: -15 });
const r1 = BF.fill({ route, objects: flat, ch: { body: 1, edge: 2, win: 3 }, endX: 3000 });
assert(r1.towers.length >= 3, "towers in an empty field: " + r1.towers.length);
assert(r1.towers.every(t => t.x <= 3000), "no tower past endX");
assert(r1.objects.every(o => +o.props[24] === 1), "towers on B2");
const full = flat.slice(); for (let c = -20; c < 110; c++) for (let r = 0; r < 14; r += 3) full.push({ id: 1, x: c * 30 + 15, y: r * 30 + 15 });
const r2 = BF.fill({ route, objects: full, ch: { body: 1, edge: 2, win: 3 }, endX: 3000 });
assert.strictEqual(r2.towers.length, 0, "no tower in a full view");
console.log("ok bgfill:", r1.towers.length, "towers in an empty field, none in a full one");
