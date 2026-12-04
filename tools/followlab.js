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
if (require.main === module) {
  const v2 = process.argv.includes("--v2"), set = v2 ? VARIANTS_V2 : VARIANTS;
  const out = arg("--out", v2 ? "levels/lab/gdlm_follow_lab2" : "levels/lab/gdlm_follow_lab");
  const r = build(arg("--base", "levels/gdlm_snow_games_3d.gdlvl"), arg("--route", "levels/gdlm_snow_games_3d.planned.json"), out, set);
  console.log(`${out}.gdlvl: ${r.objects} objects, route clears in the sim: ${r.clears} (${r.secs} s); ${out}.probe.json (watch groups ${set.map(v => v.group).join(", ")})`);
}
module.exports = { build, VARIANTS, VARIANTS_V2 };
