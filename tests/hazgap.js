// node tests/hazgap.js -- tools/hazgap.js gaps() on hand maps, and a generated ufo piece with no long hazard-free end (g118)
"use strict";
const assert = require("assert"), HG = require("../tools/hazgap.js");
const map = ["..........", "..........", "....^.....", "##########"].map(s => s);
const pth = []; for (let x = 0; x <= 10; x += 0.5) pth.push([x, 1.5]);
const g = HG.gaps(map, pth, { cps: 10 });
assert.strictEqual(g.head, 0.2); assert.strictEqual(g.tail, 0.3); assert.deepStrictEqual(HG.flags(g), []);
const g2 = HG.gaps(map, pth, { cps: 1 }); assert.ok(HG.flags(g2).includes("TAIL") && HG.flags(g2).includes("HEAD"));
const rows = HG.sweep("flappy", { tier: "normal", seeds: 2, cols: 100 });
assert.ok(rows.length === 2, "two pieces"); for (const r of rows) assert.ok(!r.flags.includes("TAIL"), "flappy seed " + r.seed + " tail " + r.tail);
console.log("hazgap ok:", rows.map(r => r.tail + " s").join(", "));
