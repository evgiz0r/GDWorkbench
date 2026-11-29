// node tools/flylab.js [--seed N] [--gap A_rows,B_rows] [--speed 2|3] [--check] [--out levels/lab]
//   -- two flying test layouts of our own for the solver, so the flying planner can be worked on in the cloud (Evgeni
//   2026-11-29: "we could on the cloud work on some layout that we built"; the main levels stay on the PC, for confirming):
//   A "mini corridor": a fast (3x) mini ship in a 3-row (45 unit) corridor that turns every few blocks, like Clutterfunk's ship;
//   B "aiming": an open ship band crossed by walls every 12 blocks, each with one 5-row (75 unit) gap far from the last one,
//   like Clubstep's ship: you live anywhere in between, but only a climb started early gets you to the next gap.
//   D "up and down": a normal ship in a 7-row corridor walled both sides that climbs and dives the whole band (--gapd,
//   --speedd); E patterns of a spiked corridor (spikes on both walls), free-mode ship up to ~2 screens high,
//   straights, open rooms with a far exit, gravity portals at some joins (--gape, 9 rows); M a mini cube run (steps, spike
//   pits, floor spikes, low ceilings; --speedm 1|2). --only m builds just those. Writes levels/lab/gdlm_flylab_<a|b|d|e>.gdlvl; --check solves each (coarse) and prints time, presses, steps.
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
function layoutD(seed, cols = 180, gap = 7, speed = 1, spikes = 0) {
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
    // spikes = 1: a spike on every block of both walls (Evgeni: "spikes on the corridors so it cant land or get too close")
    if (spikes) { o.push(ob(8, x, lo + 15)); const t = ob(8, x, hi - 15); t.flipY = true; t.props["5"] = "1"; o.push(t); }
  }
  o.push(ob(12, (14 + cols) * 30 + 60, 135));
  return o;
}

// E: patterns of a spiked ship corridor (Evgeni 2026-11-29: spikes on both walls "so it cant land or get too close",
// "sometimes bit higher, like x2 of the screen, and a bit of straight path", "gravity portals on connecting points of the
// patterns (could be several different)", and "one pretty free, where there is an entrance, a lot of free space, and an
// exit on some specific spot ... a bit more extreme"). A free-mode ship portal (key 111), so the corridor may climb to
// `height` rows (40 = about twice the screen); a run of patterns -- swing (climbs and dives of 3-8 rows), straight, high
// (up to the top), low (down to the floor), room (an open space the whole height with a few spike posts, its exit gap
// 12-24 rows from where you came in) -- the middle moving a row a block towards each target; at a join, with chance
// `grav`, a gravity portal (flip or back), stacked over the whole gap so no line passes it.
function layoutE(seed, { cols = 260, gap = 9, speed = 1, height = 40, grav = 0.4 } = {}) {
  const R = rng(seed), P = ob(13, 285, 135); P.props["111"] = "1";
  const o = [P]; if (speed !== 1) o.push(ob(speed === 3 ? 203 : 202, 315, 135));
  const lo0 = Math.ceil(gap / 2) + 1, hi0 = height - Math.ceil(gap / 2) - 1, TOPE = height * 15 + 60;
  let mid = 9, c = 14, up = false; const end = 14 + cols;
  const spikeRow = (x, lo, hi) => { o.push(ob(8, x, lo + 15)); const t = ob(8, x, hi - 15); t.flipY = true; t.props["5"] = "1"; o.push(t); };
  const walls = (c, lo, hi) => {   // lo, hi in units: the open band; blocks below and above, a spike on each wall
    const x = c * 30 + 15;
    for (let y = 15; y + 15 <= lo; y += 30) o.push(ob(1, x, y));
    if (lo % 30) o.push(ob(1, x, lo - 15));
    for (let y = TOPE - 15; y - 15 >= hi; y -= 30) o.push(ob(1, x, y));
    if (hi % 30) o.push(ob(1, x, hi + 15));
    spikeRow(x, lo, hi);
  };
  const column = (c, mid) => walls(c, (mid - gap / 2) * 15, (mid + gap / 2) * 15);
  const pats = ["swing", "swing", "straight", "high", "low", "room"];
  let last = "";
  while (c < end) {
    let k; do k = pats[Math.floor(R() * pats.length)]; while (k === last && k !== "swing"); last = k;
    if (k === "room" && c < end - 30) {
      // the way in at mid, then the whole height open (a spike post or two inside), the way out far up or down
      let out; do out = lo0 + Math.floor(R() * (hi0 - lo0 + 1)); while (Math.abs(out - mid) < 12);
      const len = 16 + Math.floor(R() * 8), posts = 1 + Math.floor(R() * 2);
      const postAt = new Map(); for (let i = 0; i < posts; i++) postAt.set(c + 4 + Math.floor((len - 8) * (i + 0.5) / posts), lo0 + 3 + Math.floor(R() * (hi0 - lo0 - 6)));
      for (let i = 0; i < len; i++, c++) {
        walls(c, 30, height * 15);
        if (postAt.has(c)) { const py = postAt.get(c) * 15, x = c * 30 + 15; o.push(ob(1, x, py)); spikeRow(x, py + 15, py - 15);
          const l = ob(8, x - 30, py); l.rot = -90; l.props["6"] = "-90"; o.push(l); const r = ob(8, x + 30, py); r.rot = 90; r.props["6"] = "90"; o.push(r); }
      }
      mid = out; for (let i = 0; i < 3; i++) column(c++, mid);
      continue;
    }
    let steps = [];
    if (k === "straight") steps = [[mid, 8 + Math.floor(R() * 7)]];
    else if (k === "high") steps = [[hi0 - Math.floor(R() * 3), 0], [null, 4 + Math.floor(R() * 4)]];
    else if (k === "low") steps = [[lo0 + Math.floor(R() * 3), 0], [null, 4 + Math.floor(R() * 4)]];
    else { let m = mid; for (let i = 0; i < 3; i++) { const d = (3 + Math.floor(R() * 6)) * (i % 2 ? -1 : 1) * (m > (lo0 + hi0) / 2 ? -1 : 1); m = Math.max(lo0, Math.min(hi0, m + d)); steps.push([m, 1 + Math.floor(R() * 3)]); } }
    for (const [tg, hold] of steps) {
      const target = tg == null ? mid : tg;
      while (mid !== target && c < end) { mid += Math.sign(target - mid); column(c++, mid); }
      for (let i = 0; i < hold && c < end; i++) column(c++, mid);
    }
    if (c < end - 6 && R() < grav) {   // a gravity portal at the join, over the whole gap
      up = !up; const x = c * 30 - 15, m = mid * 15;
      for (const dy of [-22, 22]) o.push(ob(up ? 11 : 10, x, m + dy));
      for (let i = 0; i < 3 && c < end; i++) column(c++, mid);   // a short flat after it to take the flip
    }
  }
  const xe = end * 30 + 30;
  if (up) for (const dy of [-22, 22]) o.push(ob(10, xe, mid * 15 + dy));
  o.push(ob(12, xe + 60, mid * 15));
  return o;
}

// M: a MINI CUBE run (Evgeni 2026-11-30: "make a layout just for the minicubes, i wonder why its hard" -- the mini cube
// was the costliest mode per second in the mains' per-mode breakdown): floors that step up and down a block, spike pits,
// single and double spikes on the floor, low ceilings over some runs (a mini cube fits under 1.5 rows), at `speed` (1, 2)
function layoutM(seed, { cols = 200, speed = 1, ceil = 0.35, coins = 0 } = {}) {
  const R = rng(seed), CR = rng(seed + 777), o = [ob(101, 285, 45)];
  if (speed === 2) o.push(ob(202, 315, 45));
  let h = 0, c = 12;   // floor height in rows (blocks under the floor top; 0 = the ground), column
  const floor = (col, hh) => { for (let r = 0; r < hh; r++) o.push(ob(1, col * 30 + 15, r * 30 + 15)); };
  while (c < cols) {
    const kind = R(), len = 3 + Math.floor(R() * 4);
    if (kind < 0.25) {                                   // step up or down a row
      h = Math.max(0, Math.min(5, h + (R() < 0.55 ? 1 : -1))); for (let k = 0; k < len; k++) floor(c + k, h); c += len;
    } else if (kind < 0.45) {                            // a pit 2-3 wide with spikes in it, the floor back at h after
      const w = 2 + Math.floor(R() * 2); for (let k = 0; k < w; k++) o.push(ob(8, (c + k) * 30 + 15, 15));
      c += w; for (let k = 0; k < 2; k++) floor(c + k, h); c += 2;
    } else if (kind < 0.75) {                            // one or two spikes on the floor, room after
      const n = R() < 0.4 ? 2 : 1; for (let k = 0; k < len + n; k++) floor(c + k, h);
      for (let k = 0; k < n; k++) o.push(ob(8, (c + 1 + k) * 30 + 15, h * 30 + 15));
      // --coinsm: a secret coin (142) over the spikes, where some jumps touch it and some do not (Evgeni 2026-11-30: "maybe
      // because you take the coin route"): a coin a branch took was a different state from one it missed, so they never merged
      if (coins && CR() < coins) o.push(ob(142, (c + 1) * 30 + 15, h * 30 + 50));
      c += len + n;
    } else {                                             // a low ceiling run (2 rows clear: a mini jump fits, a full one does not)
      for (let k = 0; k < len + 2; k++) { floor(c + k, h); if (k > 0 && k < len + 1) o.push(ob(1, (c + k) * 30 + 15, (h + 2) * 30 + 15)); }
      if (R() < ceil * 2) o.push(ob(8, (c + 1 + Math.floor(len / 2)) * 30 + 15, h * 30 + 15));
      c += len + 2;
    }
  }
  for (let k = 0; k < 8; k++) floor(c + k, h);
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
    d: ["GDLM flylab D ship up and down", layoutD(seed, 180, +opt("gapd", 7), +opt("speedd", 1))],
    e: ["GDLM flylab E spiked ship patterns", layoutE(seed, { gap: +opt("gape", 9), speed: +opt("speedd", 1) })],
    m: ["GDLM flylab M mini cube", layoutM(seed, { speed: +opt("speedm", 1), coins: +opt("coinsm", 0) })] };
  const only = opt("only", null); if (only) for (const k of Object.keys(L)) if (!only.includes(k)) delete L[k];
  for (const k in L) {
    const f = path.join(out, `gdlm_flylab_${k}${a.includes("--seed") || a.includes("--gap") || a.includes("--speed") ? "_" + seed + "_" + (k === "a" ? ga + "_" + sp : k === "b" ? gb : k === "d" ? opt("gapd", 7) : k === "m" ? opt("speedm", 1) : opt("gape", 9)) : ""}.gdlvl`); write(f, L[k][0], L[k][1]);
    let line = `${k}: ${L[k][1].length} objects -> ${path.relative(process.cwd(), f)}`;
    if (a.includes("--check")) {
      const lv = readGdlvl(f), w = GD.makeWorld(lv.level.objects, lv.level.header), t0 = Date.now();
      const r = GD.solveSweep(w, { coarse: true });
      line += `  solve ${((Date.now() - t0) / 1000).toFixed(1)} s, ${r.ok ? "clears" : "FAILS (" + (r.why || "") + ")"}, ${(r.events || []).filter(e => e.type === "press").length} presses, ${GD.SWEEPSTATS.steps} steps`;
    }
    console.log(line);
  }
}
module.exports = { layoutA, layoutB, layoutC, layoutD, layoutE, layoutM };
