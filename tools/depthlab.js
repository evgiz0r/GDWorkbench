// node tools/depthlab.js [--make]   -> specs/lab_depth.json (+ --make: tools/make.js -> levels/gdlm_depth_lab.gdlvl)
//
// DEPTH LAB (Evgeni 2026-11-29, his sketch: a table seen from a fixed angle, the path diagonal along it, dashed and marked, the
// cube jumping a pyramid; "like 3ddash ... but on a table and more controls"). Two stations of the recipe (tools/depth3d.js,
// DEPTH3D.md), each a plain easy cube run underneath:
//   1  the sketch: one table, a straight path along it -- spikes, a pad, a box, a spike after;
//   2  a longer table, the path turning twice (toward you, then on) -- spike, orb, box, spikes.
// Both run 120 units a second along the table, the view following the cube (follow 0.75), so the jumps read.
// v3: no 2D level anywhere -- a cover from the first tick, the two stations joined, the cube turning at the bends.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30, col = t => Math.round(t * V);
const o = [], put = (type, t, r, e) => o.push(e ? [type, col(t), r, e] : [type, col(t), r]);
const block = (t0, t1, r = 0) => { for (let c = col(t0); c <= col(t1); c++) o.push(["block", c, r]); };
// station 1 (1.7-8.2 s; Evgeni on v1: "the first attempt is offscreen" when it started at 0.6 s -- now the plain level first)
put("spike", 2.8, 0); put("yellow pad", 4.2, 0); put("spike", 5.5, 0); block(6.3, 7.0); put("spike", 7.7, 0);
// station 2 (8.7-20.2 s, joined at 8.2 s); its turns at 12.2, 13.0, 15.0, 15.8 s
put("spike", 11.3, 0); put("yellow orb", 14.2, 1); put("spike", 17.2, 0); block(18.0, 18.7); put("spike", 19.5, 0);

const spec = {
  name: "GDLM depth lab",
  desc: "3D on a table: a fixed iso view, the path marked, the cube jumping pyramids, pads, boxes and orbs. Made by humans, with Claude",
  colours: { bg: [28, 22, 34], ground: [128, 84, 46] },
  song: { official: 7 }, grid: { bpm: 178.001, t0: 0.0099 },
  scene: "tools/scenes/depth.js",
  // v2 (Evgeni on v1, ~46 u/s: "too slow ... like 2-3 times faster"): 120 u/s along the table, the view following 0.75 of it
  depth: { stations: [
    { t: [1.7, 8.2], follow: 0.75, path: [[1.2, 20, 55], [8.2, 860, 55]], table: { Lu: 900, Lv: 110, x: -185, y: 130 } },
    // v4 (Evgeni on v3: "the gameplay slowly goes up and away off screen"): followY 1 by default, scene raised clear of the ground
    // v3 (Evgeni on v2: "in the transitions it gets back to the original gameplay view"): joined to station 1 -- it takes
    // over at 8.2 s with the cube on the same spot, the tables sliding past (the scene places its table)
    { t: [8.7, 20.2], follow: 0.85, table: { Lu: 1470, Lv: 170 },
      path: [[8.2, 20, 25], [12.2, 500, 25], [13.0, 580, 85], [15.0, 820, 85], [15.8, 900, 145], [20.2, 1428, 145]] },
  ] },
  objects: o,
};
const out = path.join(ROOT, "specs", "lab_depth.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true });
