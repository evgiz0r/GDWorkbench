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
// every palette is a night: the top of its sky stays dark
for (const [k, L] of Object.entries(A.LOOKS)) assert(Math.max(...L.AIR[0]) < 90, k + " has a dark sky at the top");
// motif waves: planned presses, 45-degree walls and D tiles only where it slides, the same piece for the same seed
const w = (seed, x = {}) => SG.make("motifwave", { verify: false, cols: 70, seed, tier: "normal", bpm: 145, ...x }), a = w(3), b = w(3); assert(a.presses.length >= 4 && JSON.stringify(a.map) === JSON.stringify(b.map), "same seed, same wave");
assert.notStrictEqual(JSON.stringify(a.map), JSON.stringify(w(4).map), "another seed, another wave");
console.log(`actdeco: ok (${n.length} objects, ${Object.keys(A.LOOKS).length} looks, ${Object.keys(A.SKINS).length} skins)`);
