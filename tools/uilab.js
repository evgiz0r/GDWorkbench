// node tools/uilab.js [--round 2] [--check]  -> GDLM 99 UI lab (LABS.md, LIVES.md "v16")
//
// Is GD 2.2's UI trigger (3613) the static HUD Evgeni asked for ("yes i want solid static ui", "that we control properly")?
// Its keys from the census of 141 levels on the PC (2026-11-30, `teleportkeys.js --ids 3613`): 51 = the group made UI,
// 71 = the UI target group, 385 = ref X (1-4; 2 in 581 of 675), 386 = ref Y (5-8; 6 in 552 of 655), 387 / 388 = relative X / Y
// (=1, rare), 36 = 1, fired by x. GUESSED meanings: 385 1 auto / 2 centre / 3 left / 4 right, 386 5 auto / 6 centre /
// 7 bottom / 8 top; the target = the point the group is placed from. This lab shows what they do.
// Four HUD panels, each its own colour and its own UI trigger, made at the start screen's corners and middle:
//   A (red)    385 3, 386 8              B (green)  385 2, 386 6 (the common one)
//   C (blue)   385 4, 386 7              D (yellow) 385 3, 386 8, 387 1, 388 1
// each with a one-object UI target at its own centre. Hands-off cube, 1x: zoom 0.7 at 4.5-7.5 s, a camera offset +200 at
// 8.5-10.5 s, a teleport one floor up (600) at 12 s, a spike at 14.5 s: the death, then attempt 2 the same (a restart).
// Static UI = each panel at the same screen spot in every shot, through the zoom, the offset, the teleport and the restart.
//   In GD (his typed go first): node tools/probe.js play file:levels/lab/gdlm_99_ui_lab.gdlvl --events levels/lab/gdlm_99_ui_lab.probe.json --attempts 2 --launch
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), R2F = process.argv.includes("--round") && process.argv[process.argv.indexOf("--round") + 1] === "2";
const OUT = path.join(ROOT, R2F ? "levels/lab/gdlm_99_ui_lab_r2.gdlvl" : "levels/lab/gdlm_99_ui_lab.gdlvl"), NAME = R2F ? "GDLM 99 UI lab r2" : "GDLM 99 UI lab";
const V = 311.58, X = t => Math.round(t * V);
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, props) });
const PANELS = [
  { n: "A", rgb: [255, 50, 50], at: [75, 270], k: { 385: 3, 386: 8 } },
  { n: "B", rgb: [60, 230, 60], at: [285, 150], k: { 385: 2, 386: 6 } },
  { n: "C", rgb: [60, 120, 255], at: [495, 30], k: { 385: 4, 386: 7 } },
  { n: "D", rgb: [255, 230, 0], at: [195, 270], k: { 385: 3, 386: 8, 387: 1, 388: 1 } },
];
const G0 = 9500, CH0 = 950;
// ROUND 2 (`--round 2`, after run 1: the panels stayed fixed on screen through everything but sat near the middle): ONE target
// speck out of view, ref 2 / 6, each panel built at its wanted offset from the view's centre in unzoomed screen units (569 x
// 320): A top left, B top right, C bottom left, D bottom right. Pass = each panel in its corner in every shot.
const R2 = process.argv.includes("--round") && process.argv[process.argv.indexOf("--round") + 1] === "2";
const TX = -600, TY = 3000, OFF = { A: [-284.5 + 60, 160 - 45], B: [284.5 - 60, 160 - 45], C: [-284.5 + 60, -160 + 45], D: [284.5 - 60, -160 + 45] };
if (R2) PANELS.forEach(p => { p.at = [TX + OFF[p.n][0], TY + OFF[p.n][1]]; p.k = { 385: 2, 386: 6 }; });
function build() {
  const objs = [], end = X(17);
  if (R2) objs.push(o(211, TX, TY, { 21: "1011", 57: String(G0 + 8), 32: "0.1", 121: "1" }));
  PANELS.forEach((p, i) => {
    const g = G0 + 2 * i, gt = g + 1, ch = CH0 + i, [px, py] = p.at;
    // the panel: a 3 x 2 block plate of squares (no hitbox, on top), a white centre mark
    for (let dx = -1; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) objs.push(o(211, px + dx * 30, py + dy * 30 - 15, { 21: String(ch), 57: String(g), 24: "9", 25: "10", 121: "1" }));
    objs.push(o(211, px, py, { 21: "1011", 57: String(g), 24: "9", 25: "11", 32: "0.3", 121: "1" }));
    if (!R2) objs.push(o(211, px, py, { 21: String(ch), 57: String(gt), 24: "9", 25: "9", 32: "0.2", 121: "1" }));   // the UI target
    objs.push(o(3613, 3, 600 + i * 30, Object.assign({ 51: String(g), 71: String(R2 ? G0 + 8 : gt), 36: "1" }, Object.fromEntries(Object.entries(p.k).map(([a, b]) => [a, String(b)])))));
    objs.push(o(899, 0, 900 + i * 30, { 7: String(p.rgb[0]), 8: String(p.rgb[1]), 9: String(p.rgb[2]), 23: String(ch), 10: "0" }));
  });
  objs.push(o(1913, X(4.5), 450, { 371: "0.7", 10: "0.3" }), o(1913, X(7.5), 450, { 371: "1", 10: "0.3" }));
  objs.push(o(1916, X(8.5), 480, { 28: "0", 29: "200", 10: "0.3" }), o(1916, X(10.5), 480, { 28: "0", 29: "0", 10: "0.3" }));
  // the teleport one floor up: 2902 (key 51 = the exit's group) -> 2064 on a floor at y 600
  const tx = X(12), GX = 9590;
  objs.push(o(2902, tx, 45, { 51: String(GX), 11: "1", 36: "1", 350: "1" }), o(2902, tx, 135, { 51: String(GX), 11: "1", 36: "1", 350: "1" }));
  objs.push(o(2064, tx + 60, 615, { 57: String(GX) }));
  for (let x = tx - 15; x < end + 300; x += 30) objs.push(o(1, x, 585));
  objs.push(o(8, X(14.5), 615));                                   // the spike: the death
  for (let x = 15; x < tx + 150; x += 60) objs.push(o(211, x, 300, { 21: "1011", 25: "-5", 32: "0.4" }));   // a ruler in the world: dots at y 300 / 900
  for (let x = tx; x < end; x += 60) objs.push(o(211, x, 900, { 21: "1011", 25: "-5", 32: "0.4" }));
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  GD.setField(src.rec, "k2", "s", NAME);
  writeGdlvl(OUT, src.rec, { header: src.level.header, objects: objs });
  const ts = [0.5, 3.5, 6.5, 9.5, 11.5, 13, 14];
  const probe = { level: NAME, from: "tools/uilab.js", events: [], stations: [], panels: PANELS.map((p, i) => ({ n: p.n, group: G0 + 2 * i, target: G0 + 2 * i + 1, at: p.at, keys: p.k })),
    shotsAt: ts, watch: { groups: PANELS.map((_, i) => G0 + 2 * i), every: 24, shots: ts.map(t => Math.round(t * 240)), half: true } };
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe, null, 1));
  return { objs, probe };
}
function check() {
  const R = readGdlvl(OUT), w = GD.makeWorld(R.level.objects, R.level.header), r = GD.run(w, []);
  const e = r.end; console.log(`${NAME}: the hands-off run ${r.dead ? `dies at x ${e.x.toFixed(0)} y ${GD.worldXY(e)[1].toFixed(0)} (${(r.path.length / 240).toFixed(1)} s)` : "clears (it should die on the spike)"}`);
}
if (require.main === module) { build(); console.log(`wrote ${path.relative(ROOT, OUT)} + .probe.json`); if (process.argv.includes("--check")) check(); }
module.exports = { build, check };
