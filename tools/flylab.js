// node tools/flylab.js [--seed N] [--gap A_rows,B_rows] [--speed 2|3] [--check] [--out levels/lab]
//   -- two flying test layouts of our own for the solver, so the flying planner can be worked on in the cloud (Evgeni
//   2026-11-29: "we could on the cloud work on some layout that we built"; the main levels stay on the PC, for confirming):
//   A "mini corridor": a fast (3x) mini ship in a 3-row (45 unit) corridor that turns every few blocks, like Clutterfunk's ship;
//   B "aiming": an open ship band crossed by walls every 12 blocks, each with one 5-row (75 unit) gap far from the last one,
//   like Clubstep's ship: you live anywhere in between, but only a climb started early gets you to the next gap.
//   D "up and down": a normal ship in a 7-row corridor walled both sides that climbs and dives the whole band (--gapd,
//   --speedd). Writes levels/lab/gdlm_flylab_<a|b|d>.gdlvl; --check solves each (coarse) and prints time, presses, steps.
//   PERF.md "Aiming ahead, tried".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");

const ob = (id, x, y) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: { 1: String(id), 2: String(x), 3: String(y) } });
const rng = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const TOP = 300;   // the ship band's roof (floor 0) for a portal at y 135

// A: a mini ship at 2x in a corridor of `gap` rows (15 units) whose middle walks up and down
function layoutA(seed, cols = 160, gap = 6, speed = 2) {
  const R = rng(seed), o = [ob(13, 285, 135), ob(101, 315, 135), ob(speed === 3 ? 203 : 202, 345, 135)];
  let mid = 9, dir = 1, run = 0;   // mid in rows of 15
  for (let c = 14; c < 14 + cols; c++) {
    if (run-- <= 0) { dir = R() < 0.5 ? -1 : 1; run = 2 + Math.floor(R() * 5); if (R() < 0.25) dir = 0; }
    mid = Math.max(gap / 2 + 1, Math.min(TOP / 15 - gap / 2 - 1, mid + dir));
    const x = c * 30 + 15, lo = (mid - gap / 2) * 15, hi = (mid + gap / 2) * 15;
    for (let y = 15; y - 15 < lo; y += 30) if (y + 15 <= lo) o.push(ob(1, x, y));
    if (lo % 30) o.push(ob(1, x, lo - 15));          // the wall's top edge exactly at lo
    for (let y = TOP - 15; y + 15 > hi; y -= 30) if (y - 15 >= hi) o.push(ob(1, x, y));
    if (hi % 30) o.push(ob(1, x, hi + 15));
  }
  o.push(ob(12, (14 + cols) * 30 + 60, 135));   // back to cube
  return o;
}
// B: a normal ship at 1x, walls every `every` blocks with one gap of `gap` rows, each gap far from the one before
function layoutB(seed, walls = 14, every = 12, gap = 6) {
  const R = rng(seed), o = [ob(13, 285, 135)];
  let last = 3;
  for (let k = 0; k < walls; k++) {
    let g; do g = 1 + Math.floor(R() * (TOP / 15 - gap - 2)); while (Math.abs(g - last) < 8);
    last = g;
    const x = (20 + k * every) * 30 + 15, lo = g * 15, hi = (g + gap) * 15;
    for (const dx of [0, 30]) {
      for (let y = 15; y + 15 <= lo; y += 30) o.push(ob(1, x + dx, y));
      if (lo % 30) o.push(ob(1, x + dx, lo - 15));
      for (let y = TOP - 15; y - 15 >= hi; y -= 30) o.push(ob(1, x + dx, y));
      if (hi % 30) o.push(ob(1, x + dx, hi + 15));
    }
  }
  o.push(ob(12, (20 + walls * every) * 30 + 60, 135));
  return o;
}

// C: a 2x cube run past moving hazards, like Deadlocked's cube parts: a floor spike every `every` blocks to jump, and over
// each one a bar of spikes that bobs between a low row (the jump dies on it) and a high row on move triggers placed along
// the path, so a jump only clears while its bar is up -- tight windows near moving objects. `bob` = rows the bar moves.
// (Held, the cube bounces under the bars: few presses, but every step meets the moving objects -- a per-step cost case.)
function layoutC(seed, jumps = 30, every = 6, bob = 2, crowd = 0) {
  const R = rng(seed), o = [ob(202, 285, 15)];
  const g = (o2, grp) => { o2.props["57"] = String(grp); return o2; };
  const mv = (x, grp, dy, dur) => { const t = ob(901, x, 200); Object.assign(t.props, { 51: String(grp), 29: String(dy * 30), 10: String(dur), 30: "0" }); return t; };
  for (let k = 0; k < jumps; k++) {
    const col = 16 + k * every, x = col * 30 + 15, grp = k + 1;
    o.push(ob(8, x, 15));                                  // the floor spike
    const low = 3;                                         // the bar's low row: 3 blocks up, in a jump's way
    for (const dc of [-1, 0, 1]) { const sp = ob(8, x + dc * 30, low * 30 + 15); sp.rot = 180; sp.props["6"] = "180"; o.push(g(sp, grp)); }
    // `crowd` more moving blocks per bar, high up out of the way (Deadlocked moves hundreds of objects at once)
    for (let n = 0; n < crowd; n++) o.push(g(ob(1, x + (n % 5 - 2) * 30, (8 + Math.floor(n / 5)) * 30 + 15), grp));
    // the bar goes up and down every ~1.5 blocks of travel, phase by seed
    const ph = Math.floor(R() * 3);
    for (let c = col - every + 1 + ph, up = true; c <= col + 1; c += 3, up = !up) o.push(mv(c * 30 + 15, grp, up ? bob : -bob, 0.2));
  }
  o.push(ob(1, (16 + jumps * every + 4) * 30 + 15, 15));
  return o;
}

// D: a normal (not mini) ship in a corridor of `gap` rows walled above and below, swinging up and down the whole band in
// long climbs and dives (runs of 4-10 blocks, a row a block), a short flat now and then (Evgeni 2026-11-29: "tight ship
// gameplay up and down, blocked by both sides, not too closed")
function layoutD(seed, cols = 180, gap = 7, speed = 1) {
  const R = rng(seed), o = [ob(13, 285, 135)]; if (speed !== 1) o.push(ob(speed === 3 ? 203 : 202, 315, 135));
  const lo0 = Math.ceil(gap / 2) + 1, hi0 = TOP / 15 - Math.ceil(gap / 2) - 1;
  let mid = 9, dir = 1, run = 0;
  for (let c = 14; c < 14 + cols; c++) {
    if (run-- <= 0) { if (dir) { dir = R() < 0.3 ? 0 : (mid > (lo0 + hi0) / 2 ? -1 : 1); run = dir ? 4 + Math.floor(R() * 7) : 2 + Math.floor(R() * 2); }
      else { dir = mid > (lo0 + hi0) / 2 ? -1 : 1; run = 4 + Math.floor(R() * 7); } }
    const nm = mid + dir; if (nm < lo0 || nm > hi0) { dir = -dir; run = 4 + Math.floor(R() * 7); } else mid = nm;
    const x = c * 30 + 15, lo = (mid - gap / 2) * 15, hi = (mid + gap / 2) * 15;
    for (let y = 15; y + 15 <= lo; y += 30) o.push(ob(1, x, y));
    if (lo % 30) o.push(ob(1, x, lo - 15));
    for (let y = TOP - 15; y - 15 >= hi; y -= 30) o.push(ob(1, x, y));
    if (hi % 30) o.push(ob(1, x, hi + 15));
  }
  o.push(ob(12, (14 + cols) * 30 + 60, 135));
  return o;
}

function write(file, name, objects) {
  const t = readGdlvl(path.join(__dirname, "..", "levels", "gdlm_77_missing_physics_lab.gdlvl"));   // its record and header
  t.level.objects = objects; GD.setField(t.rec, "k2", "s", name);
  writeGdlvl(file, t.rec, t.level);
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : d; };
  const seed = +opt("seed", 1), out = opt("out", path.join(__dirname, "..", "levels", "lab"));
  const [ga, gb] = opt("gap", "3,5").split(",").map(Number), sp = +opt("speed", 3);
  const L = { a: ["GDLM flylab A mini corridor", layoutA(seed, 160, ga, sp)], b: ["GDLM flylab B aiming", layoutB(seed, 14, 12, gb)],
    d: ["GDLM flylab D ship up and down", layoutD(seed, 180, +opt("gapd", 7), +opt("speedd", 1))] };
  for (const k in L) {
    const f = path.join(out, `gdlm_flylab_${k}${a.includes("--seed") || a.includes("--gap") || a.includes("--speed") ? "_" + seed + "_" + (k === "a" ? ga + "_" + sp : k === "b" ? gb : opt("gapd", 7)) : ""}.gdlvl`); write(f, L[k][0], L[k][1]);
    let line = `${k}: ${L[k][1].length} objects -> ${path.relative(process.cwd(), f)}`;
    if (a.includes("--check")) {
      const lv = readGdlvl(f), w = GD.makeWorld(lv.level.objects, lv.level.header), t0 = Date.now();
      const r = GD.solveSweep(w, { coarse: true });
      line += `  solve ${((Date.now() - t0) / 1000).toFixed(1)} s, ${r.ok ? "clears" : "FAILS (" + (r.why || "") + ")"}, ${(r.events || []).filter(e => e.type === "press").length} presses, ${GD.SWEEPSTATS.steps} steps`;
    }
    console.log(line);
  }
}
module.exports = { layoutA, layoutB, layoutC, layoutD };
