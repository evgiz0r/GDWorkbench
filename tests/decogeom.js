// node tests/decogeom.js -- tools/decogeom.js finds the structure-deco geometry faults, and the deco pass no longer makes them
"use strict";
const assert = require("assert"), G = require("../tools/decogeom.js"), SD = require("../tools/structdesign.js"), K = require("../tools/scenekit.js");
const B = (c, r) => ({ id: 1, x: 15 + 30 * c, y: 15 + 30 * r, rot: 0, props: {} });
const C = { base: 700, inner: 701, line: 702, hi: 703, glow: 704, lo: 705, shadow: 706, mid: 707 };
// a floor row with a step block meeting it only at a corner (up-right): its 3D used to sweep into the step
const blocks = [B(0, 0), B(1, 0), B(2, 0), B(3, 1)];
const d = SD.dress(blocks, Object.keys(SD.DESIGNS)[0], C, { effects: ["long depth"] });
assert.strictEqual(G.check({ objects: blocks.concat(d) }).counts.MERGE3D || 0, 0, "dress leaves no 3D face in a neighbour");
// the same faces, unfiltered, are caught
const raw = [K.obj(211, 15 + 30 * 3 - 4, 15 + 30 * 1 - 4, { z: "B1", sx: 1, sy: 1, hsv: "0a1a0.5a0a0", ch: 700 })];
assert.ok(G.check({ objects: blocks.concat(raw) }).counts.MERGE3D >= 1, "a face swept into the step is MERGE3D");
// a long row is cut; a block covered only by a long piece is BARE + LONG
const long = K.obj(211, 15 + 30 * 20, 15, { z: "T1", sx: 41, sy: 1, ch: 700 }), row = []; for (let c = 0; c < 41; c++) row.push(B(c, 0));
const own = []; for (let c = 0; c < 41; c++) { own.push(B(c, 5)); own.push(K.obj(211, 15 + 30 * c, 165, { z: "T1", ch: 700 })); }   // a designed row, so the level is not a plain lab
const r1 = G.check({ objects: row.concat([long], own) }).counts; assert.ok(r1.LONG === 1 && r1.BARE === 41, JSON.stringify(r1));
assert.ok(!G.check({ objects: row.concat([long]) }).counts.BARE, "a level with no design pass is not judged on BARE");
const r2 = G.check({ objects: row.concat(K.splitLong([long]), own) }).counts; assert.ok(!r2.LONG && !r2.BARE, JSON.stringify(r2));
// spikes: a down spike in a ceiling slot touching the floor block = INTO; an up spike in a down-spike row = WEDGED
const sp = (c, r, rot) => ({ id: 8, x: 15 + 30 * c, y: 15 + 30 * r, rot, props: {} });
assert.ok(G.check({ objects: [B(0, 0), sp(0, 1, 180), B(0, 2)] }).counts.INTO >= 1);
assert.ok(G.check({ objects: [sp(0, 5, 180), sp(1, 5, 0), sp(2, 5, 180)] }).counts.WEDGED >= 1);
// an off-grid block (the timing knob moves one half a cell) at the foot of a tower: dressed on its own grid under the
// tower, so no HALF (a black slot); dressed on the tower's grid it is HALF
const tower = [B(5, 0), B(6, 0), B(5, 1), B(6, 1), B(5, 2), B(6, 2)], lip = { id: 1, x: 15 + 30 * 5 - 15, y: 15 + 30 * 2, rot: 0, props: {} };
const dd = SD.dress(tower.concat([lip]), Object.keys(SD.DESIGNS)[0], C, {});
assert.ok(!G.check({ objects: tower.concat([lip], dd) }).counts.HALF, "off-grid block dressed whole: " + JSON.stringify(G.check({ objects: tower.concat([lip], dd) }).counts));
const bad = SD.dress(tower, Object.keys(SD.DESIGNS)[0], C, {});
assert.ok(G.check({ objects: tower.concat([lip], bad) }).counts.HALF >= 1, "a half-covered block is HALF");
console.log("decogeom: ok");
