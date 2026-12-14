// node tools/looplab.js [--check] [--laps 3] [--zoom 0.45] [--out f.gdlvl]   -> levels/lab/gdlm_loop_lab.gdlvl (+ .planned.json)
// GDLM loop lab: gameplay that goes round a ROUND loop on ONE static screen (Evgeni 2026-12-14, his sketch "sketch Dec 14" on the
// sketch board; "so that the whole thing is visible on the screen and it plays natively"; then "loop like a total flat circle i
// am going on, not square, not 4 directions"). LOOP.md.
// How it works, all GD-native, nothing patched:
//   - the circle is a 16-sided ring of slopes (flat 4, 2:1, 45, 1:2 ... round the 4 quarters, radius 10 blocks), ridden on its
//     INSIDE like a loop-the-loop: the player runs along the floor, up the right side, over the top upside down, down the left;
//   - GD only points gravity 4 ways, so the gravity turns (rotate gameplay 2900) stand on the 4 diagonals, in the middle of the
//     45-degree runs, where both the old and the new "down" see a slope under the player; each lap's four turns live in channels
//     of their own (GD walks only the active channel; lap k: channels 40+4k .. 40+4k+3, the last switches to the next lap's);
//   - the hitbox slopes are hidden (alpha 0); what you see is a smooth drawn ring of 64 short bars at the hitbox's radius, so it
//     reads as a true circle;
//   - the way in: the floor runs in from the left under the lower-left quarter (switched off until the player is inside); the
//     way out: on the last lap the lower-right quarter switches off and the player runs out right on the same floor;
//   - every lap adds spikes on the four flats, faded in a face ahead and switched on just before they are met;
//   - one static camera (1914) on the circle's centre and a zoom out: the whole loop on screen all the time; LAP n inside.
// Open (LOOP.md): at each diagonal turn the sim launches the cube off the 45-degree slope (a ~0.35 s hop inward); GD unchecked.
// Taps: planned by design, then checked: the middle of each spike's window in the sim, one at a time in order.
// --check: the sim only (laps, taps, radius, view), no file.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const LAPS = +arg("--laps", 3), ZOOM = +arg("--zoom", 0.45), CHECK = a.includes("--check");
const B = 30, TPS = 240, CX = 22, CY = 13, OUTER = 11.2;
const G = { HID: 10, BL: 11, BR: 12, DBL: 13, DBR: 14, LAP: 20, AIM: 30, TXT: 40, MACH: 50 };
const o = (id, x, y, p = {}, ex = {}) => ({ id, x, y, rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: Object.assign({}, p) });
const grp = (q, ...g) => { q.props[57] = [q.props[57], ...g].filter(Boolean).join("."); return q; };
const quad = (x, y) => (y < 0 ? (x < 0 ? "BL" : "BR") : (x < 0 ? "TL" : "TR"));

// the inner outline, one quarter (bottom-right, relative to the centre), then mirrored round
const QUARTER = [[0, -10], [2, -10], [6, -8], [8, -6], [10, -2], [10, 0]];
const POLY = [...QUARTER, ...QUARTER.slice().reverse().map(([x, y]) => [x, -y]).slice(1),
  ...QUARTER.map(([x, y]) => [-x, -y]).slice(1), ...QUARTER.slice().reverse().map(([x, y]) => [-x, y]).slice(1, -1)];
function inside(px, py) { let c = false; for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) { const [xi, yi] = POLY[i], [xj, yj] = POLY[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; }
// slope pieces of the bottom-right quarter: [id, x0, y0, w, h, steep]; the corner of each, per quarter (sim: unturned "/" has its
// solid corner bottom-right; flips, then a quarter turn for the steep ones)
const PIECES = [[1339, 2, -10, 2, 1, 0], [1339, 4, -9, 2, 1, 0], [1338, 6, -8, 1, 1, 0], [1338, 7, -7, 1, 1, 0], [1339, 8, -6, 1, 2, 1], [1339, 9, -4, 1, 2, 1]];
const CORNER = { BR: [{}, { flipY: true }], BL: [{ flipX: true }, {}], TL: [{ flipX: true, flipY: true }, { flipX: true }], TR: [{ flipY: true }, { flipX: true, flipY: true }] };

// a spike on a flat: face 0 floor (travel right), 1 right wall (up), 2 roof (left), 3 left wall (down); u = 0..3 along the travel
const SPIKE = [u => [-2 + u, -10, 0], u => [9, -2 + u, -90], u => [1 - u, 9, 180], u => [-10, 1 - u, 90]];
const spike = (f, u) => { const [x, y, r] = SPIKE[f](u); return o(8, (CX + x) * B + 15, (CY + y) * B + 15, {}, { rot: r }); };
// what each lap adds: [face, u]
const PLAN = [[[1, 2], [2, 2]], [[0, 2], [3, 1]], [[1, 3], [2, 3]]];

function build() {
  const objs = [];
  const cellBlock = (i, j) => o(1, (CX + i) * B + 15, (CY + j) * B + 15);
  // the ring's solid: every cell fully outside the outline within OUTER, plus the floor row under it (always on)
  for (let i = -13; i < 13; i++) for (let j = -13; j < 13; j++) {
    const n = [[i + .01, j + .01], [i + .99, j + .01], [i + .01, j + .99], [i + .99, j + .99]].filter(([x, y]) => inside(x, y)).length;
    if (n) continue;
    const mx = i + .5, my = j + .5;
    if (j === -11 && Math.abs(mx) < 12) { objs.push(grp(cellBlock(i, j), G.HID)); continue; }
    if (Math.hypot(mx, my) > OUTER) continue;
    const q = grp(cellBlock(i, j), G.HID), qd = quad(mx, my);
    if (qd === "BL" || qd === "BR") grp(q, G[qd]);
    objs.push(q);
  }
  for (const [id, x, y, w, h, st] of PIECES) {
    for (const [qd, sx, sy] of [["BR", 1, 1], ["BL", -1, 1], ["TR", 1, -1], ["TL", -1, -1]]) {
      const x0 = sx > 0 ? x : -x - w, y0 = sy > 0 ? y : -y - h, f = CORNER[qd][st];
      const q = o(id, (CX + x0 + w / 2) * B, (CY + y0 + h / 2) * B, {}, { rot: st ? 90 : 0, flipX: f.flipX, flipY: f.flipY });
      grp(q, G.HID); if (qd[0] === "B") grp(q, G[qd]);
      objs.push(q);
    }
  }
  // the way in: a ramp up from GD's ground to the floor row (no playing on GD's ground), the runway; the way out: the runway right
  const FR = CY - 11;
  for (let k = 0; k <= FR; k++) { objs.push(o(1338, (2 + k) * B + 15, k * B + 15)); for (let j = 0; j < k; j++) objs.push(o(1, (2 + k) * B + 15, j * B + 15)); }
  for (let c = 3 + FR; c < CX - 12; c++) for (let j = 0; j <= FR; j++) objs.push(o(1, c * B + 15, j * B + 15));
  for (let c = CX + 12; c < CX + 44; c++) for (let j = 0; j <= FR; j++) objs.push(o(1, c * B + 15, j * B + 15));
  // the turns on the diagonals: lap L's four in channels ch, c1, c2, c3; the last switches to the next lap's first
  const d = 7.07;
  const turn = (x, y, travel, grav, ch, next, ex) => o(2900, x * B, y * B, { 166: String(grav), 167: String(travel), 170: String(ch), 171: "1", 173: String(next), 36: "1" }, ex);
  const chans = []; let ch = 0;
  for (let L = 0; L < LAPS; L++) {
    const c1 = 40 + 4 * L + 1, c2 = c1 + 1, c3 = c1 + 2, nx = 40 + 4 * L + 4;
    chans.push([ch, c1, c2, c3]);
    objs.push(turn(CX + d, CY - d, 1, 4, ch, c1, { rot: -90 }),     // lower right: up the right wall, pulled right
      turn(CX + d, CY + d, 3, 1, c1, c2, { flipX: true }),            // upper right: left along the roof, pulled up
      turn(CX - d, CY + d, 2, 3, c2, c3, { rot: 90 }),                // upper left: down the left wall, pulled left
      turn(CX - d, CY - d, 4, 2, c3, nx, {}));                        // lower left: right along the floor -> next lap
    ch = nx;
  }
  // triggers walked in a lap's channel, at a face's middle
  const MID = [[CX, CY - 9.5], [CX + 9.5, CY], [CX, CY + 9.5], [CX - 9.5, CY]];
  const chTrig = (id, L, f, props, along = 0) => { const dx = [1, 0, -1, 0][f] * along, dy = [0, 1, 0, -1][f] * along;
    const q = K.trig(id, (MID[f][0] + dx) * B, props, (MID[f][1] + dy) * B); q.props[170] = String(chans[L][f]); return q; };
  // spikes: lap 0's always on; later laps' off and see-through until their time
  PLAN.slice(0, LAPS).forEach((list, k) => { for (const [f, u] of list) { const q = spike(f, u); if (k) grp(q, G.LAP + k); objs.push(q); } });
  // start: the hitbox ring and the machinery hidden, the lower-left quarter off (the way in), the laps' extras off and hidden
  const cx = CX * B, cy = CY * B;
  objs.push(K.obj(211, cx, cy, { groups: [G.AIM, G.MACH], props: { 135: "1" } }));
  objs.push(K.alpha(3, G.HID, 0, 0), K.alpha(4, G.MACH, 0, 0), K.alpha(5, G.DBL, 0, 0), K.trig(1049, 6, { 51: String(G.BL), 56: "0" }, -45));
  for (let k = 1; k < LAPS; k++) objs.push(K.trig(1049, 7 + k, { 51: String(G.LAP + k), 56: "0" }, -45), K.alpha(8 + k, G.LAP + k, 0, 0), K.alpha(9 + k, G.TXT + k + 1, 0, 0));
  objs.push(K.zoom(15, ZOOM, 0), K.trig(1914, 16, { 71: String(G.AIM), 10: "0" }));
  objs.push(K.trig(1914, 270, { 71: String(G.AIM), 10: "0" }));   // again past 0.8 s: GD parks the camera early on a first attempt (EFFECTS.md)
  for (let L = 0; L < LAPS; L++) {
    if (L === 0) objs.push(chTrig(1049, 0, 0, { 51: String(G.BL), 56: "1" }), chTrig(1007, 0, 0, { 51: String(G.DBL), 35: "1", 10: "0.3" }));
    if (L + 1 < LAPS) objs.push(chTrig(1007, L, 2, { 51: String(G.LAP + L + 1), 35: "1", 10: "0.6" }), chTrig(1049, L, 3, { 51: String(G.LAP + L + 1), 56: "1" }, 1.8))   // past the left wall's own new spike;
    if (L > 0) objs.push(chTrig(1007, L, 0, { 51: String(G.TXT + L), 35: "0", 10: "0.3" }), chTrig(1007, L, 1, { 51: String(G.TXT + L + 1), 35: "1", 10: "0.3" }));
    if (L === LAPS - 1) objs.push(chTrig(1049, L, 3, { 51: String(G.BR), 56: "0" }), chTrig(1007, L, 3, { 51: String(G.DBR), 35: "0", 10: "0.3" }));
  }
  // deco: the smooth ring (64 short bars at the hitbox radius, a lit inner edge), a disk inside, a spiral, LAP n
  const R = 10.62, RI = 10.06, NB = 64, deco = [];
  for (let k = 0; k < NB; k++) {
    const t = (k + 0.5) / NB * Math.PI * 2, deg = t * 180 / Math.PI, x = Math.cos(t), y = Math.sin(t);
    const gs = y < 0 ? [x < 0 ? G.DBL : G.DBR] : [];
    deco.push(K.obj(211, cx + R * B * x, cy + R * B * y, { ch: 801, z: 1, sx: 1.12, sy: 1.15, rot: -deg + 90, groups: gs }));
    deco.push(K.obj(211, cx + RI * B * x, cy + RI * B * y, { ch: 802, z: 3, sx: 1.08, sy: 0.14, rot: -deg + 90, groups: gs }));
  }
  deco.push(K.obj(1764, cx, cy, { ch: 803, z: -3, s: +(2 * 9.9 * B / 8).toFixed(3) }));
  for (let k = 0; k < 30; k++) { const t = k * 0.5, r = 10 + k * 3.6; deco.push(K.obj(1764, cx + r * Math.cos(t), cy + 20 + r * Math.sin(t), { ch: 804, z: -1, s: +((4 + k * 0.25) / 8).toFixed(3) })); }
  for (let n = 1; n <= LAPS; n++) deco.push(K.text(cx, cy - 60, `LAP ${n}/${LAPS}`, 0.7, { groups: [G.TXT + n], z: 1 }));
  objs.push(...deco);
  objs.push(K.trig(3600, (CX + 34) * B, {}, 45));
  return { objs };
}

// the taps: one at a time, each the middle of the window of ticks that get past where the run (with the taps so far) dies
function plan(w) {
  const taps = [];
  const runT = ev => GD.run(w, ev.slice().sort((p, q) => p - q));
  for (let guard = 0; guard < 40; guard++) {
    const r = runT(taps);
    if (!r.dead) return { taps, r };
    const D = r.path.length - 1, lo = Math.max((taps[taps.length - 1] || 0) + 12, D - 140);
    const pass = [];
    for (let t = lo; t < D; t++) { const q = runT(taps.concat(t)); pass.push({ t, far: q.dead ? q.path.length - 1 : Infinity }); }
    const need = D + 40;
    let best = [], cur = [];
    for (const p of pass) { if (p.far > need) { cur.push(p.t); if (cur.length > best.length) best = cur.slice(); } else cur = []; }
    if (!best.length) return { taps, r, stuck: { D, why: r.why, at: GD.worldXY(r.end) } };
    const t = best[Math.floor(best.length / 2)]; taps.push(t);
    console.log(`  tap ${taps.length}: t ${(t / TPS).toFixed(3)} s, window ${best.length} ticks (${(best.length / TPS * 1000).toFixed(0)} ms), clears the ${r.why} at (${GD.worldXY(r.path[D]).map(v => v.toFixed(0)).join(", ")})`);
  }
  return { taps, r: runT(taps), stuck: { why: "too many taps" } };
}

const { objs } = build();
const header = K.channels(GD.DEFAULT_HEADER, { 1000: { rgb: [22, 18, 52] }, 801: { rgb: [70, 52, 150] }, 802: { rgb: [235, 220, 255], blend: true }, 803: { rgb: [34, 26, 74] }, 804: { rgb: [120, 96, 210], blend: true } });
const LV = { header, objects: objs };
const w = GD.makeWorld(objs, LV.header);
const P = plan(w), r = P.r, path0 = r.path;
const hds = []; for (const s of path0) { const h = s.hd || 0; if (!hds.length || hds[hds.length - 1] !== h) hds.push(h); }
const laps = hds.filter(h => h === 2).length;
const [ex, ey] = GD.worldXY(r.end);
console.log(`round loop r 10, ${LAPS} laps: ${r.dead ? "DIES (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(path0.length / TPS).toFixed(2)} s at ${ex.toFixed(0)}, ${ey.toFixed(0)}; ${laps} laps round; ${P.taps.length} taps`);
if (P.stuck) console.log("  stuck:", JSON.stringify(P.stuck));
// on the one screen, and how round: the cube centre's distance from the circle's centre while it is turned
const vh = 320 / ZOOM, vw = vh * 16 / 9, cx = CX * B, cy = CY * B;
let off = 0, rmin = 1e9, rmax = 0, hop = 0;
for (const s of path0) {
  const [x, y] = GD.worldXY(s);
  if (x > (CX - 12) * B && x < (CX + 12) * B && (Math.abs(x - cx) > vw / 2 - 15 || Math.abs(y - cy) > vh / 2 - 15)) off++;
  if (s.hd) { const d = Math.hypot(x - cx, y - cy) / B; rmin = Math.min(rmin, d); rmax = Math.max(rmax, d); if (d < 8.5) hop++; }
}
console.log(`  view ${vw.toFixed(0)} x ${vh.toFixed(0)} units at zoom ${ZOOM}; route ticks off screen in the loop: ${off}; radius while turned ${rmin.toFixed(1)}-${rmax.toFixed(1)} blocks, ${(hop / TPS).toFixed(2)} s under 8.5 (the hops at the turns)`);
const ok = !r.dead && laps === LAPS && off === 0;
console.log(ok ? `LOOP LAB OK (${laps} laps round)` : "!! LOOP LAB NOT OK");
if (!CHECK) {
  const out = arg("--out", path.join(__dirname, "..", "levels", "lab", "gdlm_loop_lab.gdlvl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out, GD.newRecord("GDLM loop lab", "Loop lab: round and round a loop on one screen. Made by evgiz0r"), LV);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: P.taps, planned: P.taps.map(t => ({ t: +(t / TPS).toFixed(4), what: "tap" })) }));
  console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json");
}
process.exitCode = ok ? 0 : 1;
