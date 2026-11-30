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
// lavafall: cracks stay inside the rock cells; falls never cross the route's band
const LF = require("../tools/lavafall.js");
const rock = []; for (let c = 0; c < 40; c++) for (let r = -4; r < 0; r++) rock.push({ x: c * 30 + 15, y: r * 30 + 15 });
const cr = LF.cracks(rock, { ch: { core: 1, glow: 2 }, seed: 3 });
assert(cr.objects.length > 0 && cr.objects.every(o => o.y < 5 && o.props[24] === "5"), "cracks inside the rock");
const fl = LF.falls({ route, cells: rock, ch: { lava: 1, hot: 2, splash: 3, core: 4 }, group: 4980, endX: 1200 });
for (const f of fl.falls) assert(f.yBot >= 15 + 60 - 0.1 || f.yTop <= 15 - 60, "a fall across the player's band");
console.log("ok lavafall:", cr.objects.length, "crack pieces,", fl.falls.length, "falls,", fl.streams.length, "streams");
// fountains stay under the roof: a 5-row corridor over the rock gets jets that end 2+ blocks under it
const roof = rock.concat(rock.map(b => ({ x: b.x, y: b.y + 330 })));
const fo = LF.fountains({ route, cells: roof, ch: { dark: 1, hot: 2 }, group: 4984, endX: 1200 });
for (const f of fo.fountains) assert(f.yt <= 210 - 60, "a fountain into the roof at x " + f.x);
console.log("ok fountains:", fo.fountains.length, "under the roof");
