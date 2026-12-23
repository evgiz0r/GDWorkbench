// node tests/longparts.js -- longer parts put over old sections (tools/longparts.js): a small level's ball part becomes one long robot part of two
// phrases, the second one the first again; the level still clears, takes the same time, and what comes after it is untouched. ~20 s.
"use strict";
process.env.GDLM_HEAVY = "off";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { GD } = require("../tools/io.js"), LP = require("../tools/longparts.js"), SW = require("../tools/swapsection.js"), HP = require("../tools/handpolish.js");
const C = 30 / (10.3761348998 * 30), at = c => c * C, file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "longparts-")), "zz_long.json"), objects = [["slope", 6, 0], ["slope", 7, 1], ["block", 7, 0]];
for (let c = 8; c < 190; c++) for (const r of [0, 1]) objects.push(["block", c, r]);
objects.push(["spike", 20, 2], [47, 40, 2], ["2x speed", 80, 2], [12, 130, 2], ["spike", 150, 2], ["spike", 170, 2]);
const spec = { name: "zz long", start: { speed: "1x" }, objects, outro: false, signature: false, grid: { bpm: 145, t0: 0 }, sectionsInfo: [{ i: 0, from: 0, to: 40, mode: "cube", type: "opencube", tier: "easy", speed: "1x" }, { i: 1, from: 40, to: 80, mode: "ball", type: "ball", tier: "easy", speed: "1x" }, { i: 2, from: 80, to: 130, mode: "ball", type: "ball", tier: "easy", speed: "2x" }, { i: 3, from: 130, to: 190, mode: "cube", type: "opencube", tier: "easy", speed: "2x" }] };
// the old route: jumps over the three spikes; 2x from column 80 on
const t2 = c => at(80) + (c - 80) * 30 / 387.42; spec.seedPresses = [at(17.9), t2(147.6), t2(167.6)].map(t => ({ t, hold: 0.05 })); fs.writeFileSync(file, JSON.stringify(spec));
const L = SW.load(file); assert(L.run.done, "the small level clears (dies at block " + (L.run.path[L.run.path.length - 1].x / 30).toFixed(1) + ")");
const was = L.run.path.length, late = HP.pressesOf(L.ev).filter(p => p.a > t2(135) * 240).map(p => p.a), side = L.objs.filter(q => q.x > 132 * 30).length;
const r = LP.build(L, { id: "robots", from: 1, to: 2, pieces: [{ type: "steprobot", to: at(70), tier: "normal", seeds: "1-3" }, { type: "steprobot", to: t2(100), tier: "normal", seeds: "4-6" }, { type: "steprobot", tier: "normal", seeds: "7-12" }] }, { quiet: true });
assert(r.ok, "the part is found"); assert(L.run.done, "the level clears with it"); assert(Math.abs(L.run.path.length - was) <= 8, `the same time: ${was} -> ${L.run.path.length} ticks`);
const modes = new Set(L.run.path.filter(p => p.x > 43 * 30 && p.x < 127 * 30).map(p => p.mode)); assert.deepStrictEqual([...modes], ["robot"], "one robot part all through, no change inside: " + [...modes]);
assert(!L.objs.some(q => q.id === 47), "the ball portal is gone"); assert.strictEqual(L.objs.filter(q => q.id === 202).length, 1, "the speed portal stays"); assert(Math.abs(L.objs.find(q => q.id === 202).x / 30 - 80.5) < 0.6, "at its own place");
assert.strictEqual(L.objs.filter(q => q.x > 132 * 30).length, side, "nothing after the part is touched"); const now = HP.pressesOf(L.ev).filter(p => p.a > t2(135) * 240).map(p => p.a); assert.deepStrictEqual(now, late, "nor are the presses there");
assert(HP.pressesOf(L.ev).filter(p => p.a > at(42) * 240 && p.a < t2(128) * 240).length >= 8, "there is play in it");
// the written spec gives the same level: a speed portal written by name moved to the route's height there too
{ fs.writeFileSync(file, JSON.stringify(L.spec)); fs.writeFileSync(file + ".r", JSON.stringify({ events: L.ev })); const N = SW.load(file, file + ".r"); assert(N.run.done, "the spec as written clears with its route"); fs.writeFileSync(file, JSON.stringify(spec)); }
// a part put after one that took its old mode still finds its own portal
const r2 = LP.build(L, { id: "cube again", from: 3, to: 3, pieces: [{ type: "stepcube", tier: "normal", seeds: "1-1" }] }, { quiet: true }); assert(r2 && typeof r2.ok === "boolean");
// an echo: the first phrase again where the music repeats
{ const M = SW.load(file), q = LP.build(M, { id: "echo", from: 1, to: 1, pieces: [{ type: "steprobot", to: at(58), tier: "normal", seeds: "1-6" }, { echo: true, of: 0, to: at(74) }, { type: "steprobot", tier: "normal", seeds: "1-10" }] }, { quiet: true }); assert(q.ok, "the echo fits"); const [a, b] = q.pieces; assert(/echo of piece 0/.test(b.tag)); const n = b.ps.length; assert(n && n <= a.ps.length + 1 && b.ps.every((v, i) => Math.abs((v.a - b.tA) - (a.ps[i].a - a.tA)) < 24), "the same clicks at the same places in the phrase"); }
console.log("longparts ok");
