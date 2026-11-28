#!/usr/bin/env node
// node tools/asymlab.js [--out levels/lab/gdlm_asym_lab.gdlvl] [--shots]
//   -> the ASYMMETRY LAB: the same small obstacles (a spike on a shelf, a step up, a drop, a triple) dressed symmetric
//      (as our deco does today) and asymmetric in five ways, side by side, for Evgeni to pick from. Auto, no click: the
//      cube runs on the ground under raised shelves, so every station is seen whole. --shots renders each station
//      (shoot.js --shapes) and stitches one sheet -> local/shots/asym_lab/sheet.png.
//
// Evgeni (2026-11-28): "i wanna think how assymetrical structures around spikes or blocks can help". The ideas, one per
// station (DECOART.md "Asymmetry around obstacles"):
//   1 symmetric      today's look: the same frame on both sides of the spike -- the baseline
//   2 heavy behind   a big slanted mass after the spike, a light edge before it: the shape says "this way, over"
//   3 narrows in     a run of steps on the shelf that shrinks toward the take-off block: the timing cue is in the shape
//   4 own crowns     a triple where each spike wears a different crown and a different shadow: not copy-pasted
//   5 leans up       before a step up, the deco tilts upward (rising wedges): the rise is announced
//   6 leans down     after a drop, the deco hangs and tilts down (falling wedges): the fall reads as motion
// Every piece is decoration (211 squares, 693 right triangles); the gameplay objects are the same in every station
// family, so only the look changes. Colours: the void palette (blockdesigns.js), as Two Moons uses.
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js"), BD = require("./blockdesigns.js");
const ROOT = path.join(__dirname, "..");

const ROLES = ["base", "deep", "inner", "line", "inline", "glow", "hi", "shadow", "detail", "core"];
const C = {}, DEFS = {};
ROLES.forEach((r, i) => { C[r] = 933 + i; DEFS[933 + i] = Object.assign({ rgb: BD.PAL.void[r] }, r === "glow" ? { opacity: 0.6, blend: true } : {}); });

const STEP = 420, X0 = 600, SHELF = 120;   // a station every 14 blocks; the shelf top 4 blocks up (the cube runs under it)
const play = [], deco = [];
const sq = (x0, y0, x1, y1, ch, z = "T1", zo = 4, hsv) => deco.push(K.obj(211, (x0 + x1) / 2, (y0 + y1) / 2, { ch, z, zo, sx: (x1 - x0) / 30, sy: (y1 - y0) / 30, hsv }));
// a right triangle filling the box: "ur" right angle bottom-right (rises to the right), "ul" rises to the left,
// "dr" / "dl" the same hanging (right angle at the top)
const tri = (x0, y0, x1, y1, kind, ch, z = "T1", zo = 4, hsv) => deco.push(K.obj(693, (x0 + x1) / 2, (y0 + y1) / 2,
  { ch, z, zo, sx: (x1 - x0) / 30, sy: (y1 - y0) / 30, flipX: kind[1] === "l", flipY: kind[0] === "d", hsv }));
// a play block dressed as our structures are: outline, body, the inline inside it; glow off (key 96)
function block(x, y) {
  play.push(K.obj(1, x, y, { props: { 96: "1" } }));
}
// a run of blocks [c0, c1] at row top y (cell tops), dressed as one piece
function shelf(x0, x1, top, rows = 1) {
  for (let x = x0 + 15; x < x1; x += 30) for (let r = 0; r < rows; r++) block(x, top - 15 - 30 * r);
  const y0 = top - 30 * rows;
  sq(x0, y0, x1, top, C.line, "T1", 4); sq(x0 + 2.4, y0 + 2.4, x1 - 2.4, top - 2.4, C.base, "T1", 5);
  sq(x0 + 6, y0 + 6, x1 - 6, top - 6, C.inline, "T1", 6); sq(x0 + 7.8, y0 + 7.8, x1 - 7.8, top - 7.8, C.base, "T1", 7);
}
const spike = (x, y) => play.push(K.obj(8, x, y, { ch: C.line, props: { 96: "1" } }));
const label = (x, t, sub) => { deco.push(K.text(x, SHELF + 175, t, 0.5, { ch: C.detail, z: 5 })); if (sub) deco.push(K.text(x, SHELF + 145, sub, 0.3, { ch: C.inner, z: 5 })); };
// a lit wedge: the line-colour copy 3 units up behind the dark one, so a bright edge runs along the slant
const litTri = (x0, y0, x1, y1, kind, zo = 2) => { const up = kind[0] === "d" ? -3 : 3;
  tri(x0, y0 + up, x1, y1 + up, kind, C.line, "B1", zo - 1); tri(x0, y0, x1, y1, kind, C.deep, "B1", zo); };

const stations = [];
function station(name, sub, f) { const x = X0 + stations.length * STEP; stations.push({ name, x }); f(x); label(x, `${stations.length} ${name}`, sub); }

// 1 symmetric: the frame the same on both sides
station("symmetric", "today: the same both sides", x => {
  shelf(x - 105, x + 105, SHELF); spike(x, SHELF + 15);
  for (const s of [-1, 1]) { sq(x + s * 75 - 6, SHELF, x + s * 75 + 6, SHELF + 48, C.deep, "B1", 2); sq(x + s * 75 - 6, SHELF + 48, x + s * 75 + 6, SHELF + 51, C.line, "B1", 3); }
});
// 2 heavy behind: a big slanted mass after the spike, a thin lip before it
station("heavy behind", "mass after the spike, light before", x => {
  shelf(x - 105, x + 105, SHELF); spike(x, SHELF + 15);
  litTri(x + 20, SHELF, x + 105, SHELF + 75, "ur");
  tri(x + 40, SHELF, x + 97, SHELF + 50, "ur", C.base, "B1", 3);
  sq(x - 100, SHELF, x - 70, SHELF + 4, C.line, "B1", 3);
});
// 3 narrows in: steps on the shelf shrinking toward the take-off block
station("narrows in", "the shape counts down to the jump", x => {
  shelf(x - 135, x + 105, SHELF); spike(x, SHELF + 15);
  const take = x - 45;  // the take-off: about 1.5 blocks before the spike at 1x
  [[x - 135, 36], [x - 105, 26], [x - 81, 17], [x - 63, 9]].forEach(([x0, h], i, a) => {
    const x1 = i + 1 < a.length ? a[i + 1][0] : take;
    sq(x0, SHELF, x1, SHELF + h, C.deep, "B1", 2); sq(x0, SHELF + h, x1, SHELF + h + 2.4, C.line, "B1", 3); });
  tri(take - 12, SHELF, take, SHELF + 9, "ul", C.line, "B1", 3);
});
// 4 own crowns: a triple, each spike different
station("own crowns", "three spikes, three crowns", x => {
  shelf(x - 105, x + 105, SHELF); [-30, 0, 30].forEach(d => spike(x + d, SHELF + 15));
  // left: a small inner spike; middle: a dot near the tip and a tall back plate; right: a short bar and a slanted shadow
  tri(x - 36, SHELF + 2, x - 30, SHELF + 16, "ur", C.inner, "T1", 9); tri(x - 30, SHELF + 2, x - 24, SHELF + 16, "ul", C.inner, "T1", 9);
  deco.push(K.obj(1764, x, SHELF + 20, { ch: C.detail, z: "T1", zo: 9 }));
  sq(x - 9, SHELF, x + 9, SHELF + 54, C.deep, "B1", 2); sq(x - 9, SHELF + 54, x + 9, SHELF + 57, C.line, "B1", 3);
  sq(x + 24, SHELF + 6, x + 36, SHELF + 9, C.hi, "T1", 9);
  tri(x + 36, SHELF, x + 75, SHELF + 30, "dl", C.shadow, "B1", 2);
});
// 5 leans up: before a step up, wedges tilt upward
station("leans up", "the rise is announced", x => {
  shelf(x - 120, x - 15, SHELF); shelf(x - 15, x + 120, SHELF + 60, 3);
  [[x - 105, 14], [x - 80, 24], [x - 55, 36]].forEach(([x0, h]) => litTri(x0, SHELF, x0 + 22, SHELF + h, "ur"));
  litTri(x - 15, SHELF + 60, x + 40, SHELF + 95, "ur");
});
// 6 leans down: after a drop, the deco hangs and tilts down
station("leans down", "the fall reads as motion", x => {
  shelf(x - 120, x + 15, SHELF + 60, 3); shelf(x + 15, x + 120, SHELF);
  // hanging wedges off the high ledge's lip, longest first, tilting down the way the cube falls
  [[0, 54, 16], [20, 38, 14], [38, 22, 12]].forEach(([dy, w, h]) => litTri(x + 15, SHELF + 60 - dy - h, x + 15 + w, SHELF + 60 - dy, "dl"));
  litTri(x - 70, SHELF + 60, x + 15, SHELF + 95, "ul");
});

function build() {
  const { GD } = require("./io.js");
  let header = GD.DEFAULT_HEADER;
  header = K.channels(header, Object.assign({}, DEFS, { 1000: { rgb: [14, 22, 40] }, 1001: { rgb: [8, 14, 26] }, 1009: { rgb: [20, 30, 50] } }));
  const end = X0 + stations.length * STEP + 300;
  const objs = play.concat(deco, [K.zoom(5, 0.75, 0), K.obj(1764, end, 1200, {})]);
  const objStr = q => { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
    for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6", "155"].includes(k)) s += `,${k},${v}`; return s; };
  const lvl = GD.parseLevel(header + ";" + objs.map(objStr).join(";") + ";");
  const r = GD.run(GD.makeWorld(lvl.objects, lvl.header), []);
  return { lvl, run: r };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const { GD, writeGdlvl } = require("./io.js");
  const out = path.resolve(opt("--out", path.join(ROOT, "levels", "lab", "gdlm_asym_lab.gdlvl")));
  const b = build();
  const rec = GD.newRecord("GDLM asymmetry lab", "Asymmetric deco around spikes and steps, six ways (auto). Made by humans, with Claude");
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, b.lvl);
  const p = b.run.path, tOf = x => { const i = p.findIndex(s => s.x >= x); return (i < 0 ? p.length - 1 : i) / 240; };
  console.log(`-> ${out}: ${stations.length} stations, ${(p.length / 240).toFixed(1)} s, ${b.run.dead ? "DIES " + (b.run.why || "") : "clears with no press"}`);
  // the camera keeps the player ~1/4 into the view: a station is centred when the player is ~ 5 blocks before it
  const at = stations.map(s => +tOf(s.x - 260).toFixed(2));
  stations.forEach((s, i) => console.log(`  ${i + 1} ${s.name.padEnd(14)} x ${s.x}  t ${at[i]} s`));
  if (a.includes("--shots")) {
    const dir = path.join(ROOT, "local", "shots", "asym_lab"); fs.mkdirSync(dir, { recursive: true });
    const cp = require("child_process");
    cp.execFileSync("node", [path.join(__dirname, "shoot.js"), out, "--at", at.join(","), "--shapes", "--out", dir], { stdio: "inherit", windowsHide: true });
    console.log("shots -> " + dir);
  }
}
module.exports = { build, stations };
