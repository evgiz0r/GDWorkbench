#!/usr/bin/env node
// node tools/backdroplab.js [--round 2|3] [--out levels/lab/gdlm_backdrop_lab.gdlvl] [--shots]   (round 2: the depth background in SCHEMES; round 3: the HELL ladder, calm -> fast)
//   -> the BACKDROP LAB: the same foreground (a shelf, a step, a hanging piece, two spikes: nested frames, void palette)
//      in front of five backgrounds, one wide station each. Auto, no click. --shots renders each station (shoot.js
//      --shapes) -> local/shots/backdrop_lab/.
//
// Evgeni (2026-11-28): "we could really project the vibe with effects, the layout and layoutdeco is like the book we need
// to 'color' around to provide the vibe. our backgrounds are pretty weak so far too." What a background can do beyond a
// row of far shapes (DECOART.md "Backgrounds that carry the vibe"):
//   1 today        our theme backdrop as now: stars and far mountains on a flat sky
//   2 depth        a sky that brightens to the horizon, three ranges fading with distance (aerial perspective),
//                  two big moons: the space has a far, a middle and a near
//   3 light + fog  one light source: shafts from it, fog banks low over the ground, the structures against the light
//   4 graphic      a bold designed backdrop: a huge striped disk on the horizon, a perspective grid floor, sharp edges
//   5 a place      a ruined far structure (arches, towers) with a few lit windows and a glow behind it: a story place
// Calm by the house rule: nothing here flashes; everything is still or drifts (in GD a lock-to-camera parallax makes
// the layers move apart).
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js"), B = require("./blockdesigns.js"), D = require("./structdesign.js"), SD = require("./spikedesign.js");
const { grad } = require("./glowlab.js");
const ROOT = path.join(__dirname, "..");

const STEP = 30 * 30, X0 = 20 * 30, TOP = 480;   // a station every 30 blocks, the view about 27 wide x 15 high at zoom 0.7
// backdrop channels: sky top / horizon, three ranges far -> near, light (blending), fog (blending, see-through), lit
let CH = { top: 900, hor: 901, far: 902, mid: 903, near: 904, light: 905, fog: 906, lit: 907, moon: 908, line: 909, label: 910 };
const COL = { top: [6, 4, 20], hor: [70, 40, 120], far: [52, 32, 96], mid: [32, 18, 64], near: [16, 8, 34], light: [200, 150, 255],
  fog: [150, 110, 220], lit: [255, 210, 140], moon: [230, 210, 255], line: [200, 90, 255], label: [210, 220, 235] };
// ROUND 2 (Evgeni 2026-11-29 on round 1: "background 2 is somewhat the most solid. it is 'clear' in its contrast view. with
// crisp separation of objects (doesnt look pixelated). the colors are not amazing as its close to the blocks but its
// decent"): the depth background in colour schemes further from the void blocks' purple. Each scheme: the sky top,
// the horizon, three ranges far -> near, the light / fog, the moons. --round 2 builds these instead of STYLES.
const SCHEMES = {
  "purple (round 1)": { top: [6, 4, 20], hor: [70, 40, 120], far: [52, 32, 96], mid: [32, 18, 64], near: [16, 8, 34], light: [200, 150, 255], fog: [150, 110, 220], moon: [230, 210, 255] },
  "teal night": { top: [2, 10, 16], hor: [20, 90, 100], far: [16, 66, 76], mid: [8, 40, 50], near: [3, 16, 22], light: [120, 240, 230], fog: [80, 190, 190], moon: [220, 255, 250] },
  "ember dusk": { top: [10, 4, 8], hor: [150, 60, 30], far: [96, 40, 30], mid: [52, 20, 22], near: [20, 8, 12], light: [255, 170, 90], fog: [230, 120, 70], moon: [255, 225, 180] },
  "cold dawn": { top: [10, 16, 34], hor: [150, 170, 200], far: [96, 112, 150], mid: [52, 62, 96], near: [18, 22, 40], light: [235, 240, 255], fog: [200, 210, 240], moon: [255, 255, 255] },
  "green haze": { top: [4, 10, 6], hor: [70, 110, 60], far: [44, 74, 44], mid: [24, 44, 28], near: [8, 18, 12], light: [200, 255, 170], fog: [150, 210, 130], moon: [235, 255, 220] },
};
// ROUND 3 (Evgeni 2026-11-29: "For hellish theme with need hellish colors or something of the sort most/almost all the way.
// For softer music like in the beginning we can think to put something softer, but for the speedy we need more hellish and
// faster paced deco"): the depth background as a HELL LADDER, one rung per song energy. Every rung stays hellish (reds on
// black, never a cool colour); the energy rises with the rung: horizon heat, embers (count + drift speed), a lava glow on
// the ground, flame tongues behind the far range, ember streaks. Calm: nothing flashes, embers only drift (bob triggers),
// faster on the higher rungs. lvl = 0 (calm intro) .. 4 (fastest part).
const HELL = {
  "calm smoulder": { lvl: 0, top: [8, 3, 6], hor: [70, 22, 24], far: [48, 16, 20], mid: [28, 9, 13], near: [12, 4, 7], light: [200, 90, 70], fog: [140, 50, 45], moon: [230, 150, 120], lit: [255, 140, 80], line: [180, 50, 30] },
  "embers": { lvl: 1, top: [10, 2, 4], hor: [110, 28, 18], far: [70, 18, 16], mid: [38, 9, 10], near: [14, 3, 5], light: [255, 110, 60], fog: [180, 60, 40], moon: [255, 170, 110], lit: [255, 150, 70], line: [220, 60, 25] },
  "hellfire": { lvl: 2, top: [14, 2, 2], hor: [170, 36, 12], far: [90, 16, 10], mid: [40, 6, 6], near: [10, 2, 2], light: [255, 120, 40], fog: [220, 70, 30], moon: [255, 200, 120], lit: [255, 170, 60], line: [255, 80, 20] },
  "inferno": { lvl: 3, top: [24, 4, 2], hor: [230, 80, 16], far: [120, 26, 10], mid: [50, 8, 4], near: [8, 1, 1], light: [255, 160, 50], fog: [255, 100, 30], moon: [255, 230, 150], lit: [255, 200, 80], line: [255, 110, 20] },
  "inferno, fast": { lvl: 4, top: [30, 4, 2], hor: [255, 110, 20], far: [140, 30, 10], mid: [56, 8, 4], near: [6, 1, 1], light: [255, 180, 60], fog: [255, 120, 30], moon: [255, 240, 170], lit: [255, 220, 110], line: [255, 130, 30] },
};
// what a rung adds on top of the depth background (lvl 0..4); group g = this station's ember group
function hellExtras(L, x0, x1, out, g) {
  const R = K.rng(31 + L);
  if (L >= 3) for (let x = x0 + 20; x < x1; x += 70 + R() * 90)   // flame tongues rising behind the far range
    out.push(grad([x, 60, x + 30 + R() * 40, 160 + R() * 60 * (L - 2)], "S", CH.line, "B5", -11));
  if (L >= 2) out.push(grad([x0, 0, x1, 40 + 25 * L], "S", CH.light, "B3", -5));   // lava glow on the ground
  const dens = [0, 1, 2.2, 3.5, 5.5][L];
  if (dens) out.push(...K.motes(x0, x1, { ch: CH.lit, z: "B3", y0: 30, y1: 430, density: dens, seed: 40 + L, sMin: 0.12, sMax: 0.35, group: g }));
  if (L >= 4) for (let x = x0 + 40; x < x1; x += 60 + R() * 70)   // ember streaks
    out.push(K.obj(1753, x, 80 + R() * 300, { ch: CH.lit, z: "B3", zo: 1, sx: 0.4 + R() * 0.5, rot: -70, groups: [g] }));
  if (dens) { const secs = [0, 3, 2.2, 1.6, 1.1][L]; out.push(...K.bob(x0 - 300, x1, g, 12 + 4 * L, secs * 311, secs)); }   // drift: faster on higher rungs
}
const DEFS = {}; for (const [k, ch] of Object.entries(CH)) DEFS[ch] = Object.assign({ rgb: COL[k] }, k === "light" ? { blend: true, opacity: 0.5 } : k === "fog" ? { blend: true, opacity: 0.35 } : {});

const sq = (x0, y0, x1, y1, ch, z = "B4", zo = 0, extra = {}) => K.obj(211, (x0 + x1) / 2, (y0 + y1) / 2, Object.assign({ ch, z, zo, sx: (x1 - x0) / 30, sy: (y1 - y0) / 30 }, extra));
// the sky: a flat top colour with a big gradient of the horizon colour rising from the ground
const sky = (x0, x1, out, h = 330) => { out.push(sq(x0, 0, x1, TOP + 60, CH.top, "B5", -20)); out.push(grad([x0, 0, x1, h], "S", CH.hor, "B5", -19)); };
// a range of hills: a run of turned squares and slopes along a jagged top line, filled down to the ground
function range(x0, x1, yb, amp, ch, z, zo, R, step = 60) {
  const out = []; let x = x0;
  while (x < x1) { const w = step * (0.6 + R()), h = yb + amp * R();
    out.push(sq(x, 0, x + w, h, ch, z, zo));
    out.push(K.obj(693, x + w + h * 0.25 - 0.5, h / 2, { ch, z, zo, sx: h / 2 / 30, sy: h / 30, flipX: true }));   // a slope down on the right (693 rises to the right; flipX falls)
    out.push(K.obj(693, x - h * 0.25 + 0.5, h / 2, { ch, z, zo, sx: h / 2 / 30, sy: h / 30 }));
    x += w + h * 0.3; }
  return out;
}
const STYLES = {
  today: { note: "stars and far mountains on a flat sky (our theme backdrop)", draw(x0, x1, out) {
    out.push(sq(x0, 0, x1, TOP + 60, CH.top, "B5", -20));
    out.push(...K.starfield(x0, x1, { ch: CH.lit, y0: 200, y1: 450, density: 3, seed: 3 }));
    out.push(...require("./decokit.js").backdrop(x0, x1, { far: CH.far, mid: CH.mid, seed: 5 })); } },
  depth: { note: "a sky bright at the horizon, three ranges fading with distance, two moons", draw(x0, x1, out) {
    const R = K.rng(11); sky(x0, x1, out);
    out.push(K.obj(1764, x0 + 620, 400, { ch: CH.light, z: "B5", zo: -15, s: 26 }), K.obj(1764, x0 + 620, 400, { ch: CH.moon, z: "B5", zo: -14, s: 9 }));
    out.push(K.obj(1764, x0 + 760, 330, { ch: CH.light, z: "B5", zo: -15, s: 14 }), K.obj(1764, x0 + 760, 330, { ch: CH.moon, z: "B5", zo: -14, s: 4.5, hsv: "0a1a0.8a0a0" }));
    out.push(...range(x0, x1, 120, 90, CH.far, "B5", -10, R, 90), ...range(x0, x1, 70, 60, CH.mid, "B4", -8, R, 70), ...range(x0, x1, 25, 40, CH.near, "B3", -6, R, 50));
    out.push(grad([x0, 60, x1, 150], "S", CH.fog, "B4", -9)); } },
  "light + fog": { note: "one light source: shafts from it, fog banks over the ground", draw(x0, x1, out) {
    const R = K.rng(23); sky(x0, x1, out, 260);
    const lx = x0 + 600, ly = TOP + 20;
    out.push(K.obj(1764, lx, ly, { ch: CH.light, z: "B5", zo: -15, s: 22 }));
    for (let k = 0; k < 7; k++) { const a = -60 + k * 20 + (R() - 0.5) * 8, len = 520, w = 14 + R() * 26;   // shafts fanning down from the light
      out.push(K.obj(1293, lx + Math.sin(a * Math.PI / 180) * len / 2, ly - Math.cos(a * Math.PI / 180) * len / 2, { ch: CH.light, z: "B5", zo: -12, sx: w / 15, sy: len / 30, rot: a, flipY: true })); }
    out.push(...range(x0, x1, 60, 70, CH.mid, "B4", -8, R, 80));
    for (const [y, h] of [[20, 70], [70, 50], [0, 40]]) out.push(grad([x0, y, x1, y + h], "S", CH.fog, "B3", -5));
    out.push(grad([x0, 0, x1, 120], "S", CH.fog, "B1", 1)); } },
  graphic: { note: "a huge striped disk on the horizon, a perspective grid floor", draw(x0, x1, out) {
    out.push(sq(x0, 0, x1, TOP + 60, CH.top, "B5", -20)); out.push(grad([x0, 90, x1, 300], "S", CH.hor, "B5", -19));
    const cx = x0 + 560, cy = 170;
    out.push(K.obj(1764, cx, cy, { ch: CH.light, z: "B5", zo: -16, s: 34 }), K.obj(1764, cx, cy, { ch: CH.lit, z: "B5", zo: -15, s: 23 }));
    for (let k = 0; k < 6; k++) out.push(sq(cx - 200, cy - 80 + k * 22 - k * k * 1.2, cx + 200, cy - 80 + k * 22 - k * k * 1.2 + 6 - k * 0.8, CH.top, "B5", -14));   // stripes cut into the lower half
    out.push(sq(x0, 0, x1, 90, CH.near, "B4", -10));                                                                                  // the floor plane
    for (let k = 0; k < 6; k++) { const y = 90 - 90 * Math.pow(k / 6, 0.6); out.push(sq(x0, y - 1, x1, y + 1, CH.line, "B4", -9)); }  // horizontal lines closer together far off
    for (let k = -6; k <= 4; k++) { const xb = cx + k * 70, xt = cx + k * 18, len = Math.hypot(xb - xt, 90), a = Math.atan2(xb - xt, 90) * 180 / Math.PI;
      out.push(sq((xb + xt) / 2 - 1, 45 - len / 2, (xb + xt) / 2 + 1, 45 + len / 2, CH.line, "B4", -9, { rot: a })); } } },
  "a place": { note: "a ruined far structure with a few lit windows and a glow behind it", draw(x0, x1, out) {
    const R = K.rng(31); sky(x0, x1, out, 280);
    const cx = x0 + 660;
    out.push(K.obj(1764, cx, 150, { ch: CH.light, z: "B5", zo: -15, s: 30 }));
    out.push(...range(x0, x1, 40, 30, CH.mid, "B4", -8, R, 90));
    // a ruin: a wide base, three arches, two towers (one broken), a few warm windows
    out.push(sq(cx - 230, 0, cx + 230, 110, CH.far, "B4", -11));
    for (const dx of [-140, 0, 140]) { out.push(sq(cx + dx - 32, 0, cx + dx + 32, 70, CH.top, "B4", -10)); out.push(K.obj(1764, cx + dx, 70, { ch: CH.top, z: "B4", zo: -10, s: 64 / 8 })); }
    out.push(sq(cx - 230, 110, cx - 160, 330, CH.far, "B4", -11), sq(cx + 160, 110, cx + 230, 250, CH.far, "B4", -11));
    out.push(K.obj(693, cx + 195, 262, { ch: CH.far, z: "B4", zo: -11, sx: 70 / 30, sy: 24 / 30 }));
    for (const [x, y] of [[-195, 290], [-195, 230], [195, 200], [-60, 90], [60, 90]]) out.push(sq(cx + x - 6, y - 9, cx + x + 6, y + 9, CH.lit, "B4", -9));
    out.push(grad([x0, 0, x1, 90], "S", CH.fog, "B3", -5)); } },
};

const CH0 = Object.assign({}, CH);
function build(o = {}) {
  const { GD } = require("./io.js");
  // round 3: charred blocks with ember lines (Evgeni 2026-11-29: the void purple blocks on a red sky are "the ugliest red on
// purple"); a backdrop is judged with blocks of its own theme, not one fixed palette
const HELLBLK = Object.assign({}, B.PAL.fire, { base: [26, 8, 8], deep: [12, 3, 4], shadow: [6, 1, 2], inline: [4, 0, 0], inner: [200, 70, 30], line: [255, 120, 40] });
  // o.blocks "void": round 3 as first shown (the purple-on-red he called ugliest; tools/decotaste.js keeps it as a bad example)
  const P = B.channels(o.round === 3 && o.blocks !== "void" ? HELLBLK : B.PAL.void, 950), SP = SD.palette(o.round === 3 && o.blocks !== "void" ? "gold" : "hazwhite" in B.PAL ? "hazwhite" : "fire", 870);
  const objs = [], stations = [];
  const round2 = o.round >= 2, SET = o.round === 3 ? HELL : SCHEMES, list = round2 ? Object.keys(SET).map(n => [n, STYLES.depth]) : Object.entries(STYLES), extra = {};
  list.forEach(([name, S], i) => {
    if (round2) { const base = 800 + i * 12; CH = {}; Object.keys(CH0).forEach((k, j) => CH[k] = base + j);
      const col = Object.assign({}, COL, SET[name]); for (const [k, ch] of Object.entries(CH)) extra[ch] = Object.assign({ rgb: col[k] }, k === "light" ? { blend: true, opacity: 0.5 } : k === "fog" ? { blend: true, opacity: 0.35 } : {}); }
    const x0 = X0 + i * STEP, x1 = x0 + STEP, c0 = Math.round(x0 / 30) + 9, blocks = [];
    S.draw(x0, x1, objs);
    if (o.round === 3) hellExtras(SET[name].lvl, x0, x1, objs, 700 + i);
    const cells = [...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(c => [[c, 4], [c, 5]]), ...[5, 6, 7].flatMap(c => [[c, 6], [c, 7]]), ...[1, 2, 3].map(c => [c, 11]), [2, 10], [3, 10]];
    for (const [c, r] of cells) { const b = K.obj(1, (c0 + c) * 30 + 15, r * 30 + 15, { props: { 96: "1" } }); objs.push(b); blocks.push({ id: 1, x: b.x, y: b.y }); }
    objs.push(...D.dress(blocks, "nested frames", P.C, { interior: false, effects: ["depth"] }));
    for (const c of [2, 3]) { const h = K.obj(8, (c0 + c) * 30 + 15, 6 * 30 + 15, { ch: SP.C.line, props: { 96: "1" } }); delete h.props[155]; objs.push(h, ...SD.dress(h, "layers", SP.C)); }
    const cx = (c0 + 4) * 30;
    objs.push(K.text(cx, 14.6 * 30, `${i + 1} ${name}`, 0.5, { ch: CH.label, z: "T1" }));
    stations.push({ name, x: cx, note: o.round === 3 ? "hell rung " + SET[name].lvl : round2 ? "depth, " + name : S.note });
  });
  const end = X0 + stations.length * STEP + 300;
  objs.push(K.zoom(5, 0.7, 0), K.obj(1764, end, 1200, {}));
  CH = CH0;
  const defs = Object.assign({}, P.defs, SP.defs, DEFS, extra, o.round === 3 ? { 1000: [8, 2, 2], 1001: [20, 5, 5], 1009: [20, 5, 5] } : { 1000: COL.top, 1001: COL.near, 1009: COL.near });
  for (const k of [1000, 1001, 1009]) defs[k] = { rgb: defs[k] };
  const header = K.channels(GD.DEFAULT_HEADER, defs);
  const objStr = q => { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
    for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6", "155"].includes(k)) s += `,${k},${v}`; return s; };
  const lvl = GD.parseLevel(header + ";" + objs.map(objStr).join(";") + ";");
  return { lvl, run: GD.run(GD.makeWorld(lvl.objects, lvl.header), []), stations };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD, writeGdlvl } = require("./io.js");
  const round = +opt("--round", 1), b = build({ round });
  const out = path.resolve(opt("--out", path.join(ROOT, "levels", "lab", round >= 2 ? "gdlm_backdrop_lab" + round + ".gdlvl" : "gdlm_backdrop_lab.gdlvl")));
  const rec = GD.newRecord("GDLM backdrop lab", "Five backgrounds behind the same structures (auto). Made by humans, with Claude");
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, b.lvl);
  const p = b.run.path, tOf = x => { const i = p.findIndex(s => s.x >= x); return (i < 0 ? p.length - 1 : i) / 240; };
  console.log(`-> ${out}: ${b.stations.length} stations, ${(p.length / 240).toFixed(1)} s, ${b.run.dead ? "DIES " + (b.run.why || "") : "clears with no press"}`);
  const at = b.stations.map(s => +tOf(s.x - 200).toFixed(2));
  b.stations.forEach((s, i) => console.log(`  ${i + 1} ${s.name.padEnd(12)} t ${at[i]} s  ${s.note}`));
  if (a.includes("--shots")) {
    const dir = path.join(ROOT, "local", "shots", round >= 2 ? "backdrop_lab" + round : "backdrop_lab"); fs.mkdirSync(dir, { recursive: true });
    require("child_process").execFileSync("node", [path.join(__dirname, "shoot.js"), out, "--at", at.join(","), "--shapes", "--out", dir], { stdio: "inherit", windowsHide: true });
    console.log("shots -> " + dir);
  }
}
module.exports = { STYLES, SCHEMES, HELL, build };
