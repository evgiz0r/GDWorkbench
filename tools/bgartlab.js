#!/usr/bin/env node
// node tools/bgartlab.js [--scenes meadow,forest,city,hell,snow] [--out levels/lab/gdlm_bgart_lab.gdlvl] [--shots] [--still]
//   -> the BACKGROUND ART LAB: one station per tools/bgart.js scene, the same small foreground in front of each (a block
//      shelf and two spikes in black, the hazard look C), auto, no click. Each scene fades in at its station, its layers
//      locked to the player at their own parallax rates. --shots renders two frames per station (shoot.js --shapes) ->
//      local/shots/bgart_lab/. --still = no parallax (to judge the drawing alone).
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js"), BA = require("./bgart.js");
const ROOT = path.join(__dirname, "..");
const STEP = 70 * 30, X0 = 30 * 30;

function build(o = {}) {
  const { GD } = require("./io.js");
  const names = o.scenes || Object.keys(BA.SCENES), objs = [], stations = [], defs = {};
  names.forEach((name, i) => {
    const x0 = X0 + i * STEP, x1 = x0 + STEP - 300, ch0 = 520 + i * 20, g0 = 6100 + i * 20;
    const sc = BA.scene(name, x0, x1, { ch0, g0, seed: 11 + i, order: i, fade: [x0, x1 + 300], mods: o.still ? false : undefined, xLock: x0 - 900 });
    objs.push(...sc.objects); Object.assign(defs, sc.channels);
    // sky + ground for this station
    const near = BA.layerColour(BA.SCENES[name].pal, BA.SCENES[name].layers[BA.SCENES[name].layers.length - 1]).map(v => Math.round(v * 0.55));
    objs.push(...K.palette(x0 - 820, { 1000: sc.sky, 1001: near, 1009: near.map(v => Math.round(v * 0.7)) }, 0.8));
    // the foreground: a shelf of black blocks with a lit edge and two black spikes with a white rim (hazard look C)
    const c0 = Math.round(x0 / 30) + 14;
    for (const [c, r] of [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [4, 4], [5, 4], [5, 5]]) objs.push(K.obj(1, (c0 + c) * 30 + 15, r * 30 + 15, { ch: 990, ch2: 991, z: "T1", props: { 96: "1" } }),   // play on T1: with no key 24 GD drew it under the B3 scenery (PC run 12-14)
      K.obj(211, (c0 + c) * 30 + 15, r * 30 + 15, { ch: 992, z: "T1", zo: -2 }));   // a solid square behind: GD's block 1 fill fades to see-through at its foot (laptop run 12-14)
    // the shelf hangs: two chains up out of the view, so it never floats on nothing (Evgeni 12-14: "some objects are in the air")
    for (const c of [0, 5]) for (let r = c === 5 ? 6 : 4; r < 14; r++) objs.push(K.obj(211, (c0 + c) * 30 + 15, r * 30 + 15, { ch: 992, z: "T1", zo: -3, sx: 4 / 30 }), K.obj(211, (c0 + c) * 30 + 15, r * 30 + 22, { ch: 990, z: "T1", zo: -2, sx: 8 / 30, sy: 4 / 30 }));
    for (const c of [1, 2]) objs.push(K.obj(8, (c0 + c) * 30 + 15, 4 * 30 + 15, { ch: 992, ch2: 993, z: "T2" }));
    objs.push(K.text((c0 + 3) * 30, 11 * 30, `${i + 1} ${name}`, 0.5, { ch: 994, z: "T1" }));
    stations.push({ name, x: x0, count: sc.count, note: sc.note });
  });
  Object.assign(defs, { 995: { rgb: [62, 64, 74] }, 996: { rgb: [44, 46, 54] }, 990: { rgb: [70, 72, 82] }, 991: { rgb: [235, 235, 240] }, 992: { rgb: [0, 0, 0] }, 993: { rgb: [255, 255, 255] }, 994: { rgb: [235, 235, 240] } });
  const end = X0 + names.length * STEP + 300;
  // GD's own ground and middleground off (2899 keys 161 / 195, as structdeco's floor does): the scenes' near layers are the ground
  // a floor of our own under the play (Evgeni: "some kind of structure on the ground to see it fits"): 3 rows of plain squares
  // in a dark stone colour with a lit top line, one 30-unit piece each (GD culls by centre), and a platform with a step per station
  for (let c = 0; c * 30 < end + 600; c++) { const x = c * 30 + 15;
    // the floor is ONE row of the play's own block (Evgeni 2026-12-13: "the ground should be the same texture ... as the rest of
    // the blocks"), top on GD's hidden ground: each scene's "under" row shows below it
    objs.push(K.obj(1, x, -15, { ch: 990, ch2: 991, z: "T1", props: { 64: "1", 67: "1" } }), K.obj(211, x, -15, { ch: 992, z: "T1", zo: -2 })); }
  names.forEach((name, i) => { const c0 = Math.round((X0 + i * STEP) / 30) + 32;
    // deco squares (the lab is an auto run with no press): a block shape with a lit top edge, as a structure would sit
    for (const [c, r] of [[0, 0], [1, 0], [2, 0], [3, 0], [2, 1], [3, 1], [3, 2], [9, 0], [10, 0], [11, 0], [10, 1]]) {
      objs.push(K.obj(211, (c0 + c) * 30 + 15, r * 30 + 15, { ch: 990, z: "T1", zo: 2 }));
      objs.push(K.obj(211, (c0 + c) * 30 + 15, r * 30 + 28.5, { ch: 991, z: "T1", zo: 3, sy: 3 / 30 })); } });
  objs.push(K.zoom(5, 0.7, 0), K.trig(2899, -2, { 161: "1", 195: "1" }), K.obj(1764, end, 1200, {}));
  for (const k of [1000, 1001, 1009]) defs[k] = { rgb: [20, 20, 30] };
  const header = K.channels(GD.DEFAULT_HEADER, defs);
  const objStr = q => { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
    for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6", "155"].includes(k)) s += `,${k},${v}`; return s; };
  const lvl = GD.parseLevel(header + ";" + objs.map(objStr).join(";") + ";");
  return { lvl, run: GD.run(GD.makeWorld(lvl.objects, lvl.header), []), stations };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD, writeGdlvl } = require("./io.js");
  const b = build({ scenes: opt("--scenes") ? opt("--scenes").split(",") : null, still: a.includes("--still") });
  const out = path.resolve(opt("--out", path.join(ROOT, "levels", "lab", "gdlm_bgart_lab.gdlvl")));
  const rec = GD.newRecord("GDLM bgart lab", "Background art kit: drawn trees, clouds, cities, hills in layers (auto). Made by evgiz0r");
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, b.lvl);
  const p = b.run.path, tOf = x => { const i = p.findIndex(s => s.x >= x); return (i < 0 ? p.length - 1 : i) / 240; };
  console.log(`-> ${out}: ${b.stations.length} stations, ${b.lvl.objects.length} objects, ${(p.length / 240).toFixed(1)} s, ${b.run.dead ? "DIES " + (b.run.why || "") : "clears with no press"}`);
  const at = [];
  b.stations.forEach((s, i) => { const t = +tOf(s.x + 300).toFixed(2), t2 = +tOf(s.x + 1300).toFixed(2); at.push(t, t2);
    console.log(`  ${i + 1} ${s.name.padEnd(8)} t ${t} / ${t2} s  ${s.count} objects  ${s.note}`); });
  if (a.includes("--shots")) {
    const dir = path.resolve(opt("--dir", path.join(ROOT, "local", "shots", "bgart_lab"))); fs.mkdirSync(dir, { recursive: true });
    require("child_process").execFileSync("node", [path.join(__dirname, "shoot.js"), out, "--at", at.join(","), "--shapes", "--out", dir], { stdio: "inherit", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
    console.log("shots -> " + dir);
  }
}
module.exports = { build };
