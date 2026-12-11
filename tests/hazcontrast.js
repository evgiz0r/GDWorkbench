// node tests/hazcontrast.js -- hazards apart from the background (Evgeni's pick 2026-12-11, C): the default contrast, black
// hazard palette, and tools/hazcontrast.js on a tiny level: a red spike dressed in its orange block's colours is BLEND, big dark
// background deco in the hazards' body colour is LOOKALIKE, a white-hot glow away from hazards is HOT
"use strict";
const assert = require("assert"), SD = require("../tools/structdeco.js"), HC = require("../tools/hazcontrast.js");
assert.deepStrictEqual(SD.contrastOf({ structures: {} }), { hazards: "black", board: "bands", pace: true });
assert.strictEqual(SD.contrastOf({ structures: {}, contrast: false }), null);
assert.strictEqual(SD.contrastOf({}), null);
assert.strictEqual(SD.contrastOf({ structures: {}, contrast: { board: false } }).board, false);
const P = SD.hazardPal({ line: [255, 120, 40] }, { hue: 20 }, { hazards: "black" });
assert.ok(Math.max(...P.inner) < 30 && Math.min(...P.line) > 230, "black hazards: dark body, white rim");
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, props });
const header = "kS38,1_255_2_120_3_40_6_10|1_250_2_140_3_60_6_11|1_10_2_5_3_5_6_12|1_255_2_250_3_240_5_1_6_13,kA2,0";
const level = { header, objects: [
  o(1, 300, 15), o(211, 300, 15, { 21: "11" }),                 // an orange block, dressed orange
  o(8, 300, 45, { 21: "10" }), o(211, 300, 45, { 21: "10", 32: "0.5" }),   // a red-orange spike above it
  ...Array.from({ length: 6 }, (_, i) => o(211, 1200 + i * 60, 200, { 21: "12", 24: "-3", 32: "2" })),
  o(211, 3000, 300, { 21: "13", 32: "2" }) ] };
const r = HC.check(level);
assert.strictEqual(r.blend.length, 1, "BLEND: " + JSON.stringify(r.blend));
assert.strictEqual(r.hot.length, 1, "HOT");
// the background lookalike: put the spike's body in the dark colour
level.objects[3].props[21] = "12"; const r2 = HC.check(level);
assert.strictEqual(r2.lookalike.length, 1, "LOOKALIKE " + JSON.stringify(r2));
console.log("hazcontrast ok");
