// node tools/bandlab.js [--check]  -> GDLM band lab (LABS.md, knowledge/camera_gd.md "The band and the camera offset")
//
// Does GD set a flying / ball band from the CAMERA (its offset 1916, its zoom 1913) at the portal? HouseAdventure's probe run
// (2026-12-04, knowledge/labs/house_tvship_probe_20261204.jsonl): a +200 camera offset easing in as the cube took the TV's
// ship portal, and GD's ship floor rose ~200 under the ship (pushed up with vy < 0, ground flag on) where the sim's band stayed
// 0-300; the ship hit a column at 23 s. The ball room sits low in GD with a -53 offset easing in at its ball portal.
// Each station: a cube on the ground takes a portal at y 45 (nominal band 0-300 ship, 0-240 ball), flies hands-off 1.3 s
// (it sinks onto the band's FLOOR), holds 1.3 s (rides the ROOF; the ball flips onto it), lets go, and a full-height column
// of cube + normal-gravity portals brings it back to the ground. Nothing can kill. Stations:
//   1 ship, no offset (control)               2 ship, offset +200 set 0.2 s before the portal
//   3 ship, offset +200 easing 0.9 s across the portal (HouseAdventure's TV)
//   4 ship, offset -130 set before the portal  5 ship, offset 0 at the portal, +200 set 0.8 s after it
//   6 ship, zoom 0.55 set before the portal    7 ball, offset -53 easing 1.2 s across the portal (the ball room)
//   8 ball, no offset (control)
// The probe logs the player every tick: the floor = the hands-off y, the roof = the held y (game y = sim y + 90).
// --check: the sim's floor / roof per station (today the sim's band ignores the camera: every station 0-300 / 0-240).
//   In GD (his typed go first):  node tools/probe.js play file:levels/lab/gdlm_band_lab.gdlvl --launch --events levels/lab/gdlm_band_lab.probe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_band_lab.gdlvl"), NAME = "GDLM band lab";
const VX = 311.58 / 240;                 // units a tick at 1x
const W = 44, X0 = 6, P = 8;             // station width, first station, portal column inside a station (blocks)
const HANDS = 1.3, HOLD = 1.3, BACK = 3.2;   // s after the portal: hold from HANDS for HOLD, the way back at BACK
// [mode portal id, offset, offset start (s from the portal), offset ease s, zoom, offset after (s, value)]
const ST = [
  { mode: 13, note: "ship, control" },
  { mode: 13, off: 200, at: -0.2, ease: 0, note: "ship, +200 set before" },
  { mode: 13, off: 200, at: -0.6, ease: 0.9, note: "ship, +200 easing across the portal" },
  { mode: 13, off: -130, at: -0.2, ease: 0, note: "ship, -130 set before" },
  { mode: 13, after: [0.8, 200], note: "ship, +200 set 0.8 s after" },
  { mode: 13, zoom: 0.55, at: -0.2, note: "ship, zoom 0.55 set before" },
  { mode: 47, off: -53.33, at: -0.05, ease: 1.2, note: "ball, -53 easing across the portal" },
  { mode: 47, note: "ball, control" },
];
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, props) });
const xOf = (sec) => sec * 240 * VX;
const tickOf = (x) => Math.round(x / VX);
function build() {
  const objs = [], events = [], stations = [];
  ST.forEach((s, i) => {
    const xs = (X0 + i * W) * 30, xp = xs + P * 30 + 15;
    objs.push(o(s.mode, xp, 45));
    if (s.off != null) objs.push(o(1916, xp + xOf(s.at), 480, { 28: "0", 29: String(s.off), 10: String(s.ease || 0) }));
    if (s.zoom != null) objs.push(o(1913, xp + xOf(s.at), 450, { 371: String(s.zoom), 10: "0" }));
    if (s.after) objs.push(o(1916, xp + xOf(s.after[0]), 480, { 28: "0", 29: String(s.after[1]), 10: "0" }));
    const xb = xp + xOf(BACK);
    objs.push(o(1916, xb - 30, 480, { 28: "0", 29: "0", 10: "0" }), o(1913, xb - 30, 450, { 371: "1", 10: "0" }));
    for (let y = 15; y <= 615; y += 30) objs.push(o(12, xb, y), o(10, xb + 30, y));
    const tp = tickOf(xp);
    events.push({ tick: tp + Math.round(HANDS * 240), type: "press" }, { tick: tp + Math.round((HANDS + HOLD) * 240), type: "release" });
    stations.push({ i: i + 1, note: s.note, x: xp, portalTick: tp, floorTick: tp + Math.round((HANDS - 0.05) * 240), roofTick: tp + Math.round((HANDS + HOLD - 0.05) * 240) });
  });
  const end = (X0 + ST.length * W + 4) * 30;
  objs.push(o(1, end, -300));
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  GD.setField(src.rec, "k2", "s", NAME);
  writeGdlvl(OUT, src.rec, { header: src.level.header, objects: objs });
  const shots = stations.flatMap(s => [s.floorTick, s.roofTick]);
  const probe = { level: NAME, from: "tools/bandlab.js", events, stations, watch: { groups: [], every: 8, shots, half: true } };
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe, null, 1));
  return probe;
}
// the sim's floor / roof per station from the same presses
function check(probe) {
  const L = readGdlvl(OUT), w = GD.makeWorld(L.level.objects, L.level.header), r = GD.run(w, probe.events);
  const last = r.path[r.path.length - 1];
  console.log(`${NAME}: the run ${last.dead ? "DIES at x " + last.x.toFixed(0) : "clears"} (${(r.path.length / 240).toFixed(1)} s)`);
  for (const s of probe.stations) { const f = r.path[s.floorTick], c = r.path[s.roofTick];
    console.log(`  ${s.i} ${s.note.padEnd(38)} sim floor y ${f ? f.y.toFixed(1) : "-"} (${f && f.mode}), roof y ${c ? c.y.toFixed(1) : "-"}  [game y = sim + 90]`); }
}
if (require.main === module) { const p = build(); console.log(`wrote ${path.relative(ROOT, OUT)} + .probe.json`); if (process.argv.includes("--check")) check(p); }
module.exports = { build, check };
