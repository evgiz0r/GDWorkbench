#!/usr/bin/env node
// node tools/zoomlock.js [--check]  -> levels/lab/gdlm_96_zoom_lock_lab.gdlvl + .probe.json (probe mod "watch")
//
// GDLM 96 zoom lock lab (2026-11-30, HouseAdventure: the computer, camera-locked, went off screen in GD through the ending's
// 0.75 -> 1.8 zoom, both with and without tools/camzoom.js's hold). What does a group locked to the camera do while the zoom
// changes? One flat run, no presses, the same zooms as the ending (0.75 at once, then 1.8 over 1.9 s with easing 2, then back):
//   group 101: locked to the camera's x and y (141 + 142)   group 102: x only (141)   group 103: y only (142)
//   group 104: locked to the player's x (58)                group 105: not locked (a world reference)
// Each group is three blocks (left, middle, right of the view at zoom 0.75). The watch logs every group's objects each 4th
// tick with the camera (x, y, zoom), and screenshots before, mid and after the zoom. Read it with
//   node tools/fxvs.js levels/lab/gdlm_96_zoom_lock_lab.probe.json   (or the raw objs lines: each object's x, y per frame)
// Play: node tools/probe.js play file:levels/lab/gdlm_96_zoom_lock_lab.gdlvl --launch --events levels/lab/gdlm_96_zoom_lock_lab.probe.json
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const { T: FX } = require("./effects.js");
const OUT = path.join(__dirname, "..", "levels/lab/gdlm_96_zoom_lock_lab.gdlvl"), NAME = "GDLM 96 zoom lock lab";
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const V = 311.58, X = t => 15 + t * V;               // level x at time t (1x, the player starts at x 15)
const objs = [], groups = [101, 102, 103, 104, 105];
const tLock = 2.0, tIn = 2.5, tZoom = 4.0, zDur = 1.918, tBack = 9.0, tEnd = 12;
// three blocks per group, spread over the view at zoom 0.75 (x from the player at tLock, rows by group)
const px0 = X(tLock);
groups.forEach((g, k) => { for (const dx of [-120, 150, 420]) objs.push([1, (px0 + dx - 15) / 30, 2 + 1.3 * k, { group: g }]); });
const add = o => { const p = Object.assign({}, o.props); delete p[155]; objs.push([o.id, (o.x - 15) / 30, 9, { props: p }]); };
const lockS = tEnd - tLock;
objs.push([1, (X(tEnd + 1) - 15) / 30, 8, {}]);   // the level runs to tEnd + 1
add(FX.lockCamera(X(tLock), 101, lockS));
add(FX.lockCamera(X(tLock), 102, lockS, { y: false }));
add(FX.lockCamera(X(tLock), 103, lockS, { x: false }));
add(FX.lockPlayer ? FX.lockPlayer(X(tLock), 104, lockS, { x: true, y: false }) : FX.lockCamera(X(tLock), 104, lockS));
add(FX.zoomE(X(tIn), 0.75, 0));
add(FX.zoomE(X(tZoom), 1.8, zDur, 2));
add(FX.zoomE(X(tBack), 1, 1, 0));
function spec() {
  return { name: NAME, desc: "Zoom lock lab: camera-locked groups through a zoom. Made by evgiz0r, with Claude",
    objects: objs, speed: "1x", endCol: Math.ceil(X(tEnd + 1) / 30), structures: false, signature: false };
}
function make() {
  const B = quiet(() => build(spec(), "zoomlock", {})), w = GD.makeWorld(B.level.objects, B.level.header), r = GD.run(w, []);
  const tick = t => Math.round(t * 240);
  const shots = [tLock + 0.3, tIn + 0.8, tZoom - 0.05, tZoom + 0.6, tZoom + 1.2, tZoom + zDur + 0.3, tBack + 1.5].map(tick);
  return { B, r, watch: { groups, every: 4, shots, half: true } };
}
if (require.main === module) {
  const { B, r, watch } = make();
  console.log(r.done ? `the zero-press run clears (${((r.path.length - 1) / 240).toFixed(1)} s, ${watch.shots.length} shots)` : `DIES at ${(GD.progressX(r.end) / 30).toFixed(1)}`);
  if (process.argv.includes("--check") || !r.done) process.exit(r.done ? 0 : 1);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, B.rec, B.level);
  const stations = [{ n: 1, name: "camera-locked groups through a zoom 0.75 -> 1.8 -> 1", groups, fire: X(tZoom) / 30, from: 0, to: Math.ceil(X(tEnd) / 30), ticks: watch.shots, sim: "vfx" }];
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/zoomlock.js", stations, events: [], watch }, null, 1));
  const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: [], kind: "planned", plan: sols.planCommit(), name: NAME });
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
