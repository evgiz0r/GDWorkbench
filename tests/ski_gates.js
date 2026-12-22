// node tests/ski_gates.js
// Facts from Night Slalom's GD runs (2026-12-22; PHYSICS.md "Night Slalom in GD"): a swing flips on the press's own tick, a button held
// from a cube jump through a ball gate flips the ball on its first landing, and stacked Free Mode gates leave no band behind.
"use strict";
const { GD } = require("../tools/io.js"); let bad = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const O = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props }), floor = (a, b, y) => { const r = []; for (let x = a; x <= b; x += 30) r.push(O(1, x, y)); return r; };
const HEAD = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,1"), run = (objs, ev) => GD.run(GD.makeWorld(objs.concat(O(1, 4000, 3000)), HEAD), ev).path;
{ // the game: free fall -0.086 a tick, press at n -> on tick n + 1: speed x 0.8, then 0.086 the other way
  const p = run([...floor(-60, 500, -15), O(1933, 300, 45, { 111: "1" }), O(11, 330, 45)], [{ tick: 420, type: "press" }, { tick: 432, type: "release" }]);
  const k = p.findIndex((q, i) => i > 400 && q.mode === "swing" && p[i - 1].mode === "swing" && q.grav !== p[i - 1].grav), a = p[k - 1], b = p[k];
  ok(k === 421, "the swing flips on tick " + k + " for a press after 420"); ok(b && Math.abs(b.vy - (0.8 * a.vy - 0.086 * b.grav)) < 0.002, "its speed: " + (a && a.vy.toFixed(3)) + " -> " + (b && b.vy.toFixed(3))); }
{ // the game: held 2.80-3.60 s; lands on tick 779, on 780 it leaves at 3.186 = half of 10.62 x 0.6, no gravity on that tick
  const lv = [...floor(-60, 1500, -15), O(47, 160, 60, { 111: "1" })], p = run(lv, [{ tick: 40, type: "press" }, { tick: 300, type: "release" }]);
  const k = p.findIndex(q => q.mode === "ball" && q.grav === -1); ok(k > 0, "held into the ball gate: the ball flips (tick " + k + ")");
  ok(k > 0 && Math.abs(p[k].vy - 3.186) < 0.002, "it leaves at " + (k > 0 ? p[k].vy : "-") + " (the game 3.186)");
  ok(!p.slice(k + 1, 290).some(q => q.grav !== -1), "one flip per hold"); }
{ // the game's second run: a wave gate with copies one above the other; the held wave flew on past the band a normal portal gives
  const gates = f => [0, 60, 120].map(d => O(660, 300, 45 + d, f ? { 111: "1" } : {})), ev = [{ tick: 260, type: "press" }];
  const top = f => Math.max(...run([...floor(-60, 500, -15), ...gates(f)], ev).filter(q => q.mode === "wave").map(q => q.y));
  ok(top(true) > 400, "stacked Free Mode wave gates: no roof (up to y " + Math.round(top(true)) + ")"); ok(top(false) < 390, "without Free Mode the last gate's band holds (y " + Math.round(top(false)) + ")"); }
process.exit(bad ? 1 : 0);
