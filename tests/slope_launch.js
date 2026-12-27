// node tests/slope_launch.js -- the launch off a 45-degree slope's top depends on the time ridden (PHYSICS.md "The launch off a
// slope"), and GDLM 120's GD run (v10, 2026-12-21) is followed frame by frame: knowledge/labs/gdlm120_v10_splits.txt.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), { GD, readGdlvl } = require("../tools/io.js");
const o = (id, x, y) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: {} });
// a player running on the ground up one 45-degree slope (blocks level with its top after it)
const launch = (portals, header) => {
  const objs = portals.map((id, i) => o(id, 150 + 90 * i, 45));
  objs.push(o(1338, 915, 15)); for (let x = 945; x < 1500; x += 30) objs.push(o(1, x, 15));
  const p = GD.run(GD.makeWorld(objs, header || {}), []).path, k = p.findIndex((s, i) => i && s.x > 915 && !s.grounded);
  return { vy: p[k].vy, dy: p[k].y - p[k - 1].y, mode: p[k].mode }; };
const near = (a, b, why) => assert(Math.abs(a - b) < 1.5e-3, why + ": " + a + ", GD " + b);
{ const c = launch([]); near(c.vy, 7.405, "cube, 1x, one whole slope"); near(c.dy, -0.0486, "the launch tick keeps its gravity step"); }
{ const r = launch([745, 202]); assert.equal(r.mode, "robot"); near(r.vy, 7.673, "robot at 2x, one whole slope (GDLM 93 v2 probe log)"); }
{ const f = path.join(__dirname, "../levels/random_tower5/gdlm_120_random_towerf"), L = readGdlvl(f + ".gdlvl").level;
  // the route the game played (v10, commit 7736c3a2)
  const ev = JSON.parse(fs.readFileSync(path.join(__dirname, "../knowledge/labs/gdlm120_v10_events.json"), "utf8"));
  const p = GD.run(GD.makeWorld(L.objects, L.header), ev).path; let n = 0, bad = [];
  for (const l of fs.readFileSync(path.join(__dirname, "../knowledge/labs/gdlm120_v10_splits.txt"), "utf8").split("\n")) {
    const m = l.match(/^(\d+)\* game x (\S+) y (\S+)/); if (!m || m[1] === "17161") continue;   // 17161: GD shows a spider's teleport on the press itself, one row early; the same x
    n++; const d = +m[3] - (p[m[1] - 1].y + 90); if (Math.abs(d) > 0.02) bad.push(m[1] + " " + d.toFixed(3)); }
  assert(n > 150, "frames in the splits file: " + n); assert(!bad.length, bad.length + " frames off: " + bad.slice(0, 5)); console.log(n + " GD frames followed"); }
// a ball tapped after a full ride on a 2:1 slope at 2x flips and leaves UP: 3.7056 + a tick of gravity = 3.835, then 3.964
// (Hexagon Force in GD, log 1797080856014, ticks 4369-4371: knowledge/labs/slope_launch_mains.txt)
{ const objs = [47, 202].map((id, i) => o(id, 150 + 90 * i, 45)); objs.push(o(1339, 930, 15), o(1339, 990, 45), o(1, 990, 15));
  for (let x = 1035; x < 1500; x += 30) { objs.push(o(1, x, 15), o(1, x, 45)); }
  const w = GD.makeWorld(objs, {}), p0 = GD.run(w, []).path, k = p0.findIndex((s) => s.x > 985);
  assert.equal(p0[k].mode, "ball");
  const p = GD.run(w, [{ tick: k, type: "press" }, { tick: k + 2, type: "release" }]).path, j = p.findIndex((s) => s.grav === -1);
  assert(j > 0, "the ball flips"); near(p[j].vy, 3.835, "ball tapped on a slope"); near(p[j + 1].vy, 3.964, "the tick after");
  near(p[j].y - p[j - 1].y, 0.8629, "it leaves from the slope's line");
  // tapped after a tick or a few on the slope: the same quarter of the FULL launch (Hexagon Force, 2026-12-27, tick 4327: 1 tick; tick 4713: 14)
  const on = p0.findIndex(s => s.mode === "ball" && s.slT > 0);
  for (const ride of [1, 5, 14]) { const q = GD.run(w, [{ tick: on + ride, type: "press" }, { tick: on + ride + 2, type: "release" }]).path, g = q.findIndex(s => s.grav === -1);
    near(q[g].vy, 3.835, "ball tapped after " + ride + " ticks on the slope"); } }
console.log("ok: slope launches as in GD");
