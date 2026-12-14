// node tools/statcamlab.js [--check]  -> GDLM static camera lab (LABS.md "Static camera lab", knowledge/camera_gd.md)
//
// HouseAdventure's tables and room are locked to the camera (901 141) and GD moves 18-41k objects every frame for it
// (PERF.md "Objects and lag", Evgeni 2026-12-13: "yes, rework House scenes"). The cure is to leave them still and hold the
// VIEW on them with static cameras (1914) -- known in GD (EFFECTS.md: holds, eases over key 10, a chain pans). Unknown, and
// asked here on a flat hands-off cube run at 1x (x = 311.58 t), each with a visible red aim disk where the view should centre:
//   1 (2 s)   hold on an aim 150 ahead, y 150; at 4 s a 1914 with 110 = 1: does EXIT STATIC give the view back to the player?
//   2 (7 s)   hold; at 9 s 110 = 1 + 465 = 1: exit instant?
//   3 (12 s)  hold with 101 = 1 (x only?) while yellow pads bounce the cube: does the view's y follow it? exit 110 at 15 s
//   4 (17 s)  hold, then zoom 0.5 at 17.5 s and back to 1 at 19.5 s: does the aim stay in the view's centre? A camera offset
//             +100 y at 18.5 s, 0 at 20 s: does it move a static view? exit 110 at 21 s
// The probe mod's watch logs cam [x, y] every 0.125 s and takes a shot every 0.5 s; read with
//   node tools/camprobe.js read levels/lab/gdlm_statcam_lab.gdlvl --png
//   In GD (his typed go first):  node tools/probe.js play file:levels/lab/gdlm_statcam_lab.gdlvl --launch --events levels/lab/gdlm_statcam_lab.camprobe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_statcam_lab.gdlvl"), NAME = "GDLM static camera lab";
const V = 311.58, X = t => V * t, END = 24;
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, props) });
const STATIONS = [
  { i: 1, hold: 2, exit: 4, keys: { 110: "1" }, what: "exit static (110)" },
  { i: 2, hold: 7, exit: 9, keys: { 110: "1", 465: "1" }, what: "exit instant (110 + 465)" },
  { i: 3, hold: 12, exit: 15, holdKeys: { 101: "1" }, keys: { 110: "1" }, pads: [12.6, 13.5], what: "x only (101 = 1) under pad bounces" },
  { i: 4, hold: 17, exit: 21, keys: { 110: "1" }, zoom: [[17.5, 0.5], [19.5, 1]], offset: [[18.5, 100], [20, 0]], what: "the aim centred through a zoom; does a camera offset move a static view" },
];
function build() {
  const objs = [];
  for (let x = 15; x < X(END); x += 30) objs.push(o(1, x, -15));          // a floor of blocks along the ground
  objs.push(o(899, 0, 600, { 7: "255", 8: "40", 9: "40", 23: "900", 10: "0" }));
  for (const s of STATIONS) {
    const ag = 100 + s.i * 2, ax = X(s.hold) + 150, ay = 150;
    objs.push(o(497, ax, ay, { 57: String(ag), 21: "900", 32: "0.6", 24: "-1" }));     // the aim: a red disk where the view should centre
    for (let k = -3; k <= 3; k++) objs.push(o(211, ax + k * 60, ay - 90, { 21: "900", 32: "0.3" }));   // a ruler under it
    objs.push(o(1914, X(s.hold), 300, Object.assign({ 71: String(ag), 10: "0.5", 30: "0", 85: "2" }, s.holdKeys || {})));
    objs.push(o(1914, X(s.exit), 300, Object.assign({ 71: String(ag), 10: "0.5", 30: "0", 85: "2" }, s.keys)));
    for (const t of s.pads || []) objs.push(o(35, X(t), 2));
    for (const [t, z] of s.zoom || []) objs.push(o(1913, X(t), 330, { 371: String(z), 10: "0.5" }));
    for (const [t, dy] of s.offset || []) objs.push(o(1916, X(t), 360, { 28: "0", 29: String(dy), 10: "0.5" }));
  }
  objs.push(o(1, X(END) + 300, -300));
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  const level = { header: src.level.header, objects: objs };
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", "0");
  writeGdlvl(OUT, src.rec, level);
  const ticks = [], shots = [];
  for (let t = 0.5; t <= END; t += 0.125) ticks.push(Math.round(t * 240));
  for (let t = 1; t <= END; t += 0.5) shots.push(Math.round(t * 240));
  const probe = { level: NAME, from: "tools/statcamlab.js", events: [], stations: STATIONS.map(s => ({ i: s.i, what: s.what, hold: s.hold, exit: s.exit, aim: [X(s.hold) + 150, 150] })), watch: { groups: [], ticks, shots, half: true } };
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".camprobe.json"), JSON.stringify(probe, null, 1));
  return { level, probe };
}
function check() {
  const P = GD.parseLevel(readGdlvl(OUT).levelStr || GD.levelString(readGdlvl(OUT).level));
  const w = GD.makeWorld(P.objects, P.header), r = GD.run(w, []), e = r.path[r.path.length - 1];
  console.log(`${NAME}: the hands-off run ${e.dead ? "DIES at x " + e.x.toFixed(0) : "clears"} (${(r.path.length / 240).toFixed(1)} s)`);
}
if (require.main === module) { build(); console.log(`wrote ${path.relative(ROOT, OUT)} + .camprobe.json`); if (process.argv.includes("--check")) check(); }
module.exports = { build, check, STATIONS };
