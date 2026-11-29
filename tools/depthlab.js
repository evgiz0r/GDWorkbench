// node tools/depthlab.js [--make]   -> specs/lab_depth.json (+ --make: tools/make.js -> levels/gdlm_depth_lab.gdlvl)
//
// DEPTH LAB (Evgeni 2026-11-29, his sketch: a table seen from a fixed angle, the path diagonal along it, dashed and marked, the
// cube jumping a pyramid; "like 3ddash ... but on a table and more controls"). Two stations of the recipe (tools/depth3d.js,
// DEPTH3D.md), each a plain easy cube run underneath:
//   1  the sketch: one table, the view standing still, a straight path along it -- spikes, a pad, a box, a spike after;
//   2  a long table, the view drifting slowly along it, the path turning twice (toward you, then on) -- spike, orb, box, spikes.
// Between them 2 s of the plain level (the real icon back), so the two can be told apart.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30, col = t => Math.round(t * V);
const o = [], put = (type, t, r, e) => o.push(e ? [type, col(t), r, e] : [type, col(t), r]);
const block = (t0, t1, r = 0) => { for (let c = col(t0); c <= col(t1); c++) o.push(["block", c, r]); };
// station 1 (0.6-7.1 s)
put("spike", 1.6, 0); put("yellow pad", 3.0, 0); put("spike", 4.3, 0); block(5.2, 5.9); put("spike", 6.6, 0);
// station 2 (9.6-19.1 s); its turns at 11.1, 12.6, 14.6, 16.1 s
put("spike", 10.2, 0); put("yellow orb", 13.6, 1); put("spike", 15.35, 0); block(17.0, 17.7); put("spike", 18.5, 0);

const spec = {
  name: "GDLM depth lab",
  desc: "3D on a table: a fixed iso view, the path marked, the cube jumping pyramids, pads, boxes and orbs. Made by humans, with Claude",
  colours: { bg: [28, 22, 34], ground: [128, 84, 46] },
  song: { official: 7 }, grid: { bpm: 178.001, t0: 0.0099 },
  scene: "tools/scenes/depth.js",
  depth: { stations: [
    { t: [0.6, 7.1], path: [[0.1, 20, 55], [7.1, 340, 55]], table: { Lu: 360, Lv: 110, x: -185, y: 50 } },
    { t: [9.6, 19.1], pan: 0.15, table: { Lu: 1100, Lv: 170, x: -185, y: 50 },
      path: [[9.1, 25, 20], [11.1, 135, 20], [12.6, 215, 85], [14.6, 325, 85], [16.1, 405, 150], [19.1, 570, 150]] },
  ] },
  objects: o,
};
const out = path.join(ROOT, "specs", "lab_depth.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true });
