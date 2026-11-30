// node tools/camlab.js [--check]  -> GDLM 98 camera lab (LABS.md, knowledge/camera_gd.md)
//
// Does a zoom (1913) keep the view's BOTTOM where GD's camera puts it, so that a camera offset (1916) of -160 (1/z - 1)
// zooms about the middle (tools/zoomcentre.js)? Evgeni 2026-11-30: "as a rule we need to see the gameplay we generated top to
// bottom". Hands-off: a ship from block 4 sits on the ground of a 0-300 band whose roof is a row of blocks at y 300; a ruler
// of deco squares (row 0 = red ... row 10 = white, one per row) stands in each station. Stations of 24 blocks:
//   1 zoom 1          2 zoom 0.7         3 zoom 0.7 + offset -68.6   4 zoom 0.5     5 zoom 0.5 + offset -160
//   6 zoom 1.4        7 zoom 1.4 + offset +45.7                      8 back to zoom 1, offset 0
// The probe mod's watch logs cam [x, y, zoom, angle, offX, offY] every tick and takes a shot in each station's middle:
// a station is CENTRED when the floor and the roof sit the same distance from the screen's bottom and top edges.
// --check: the sim's view (tools/sceneview.js, the bottom-fixed model) per station: bottom, top, the band's middle vs the view's.
//   In GD (his typed go first):  node tools/probe.js play file:levels/lab/gdlm_98_camera_lab.gdlvl --launch --events levels/lab/gdlm_98_camera_lab.probe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"), NAME = "GDLM 98 camera lab";
const ST = [[1, 0], [0.7, 0], [0.7, -68.57], [0.5, 0], [0.5, -160], [1.4, 0], [1.4, 45.71], [1, 0]], W = 24, X0 = 8;
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, props) });
function build() {
  const objs = [o(13, 4 * 30 + 15, 45)];                       // ship portal: band 0-300
  const end = (X0 + ST.length * W + 6) * 30;
  for (let x = 15; x < end; x += 30) objs.push(o(1, x, 315));     // the band's roof
  const RGB = [[255, 40, 40], [255, 140, 0], [255, 230, 0], [120, 230, 0], [0, 200, 90], [0, 220, 220], [0, 120, 255], [90, 60, 255], [200, 60, 255], [255, 80, 200], [255, 255, 255]];
  const chans = RGB.map((c, i) => 900 + i);
  ST.forEach(([z, off], i) => { const x = (X0 + i * W) * 30;
    objs.push(o(1913, x, 450, { 371: String(z), 10: "0.3" }), o(1916, x, 480, { 28: "0", 29: String(off), 10: "0.3" }));
    for (let r = 0; r <= 10; r++) objs.push(o(211, x + 12 * 30 + 15, r * 30 + 15 - 30 * (r === 10 ? 0 : 0), { 21: String(chans[r]), 24: "-1", 25: "5" })); });
  // the ruler's colours as header colour channels would need the header; colour triggers at x 0 instead
  RGB.forEach((c, i) => objs.push(o(899, 0, 600 + i * 30, { 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 23: String(chans[i]), 10: "0" })));
  objs.push(o(1, end, -300));
  const src = readGdlvl(path.join(ROOT, "levels/gdlm_93_highscore_auto.gdlvl"));
  const header = "kS38,1_40_2_125_3_255_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|1_0_2_102_3_255_11_255_12_255_13_255_4_-1_6_1001_7_1_15_1_18_0_8_1|,kA13,0,kA15,0,kA16,0,kA14,,kA6,0,kA7,0,kA25,0,kA17,0,kA18,0,kS39,0,kA2,0,kA3,0,kA8,0,kA4,0,kA9,0,kA10,0,kA22,0,kA23,0,kA24,0,kA27,1,kA40,1,kA41,1,kA42,1,kA28,0,kA29,0,kA31,1,kA32,1,kA36,0,kA43,0,kA44,0,kA45,1,kA33,1,kA34,1,kA35,0,kA37,1,kA38,1,kA39,1,kA19,0,kA26,0,kA20,0,kA21,0,kA11,0";
  const level = { header, objects: objs };
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", "0");
  writeGdlvl(OUT, src.rec, level);
  const shots = ST.map((_, i) => Math.round(((X0 + i * W + 14) * 30) / (311.58 / 240)));   // mid-station, 1x speed
  const probe = { level: NAME, from: "tools/camlab.js", events: [], stations: ST.map(([z, off], i) => ({ i: i + 1, zoom: z, offset: off, x: (X0 + i * W) * 30, shotTick: shots[i] })), watch: { groups: [], every: 24, shots, half: true } };
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe, null, 1));
  return { level, probe };
}
function check() {
  const SV = require("./sceneview.js"), P = SV.prepare(OUT, { events: [] });
  const last = P.path[P.path.length - 1];
  console.log(`${NAME}: the hands-off run ${last.dead ? "DIES at x " + last.x.toFixed(0) : "clears"} (${(P.path.length / 240).toFixed(1)} s)`);
  JSON.parse(fs.readFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), "utf8")).stations.forEach(s => { const t = s.shotTick / 240, st = P.state(t), v = P.view(t, st);
    const mid = 150, cy = (v.y0 + v.y1) / 2;
    console.log(`  station ${s.i}: zoom ${s.zoom}, offset ${s.offset} -> sim view ${v.y0.toFixed(0)}..${v.y1.toFixed(0)}, band middle ${((mid - cy) / 30).toFixed(1)} blocks off the view's middle`); });
}
if (require.main === module) { build(); console.log(`wrote ${path.relative(ROOT, OUT)} + .probe.json`); if (process.argv.includes("--check")) check(); }
module.exports = { build, check };
