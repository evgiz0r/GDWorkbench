// node tools/followlab.js [--base levels/gdlm_snow_games_3d.gdlvl] [--route levels/gdlm_snow_games_3d.planned.json] [--out levels/lab/gdlm_follow_lab]
//   -- the Advanced Follow lab (Evgeni 2026-12-04, Snow Games: the skis must point where he really goes, in ball / wave / ship): four
//   ski-shaped groups on Advanced Follow triggers (3016) centred on Player 1, over the Snow Games level (ball flips, wall slides, wave,
//   ship, gravity flips), each a different guess at the fields (knowledge/gdkeys/advanced_follow.md: 339 = rotate to movement direction?):
//     A red    138 P1, 367 mode 2, 316 steer 10, 339 = 1          (as rated levels write it, with P1 as the centre)
//     B green  the same without 339                               (control: does it turn at all without 339?)
//     C blue   138 P1, 367 mode 1, 339 = 1                         (the other mode)
//     D yellow as A + 340 = 90 (offset) + 361 = 5 (rotation easing?)
//   Writes <out>.gdlvl and <out>.probe.json (the route's events + a probe "watch": the four groups every 6 ticks + frames at
//   chosen seconds). Run: node tools/probe.js play file:<out>.gdlvl --events <out>.probe.json --launch (GD closed, his OK: LABS.md),
//   then read the objs lines (rotation per group per frame) and the shots (tools/fxvs.js turns .rgba into PNG).
"use strict";
const fs = require("fs"), path = require("path");
const { readGdlvl, writeGdlvl, GD } = require("./io.js");
const K = require("./scenekit.js");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

const VARIANTS = [
  { key: "A", group: 9101, ch: 990, rgb: [255, 40, 60], props: { 138: "1", 367: "2", 316: "10", 339: "1" } },
  { key: "B", group: 9102, ch: 991, rgb: [40, 220, 80], props: { 138: "1", 367: "2", 316: "10" } },
  { key: "C", group: 9103, ch: 992, rgb: [40, 120, 255], props: { 138: "1", 367: "1", 339: "1" } },
  { key: "D", group: 9104, ch: 993, rgb: [255, 210, 30], props: { 138: "1", 367: "2", 316: "10", 339: "1", 340: "90", 361: "5" } },
];
// v2 (run 1 showed 339 turns and 340 offsets, but a follower with no speed never moved): followers that MOVE, so their heading is
// the motion, and skis locked to P1 (901) that aim at a helper trailing him. All with 340 = -90 (a bar drawn along +x).
const VARIANTS_V2 = [
  { key: "A", group: 9111, ch: 990, rgb: [255, 40, 60], props: { 138: "1", 339: "1", 340: "-90", 298: "50000", 316: "1000" } },
  { key: "B", group: 9112, ch: 991, rgb: [40, 220, 80], props: { 138: "1", 339: "1", 340: "-90", 367: "1", 298: "50000" } },
  { key: "C", group: 9113, ch: 992, rgb: [40, 120, 255], props: { 138: "1", 339: "1", 340: "-90", 367: "2", 298: "50000", 316: "1000" } },
  { key: "D", group: 9114, ch: 993, rgb: [255, 210, 30], props: { 138: "1", 339: "1", 340: "-90", 292: "0.05", 298: "50000" } },
  // E: the bar locked to P1 (901 x + y), turned by its own 3016 that aims at helper H (a follower of P1 with a delay, so it trails him)
  { key: "E", group: 9115, ch: 994, rgb: [230, 60, 255], lock: true, aimAt: 9116, props: { 71: "9116", 339: "1", 340: "90" } },
  { key: "H", group: 9116, ch: 995, rgb: [255, 255, 255], helper: true, props: { 138: "1", 292: "0.08", 298: "50000" } },
  { key: "Z", group: 9117, ch: 996, rgb: [120, 120, 120], lock: true, control: true, props: null },   // control: locked to P1, never turned
];
const SHOT_S = [4, 8, 12, 16, 20, 24, 28, 32, 36];

function build(base, routeFile, out, set) {
  const VS = set || VARIANTS;
  const R = readGdlvl(base), lv = R.level;
  const route = JSON.parse(fs.readFileSync(routeFile, "utf8")), events = route.events || route;
  const run = GD.run(GD.makeWorld(lv.objects, lv.header), events), p0 = run.path[0];
  const add = [];
  const FX = require("./effects.js"), secs = run.path.length / 240 + 2;
  for (const v of VS) {
    add.push(K.colour(-40, v.ch, v.rgb, 0));
    // the ski: a long thin bar along +x with a dot at its front tip, so its heading reads in a frame (the helper: a small dot)
    if (v.helper) add.push(K.obj(497, p0.x, p0.y, { ch: v.ch, z: "T3", zo: 52, s: 0.25, groups: [v.group] }));
    else { add.push(K.obj(211, p0.x, p0.y, { ch: v.ch, z: "T3", zo: 50, sx: 1.6, sy: 0.12, groups: [v.group] }));
      add.push(K.obj(497, p0.x + 24, p0.y, { ch: v.ch, z: "T3", zo: 51, s: 0.35, groups: [v.group] })); }
    if (v.lock) add.push(FX.T.lockPlayer(-30, v.group, secs, { y: true }));
    // the Advanced Follow trigger, fired at the start and left running (as the rated ones: 64 / 67 / 96 / 116 / 507 set)
    if (v.props) add.push(K.trig(3016, -30, Object.assign({ 51: String(v.group), 64: "1", 67: "1", 96: "1", 116: "1", 507: "1" }, v.props)));
  }
  lv.objects.push(...add);
  R.rec && GD.setField(R.rec, "k2", "s", "GDLM Follow Lab");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out + ".gdlvl", R.rec, lv);
  const watch = { groups: VS.map(v => v.group), every: 6, ticks: [], shots: SHOT_S.map(s => s * 240), half: true };
  fs.writeFileSync(out + ".probe.json", JSON.stringify({ events, watch, variants: VS.map(v => ({ key: v.key, group: v.group, props: v.props, lock: !!v.lock })) }));
  return { objects: lv.objects.length, clears: run.done, secs: (run.path.length / 240).toFixed(1) };
}
// v3 (the ski check: 3016 moves EACH object of its group onto P1, so a multi-piece ski collapses to one point): ways to keep the
// shape (two skis at y +-2.8 and a tip at +21, as snowgd.js draws them at scale 1.4) while it turns with his motion.
//   W white  control: the lab 2 follower on the whole 3-piece group
//   R red    the same + the middle ski is the group's parent (key 274 = the group: "parent groups", 5879 rated objects use it)
//   G green  the same + key 279 = 1 on the middle ski (64,840 rated objects set it: maybe a parent / anchor flag)
//   B blue   an invisible one-object follower F (lab 2 setup) + the ski group locked to P1 (901 x + y) and turned by a rotate (1346)
//            in Follow mode (394 = 1) copying F's rotation (401 = F), about the middle ski (71 = its own group)
const FOLLOW = { 138: "1", 339: "1", 340: "-90", 298: "50000", 316: "1000" };
function buildV3(base, routeFile, out) {
  const R = readGdlvl(base), lv = R.level, FX = require("./effects.js");
  const route = JSON.parse(fs.readFileSync(routeFile, "utf8")), events = route.events || route;
  const run = GD.run(GD.makeWorld(lv.objects, lv.header), events), p0 = run.path[0], secs = run.path.length / 240 + 2;
  const add = [], groups = [];
  const ski = (g, ch, mid) => [   // two skis and a tip; mid = extra groups / props on the middle piece
    K.obj(211, p0.x, p0.y + 2.8, { ch, z: "T3", zo: 50, sx: 1.4, sy: 0.08, groups: [g] }),
    K.obj(211, p0.x, p0.y - 2.8, { ch, z: "T3", zo: 50, sx: 1.4, sy: 0.08, groups: [g].concat(mid.groups || []), props: mid.props }),
    K.obj(497, p0.x + 21, p0.y, { ch, z: "T3", zo: 51, s: 0.3, groups: [g] })];
  const F3016 = (g, extra) => K.trig(3016, -30, Object.assign({ 51: String(g), 64: "1", 67: "1", 96: "1", 116: "1", 507: "1" }, FOLLOW, extra || {}));
  const col = (ch, rgb) => add.push(K.colour(-40, ch, rgb, 0));
  // W control
  col(997, [255, 255, 255]); add.push(...ski(9201, 997, {}), F3016(9201)); groups.push({ key: "W", group: 9201 });
  // R parent groups 274 on the middle ski
  col(990, [255, 40, 60]); add.push(...ski(9202, 990, { props: { 274: "9202" } }), F3016(9202)); groups.push({ key: "R", group: 9202 });
  // G 279 = 1 on the middle ski
  col(991, [40, 220, 80]); add.push(...ski(9203, 991, { props: { 279: "1" } }), F3016(9203)); groups.push({ key: "G", group: 9203 });
  // B: F (9205, one dot) follows; skis (9204, middle also in 9206) locked to P1 and rotated in Follow mode copying F
  col(992, [40, 120, 255]); col(995, [255, 255, 255]);
  add.push(K.obj(497, p0.x, p0.y, { ch: 995, z: "T3", zo: 52, s: 0.15, groups: [9205], props: { 35: "0" } }), F3016(9205));
  add.push(...ski(9204, 992, { groups: [9206] }), FX.T.lockPlayer(-30, 9204, secs, { y: true }));
  add.push(K.trig(1346, -28, { 51: "9204", 71: "9206", 394: "1", 401: "9205", 10: String(+secs.toFixed(1)), 397: "1", 403: "0" }));
  groups.push({ key: "B", group: 9204 }, { key: "F", group: 9205 });
  lv.objects.push(...add);
  GD.setField(R.rec, "k2", "s", "GDLM Follow Lab");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out + ".gdlvl", R.rec, lv);
  const watch = { groups: groups.map(v => v.group), every: 6, ticks: [], shots: SHOT_S.map(s => s * 240), half: true };
  fs.writeFileSync(out + ".probe.json", JSON.stringify({ events, watch, variants: groups }));
  return { objects: lv.objects.length, clears: run.done, secs: (run.path.length / 240).toFixed(1), groups };
}
if (require.main === module && process.argv.includes("--v3")) {
  const out = arg("--out", "levels/lab/gdlm_follow_lab3");
  const r = buildV3(arg("--base", "levels/gdlm_snow_games_3d.gdlvl"), arg("--route", "levels/gdlm_snow_games_3d.planned.json"), out);
  console.log(`${out}.gdlvl: ${r.objects} objects, route clears in the sim: ${r.clears} (${r.secs} s); groups ${r.groups.map(g => g.key + " " + g.group).join(", ")}`);
} else if (require.main === module) {
  const v2 = process.argv.includes("--v2"), set = v2 ? VARIANTS_V2 : VARIANTS;
  const out = arg("--out", v2 ? "levels/lab/gdlm_follow_lab2" : "levels/lab/gdlm_follow_lab");
  const r = build(arg("--base", "levels/gdlm_snow_games_3d.gdlvl"), arg("--route", "levels/gdlm_snow_games_3d.planned.json"), out, set);
  console.log(`${out}.gdlvl: ${r.objects} objects, route clears in the sim: ${r.clears} (${r.secs} s); ${out}.probe.json (watch groups ${set.map(v => v.group).join(", ")})`);
}
module.exports = { build, buildV3, VARIANTS, VARIANTS_V2 };
