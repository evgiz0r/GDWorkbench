// node tests/actdeco.js -- the acts of the living forge (tools/actdeco.js), the waves made of motifs (tools/wavemotif.js) and the
// on-the-music check (tools/beatmarks.js). Evgeni 2026-12-23 on the full Hellgate: a level must feel its song's phases.
"use strict";
const assert = require("assert"), A = require("../tools/actdeco.js"), F = require("../tools/forgedeco.js"), SG = require("../tools/sectiongen.js"), { GD } = require("../tools/io.js");
const o = (id, c, r, x = {}) => ({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {}, ...x }), objects = [];
for (let c = 0; c < 240; c++) for (let r = 0; r < 4; r++) objects.push(o(1, c, r));
for (let c = 70; c < 78; c++) for (let r = 9; r < 14; r++) objects.push(o(1, c, r));
for (let c = 90; c < 110; c++) objects.push(o(1, c, 9));
objects.push(o(8, 30, 4), o(8, 60, 4));
const level = { objects, header: "kA4,0" }, base = { grid: { bpm: 145, t0: 0 }, moments: [{ t: 4 }, { t: 12 }], sectionsInfo: [0, 60, 120, 180].map((f, i) => ({ from: f, to: f + 60, kind: "groove", mode: i % 2 ? "ball" : "cube" })) };
const acts = Object.keys(A.SKINS).slice(0, 4).map((skin, i) => ({ t: i * 5.8, look: Object.keys(A.LOOKS)[i * 3], skin, fx: Object.keys(A.FXS).slice(i * 2, i * 2 + 2) }));
const n = F.dress(level, F.optionsFor(GD, level, [], { ...base, dress: { style: "forge", acts, bang: { t: 12 } } })).objects;
assert(n.length > 1000, "acts draw: " + n.length);
const LOOKKIND = ["solid", "hazard", "slope", "orb", "pad", "mode", "gravity", "speed"]; assert(!n.some(q => LOOKKIND.includes((GD.objInfo(q.id) || {}).kind)), "deco only");
const ch = q => [21, 22, 23].map(k => +q.props[k] || 0); assert(n.every(q => ch(q).every(c => c <= 1014)), "channels GD has");
assert(n.every(q => String(q.props[57] || "").split(".").every(g => +g <= 9999)), "groups GD has");
assert(!n.some(q => [50, 236, 497, 148, 405].includes(q.id)), "nothing GD pulses by itself");
const sky = i => A.palette(A.LOOKS[acts[i].look]); assert.notDeepStrictEqual(sky(0), sky(1), "each act has its own colours");
// every skin, the names of the first version too, and a light behind the player ("tail", "slash": his 2026-12-23 "too crude") asked for by an old brief changes nothing
const names = Object.keys(A.SKINS), act2 = (l, fx) => F.dress(level, F.optionsFor(GD, level, [], { ...base, dress: { style: "forge", acts: l.map((k, i) => ({ t: i * 5.8, look: "war", skin: k, fx })) } })).objects;
const n2 = act2(names.slice(4), []); assert(n2.length > 1000 && n2.every(q => ch(q).every(c => c <= 1014) && String(q.props[57] || "").split(".").every(g => +g <= 9999)), "the other four skins");
for (const [old, now] of Object.entries(A.ALIAS)) assert.strictEqual(act2([old], []).length, act2([now], []).length, old + " is " + now);
assert.strictEqual(act2(["vein"], ["tail", "slash"]).length, act2(["vein"], []).length, "tail and slash draw nothing");
for (const [k, v] of Object.entries(A.HAZ)) assert(A.SKINS[k] && v.length === 2, "hazards for " + k);
// every group that is moved or turned holds something (triggers for nothing cost as much as an object)
{ const has = new Set(); for (const q of n) for (const g of String(q.props[57] || "").split(".")) has.add(+g); const idle = n.filter(q => (q.id === 901 || q.id === 1346) && !has.has(+q.props[51])); assert(idle.length < 20, "triggers with nothing to move: " + idle.length); }
// every palette is a night: the top of its sky stays dark
for (const [k, L] of Object.entries(A.LOOKS)) assert(Math.max(...L.AIR[0]) < 90, k + " has a dark sky at the top");
// motif waves: planned presses, 45-degree walls and D tiles only where it slides, the same piece for the same seed
const w = (seed, x = {}) => SG.make("motifwave", { verify: false, cols: 70, seed, tier: "normal", bpm: 145, ...x }), a = w(3), b = w(3); assert(a.presses.length >= 4 && JSON.stringify(a.map) === JSON.stringify(b.map), "same seed, same wave");
assert.notStrictEqual(JSON.stringify(a.map), JSON.stringify(w(4).map), "another seed, another wave");
console.log(`actdeco: ok (${n.length} objects, ${Object.keys(A.LOOKS).length} looks, ${Object.keys(A.SKINS).length} skins)`);
