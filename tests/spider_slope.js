// node tests/spider_slope.js -- an upside-down spider on a 45-degree ceiling slope (1338 flipped) with a flat block after its low
// end, as GD does it (GDLM 120 v8 / v9 probe runs, knowledge/labs/gdlm120_v8_death.txt, gdlm120_v9_death.txt; PHYSICS.md "A
// spider on a ceiling slope"): landing with its centre on the slope it is held level, then launched at vy -2.962 once its foot
// point is past the low end; landing past the low end it stays level on the block.
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js");
const o = (id, x, y, p, f) => Object.assign({ id, x, y, rot: 0, flipX: false, flipY: false, props: p || {} }, f);
const X = 1815, objs = [o(1331, 300, 15)];                       // the spider portal
for (let x = 1005; x < X; x += 30) objs.push(o(1, x, 135));      // roof before the slope, bottom 120
objs.push(o(1338, X, 105, {}, { flipY: true }));                 // the slope down to the lower roof (bottom 90)
for (let x = X + 30; x < 2400; x += 30) objs.push(o(1, x, 105));
objs.push(o(1, 3300, 15));
const w = GD.makeWorld(objs, {}), low = X + 15;
const b = w.items.find(q => q.kind === "slope"); assert(b && b.ceil && b.down > 0, "the slope falls to the right as a ceiling: " + JSON.stringify(b && { ceil: b.ceil, down: b.down }));
const flat = GD.run(w, []).path, h = 13.5;
// the press that lands the spider with its centre `d` before (after, if negative) the slope's low end
const land = d => { const t = flat.findIndex(s => s.x >= low - d); return GD.run(w, [{ tick: t - 1, type: "press" }, { tick: t + 30, type: "release" }]).path.slice(t - 1); };
{ const p = land(9), i = p.findIndex(s => s.grav === -1), k = p.findIndex((s, j) => j > i && !s.grounded);
  assert(i >= 0 && k > i, "it teleports up and leaves again");
  for (const s of p.slice(i, k)) assert(Math.abs(s.vy) < 1e-6 && s.grounded, "level while on the slope");
  assert(Math.abs(p[k].vy + 2.962) < 1e-3, "launched at -2.962, got " + p[k].vy);
  assert(p[k - 1].x + h * Math.tan(Math.PI / 8) > low && p[k - 2].x + h * Math.tan(Math.PI / 8) <= low + 1.3, "one tick after its foot point passes the low end"); }
{ const p = land(-2), i = p.findIndex(s => s.grav === -1);
  for (const s of p.slice(i, i + 40)) assert(s.grounded && s.vy === 0 && Math.abs(s.y - (90 - h)) < 1e-6, "past the low end it stays on the block"); }
{ // a ceiling that climbs away (the full Hellgate's 5th GD play, ticks 31181-31245): it goes up along the tiles, vy 0, 13.5 / cos 45 under the line
  const up = [o(1331, 300, 15)];
  for (let x = 1005; x < X; x += 30) up.push(o(1, x, 135));
  for (let i = 0; i < 4; i++) up.push(o(1338, X + 30 * i, 135 + 30 * i, {}, { flipX: true, flipY: true }));
  for (let x = X + 120; x < 3000; x += 30) up.push(o(1, x, 255));
  up.push(o(1, 3300, 15));
  const wu = GD.makeWorld(up, {}), t = GD.run(wu, []).path.findIndex(s => s.x >= X + 2);
  const p = GD.run(wu, [{ tick: t - 1, type: "press" }, { tick: t + 30, type: "release" }]).path, on = p.filter((s, i) => i > t + 1 && s.x < X + 95 && s.x > X + 8);
  assert(on.length > 40 && on.every(s => s.grav === -1 && s.grounded && s.vy === 0), "it holds on to the climbing ceiling");
  for (const s of on) assert(Math.abs(120 + (s.x - X + 15) - s.y - h / Math.cos(Math.PI / 4)) < 0.01, "on the line at x " + s.x + ": " + s.y); }
console.log("ok: a spider on a ceiling slope leaves it as in GD");
