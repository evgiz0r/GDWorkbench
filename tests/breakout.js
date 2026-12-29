// tests/breakout.js -- GDLM 137: every way of the prison break clears, every wrong door kills, and the friend and the guards stay on the path they run.
"use strict";
const assert = require("assert"), PL = require("../tools/breakout/plan.js"), LEV = require("../tools/breakout/level.js"), CAST = require("../tools/breakout/cast.js"), { GD } = require("../tools/io.js"), { SPLITS } = LEV;
const plan = PL.load();
for (const L of plan.legs) for (const w of L.ways) assert(Math.abs(w.to[1] - L.ways[0].to[1]) < 0.2 && w.to[2] === L.ways[0].to[2], L.id + ": its ways end in the same place");
const run = (w, hand, end) => GD.run(w, LEV.events(plan, hand), { until: end }).path.length, endOf = id => LEV.tickOf(id === "V" ? PL.V.end : PL.J[id].m) + 30;
for (const b of [0, 1]) { const right = SPLITS.map(id => id === "V" ? 2 * b : b), w = LEV.world(plan, right), n = LEV.pathOf(plan, right).length; assert(run(w, right, n) >= n - 5, "hand " + right.join("") + " clears");
  SPLITS.forEach((id, k) => { const h = right.slice(); h[k] = (h[k] + 1) % PL.waysOf(id); assert(run(w, h, endOf(id)) < endOf(id) - 40, `${id}: the shut way kills`); }); }
{ const p = LEV.pathOf(plan, SPLITS.map(() => 0)), a = 1000, b = 6000; let y = p[a].y, worst = 0; for (const f of CAST.fit(p, a, b, 1.6)) { const m = (f.a + f.b) >> 1, s = (m - f.a) / (f.b - f.a); worst = Math.max(worst, Math.abs(y + (f.d - f.q) * s + f.q * s * s - p[m].y)); y += f.d; } assert(worst < 9 && Math.abs(y - p[b].y) < 0.5, "a run taken apart into moves is the same run"); }
const L = LEV.level(plan, {}); assert.strictEqual(L.objects.filter(o => o.id === 1912).length, SPLITS.length + 2, "one roll a split, three for the ducts");
console.log("ok   breakout: " + SPLITS.length + " splits, every way clears, every shut one kills");
