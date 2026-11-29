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
    // v5 (Evgeni on v4: "it moves the view bit too fast and we ended on the edge of the screen. better to stay around the same
    // place in the view"): follow 1 -- the cube holds its spot, the table moves under it
    { t: [1.7, 8.2], follow: 1, path: [[1.2, 20, 55], [8.2, 860, 55]], table: { Lu: 872, Lv: 110, x: -185, y: 130 },
      // v7 (Evgeni: "a closed closet just behind the table / on table as we play there is a cat pushing a cup slowly of the
      // table ... until it falls and breaks. then the cat notices us and starts chasing a bit, when we are about to finish it
      // jumps on us. and thats the transition where we escape from the cat"): between the pad (4.2 s) and the spike (5.5 s) on
      // the front strip; the cube passes it at 4.95 s; it pounces onto the cube's spot at the hand-over (tools/depthprops.js)
      props: { closet: { u0: 360, u1: 540 },
        cat: { u: 470, v: 80, push: [1.9, 3.9], taps: 5, fall: 0.4, notice: 4.45, chase: 5.15, runTo: [690, 101], pounce: [7.45, 8.2], land: [846, 57], leap: 46 } } },
    // v5 (Evgeni on v4: "the transition between the tables was pretty weak, they like merged for a second ... if the table
    // would approach its location slowly during the previous part"): the second table glides in over the first one's last 3 s
    // and docks end to end; the first scrolls away after (tools/depth3d.js build)
    // v3: joined to station 1 -- it takes over at 8.2 s with the cube on the same spot (the scene places its table)
    { t: [8.7, 20.2], follow: 1, preview: 3, table: { Lu: 1440, Lv: 230 },
      path: [[8.2, 12, 55], [12.2, 492, 55], [13.0, 572, 115], [15.0, 812, 115], [15.8, 892, 175], [20.2, 1420, 175]] },
  ] },
  objects: o,
};
const out = path.join(ROOT, "specs", "lab_depth.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true });
