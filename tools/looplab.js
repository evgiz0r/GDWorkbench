// node tools/looplab.js [--check] [--laps 3] [--r 10] [--shape 3,2,1] [--corner gap|slope] [--turnh h] [--zoom 0.4] [--plan json] [--out f.gdlvl]
//   -> levels/lab/gdlm_loop_lab.gdlvl (+ .planned.json + .probe.json)
// GDLM loop lab: gameplay that goes round a ROUND loop on ONE static screen (Evgeni 2026-12-14, his sketch "sketch Dec 14" on the
// sketch board; "so that the whole thing is visible on the screen and it plays natively"; then "loop like a total flat circle i
// am going on, not square, not 4 directions"; on v1: "looks like a hack ... zoomed out even more ... gameplay across the whole
// thing ... the cube to look also normal and not shaky ... as if i screen shot any point it will look ok"). LOOP.md.
// How it works, all GD-native, nothing patched:
//   - the circle is a ring of slopes (flat, 2:1, 45, 1:2 ... round the 4 quarters; R 10: flat 3, two 2:1, one 45 left as a gap), ridden on its INSIDE like a loop-the-loop: floor right, right wall up, roof left, left wall down;
//   - GD only points gravity 4 ways, so the gravity turns (rotate gameplay 2900) stand on the 4 diagonals, over the 45 gaps (the cube
//     in the air); each turn sets the cube's new speed toward its new floor (169 edit velocity, 583 = +-1: the run carries on
//     into the next slope, no hop) and each lap's four turns live in channels of their own (GD walks only the active channel);
//   - the hitbox slopes are hidden (alpha 0); what you see is a drawn ring that follows the hitbox exactly (bars on the
//     polygon's own radius, smoothed), so the cube always stands on the line you see;
//   - hazards all the way round: every lap adds spikes on every face (flats upright, 2:1 slopes turned to the slope), toggled on
//     and faded in just past the left wall's last new spike, so nothing is ever passed through;
//   - the way in along the floor row from the left (lower-left quarter off until inside); the way out: on the last lap the
//     lower-right quarter switches off and the cube runs out right;
//   - one static camera (1914) on the circle's centre, zoom 0.4: the whole loop small in the middle of the screen; GD's ground
//     painted as the sky (we never play on it).
// v3 (GD run 1 died where GD slope-launched the cube at a turn): each 45 corner cell is a gap, so every turn finds the cube in
// the air and GD's rule at a turn on a slope cannot matter (--check fails on a turn with the cube on a surface). LOOP.md "v3".
// Taps: planned by design, then checked: the middle of each spike's window in the sim, one at a time in order.
// --check: the sim only (laps, taps, roundness, view), no file.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const LAPS = +arg("--laps", 3), R = +arg("--r", 10), ZOOM = +arg("--zoom", 0.4), CHECK = a.includes("--check");
const B = 30, TPS = 240, CX = 24, CY = 14;
const G = { HID: 10, BL: 11, BR: 12, DBL: 13, DBR: 14, LAP: 20, AIM: 30, TXT: 40, MACH: 50 };
const o = (id, x, y, p = {}, ex = {}) => ({ id, x, y, rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: Object.assign({}, p) });
const grp = (q, ...g) => { q.props[57] = [q.props[57], ...g].filter(Boolean).join("."); return q; };
const quad = (x, y) => (y < 0 ? (x < 0 ? "BL" : "BR") : (x < 0 ? "TL" : "TR"));

// one quarter of the inner outline (bottom-right, relative to the centre): a flat of FL, M 2:1 slopes, N 45s, M 1:2 slopes
const SHAPE = arg("--shape") ? arg("--shape").split(",").map(Number) : { 8: [4, 1, 1], 10: [3, 2, 1] }[R];
if (!SHAPE) throw new Error("--r 8 or 10 (or --shape flat,m,n)");
const [FL, M, N] = SHAPE;
const QUARTER = [[0, -R], [FL, -R], [FL + 2 * M, -R + M], [FL + 2 * M + N, -R + M + N], [R, -FL], [R, 0]];
const POLY = [...QUARTER, ...QUARTER.slice().reverse().map(([x, y]) => [x, -y]).slice(1),
  ...QUARTER.map(([x, y]) => [-x, -y]).slice(1), ...QUARTER.slice().reverse().map(([x, y]) => [-x, y]).slice(1, -1)];
function inside(px, py) { let c = false; for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) { const [xi, yi] = POLY[i], [xj, yj] = POLY[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; }
// the outline's radius at angle t (a ray from the centre)
function rayR(t) { const dx = Math.cos(t), dy = Math.sin(t); let best = Infinity;
  for (let i = 0; i < POLY.length; i++) { const [x1, y1] = POLY[i], [x2, y2] = POLY[(i + 1) % POLY.length], ex = x2 - x1, ey = y2 - y1;
    const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
    const u = (x1 * ey - y1 * ex) / den, v = (x1 * dy - y1 * dx) / den; if (u > 0 && v >= -1e-9 && v <= 1 + 1e-9) best = Math.min(best, u); }
  return best; }
// slope pieces of the bottom-right quarter: [id, x0, y0, w, h, steep]; the corner of each, per quarter (sim: unturned "/" has its
// solid corner bottom-right; flips, then a quarter turn for the steep ones)
const PIECES = [];
for (let k = 0; k < M; k++) PIECES.push([1339, FL + 2 * k, -R + k, 2, 1, 0]);
const CORNER_GAP = arg("--corner", "gap") === "gap";
for (let k = 0; k < N && !CORNER_GAP; k++) PIECES.push([1338, FL + 2 * M + k, -R + M + k, 1, 1, 0]);
for (let k = 0; k < M; k++) PIECES.push([1339, R - 1 - k, -FL - 2 * (k + 1), 1, 2, 1]);
const CORNER = { BR: [{}, { flipY: true }], BL: [{ flipX: true }, {}], TL: [{ flipX: true, flipY: true }, { flipX: true }], TR: [{ flipY: true }, { flipX: true, flipY: true }] };

// a spike on face f (0 floor travel right, 1 right wall up, 2 roof left, 3 left wall down) at u blocks along the travel from the
// face's middle: upright on the flat, turned to the slope on a 2:1 run (never on a 45: the turns live there)
const rotF = (f, x, y) => { for (let k = 0; k < f; k++) [x, y] = [-y, x]; return [x, y]; };
function spikeAt(f, u) {
  let x = u, y = -R, tilt = 0; const au = Math.abs(u);
  if (au > FL) { if (au > FL + 2 * M) throw new Error("spike on a 45 at u " + u); const sg = Math.sign(u); y = -R + (au - FL) / 2; tilt = sg * Math.atan2(1, 2); }
  const nx = -Math.sin(tilt), ny = Math.cos(tilt), cx0 = x + nx * 0.5, cy0 = y + ny * 0.5;   // the spike's centre half a block off the surface
  const [wx, wy] = rotF(f, cx0, cy0), deg = -(f * 90) - tilt * 180 / Math.PI;
  return o(8, (CX + wx) * B, (CY + wy) * B, {}, { rot: +deg.toFixed(2) });
}
// a yellow orb (36) on face f, u along the travel, h blocks off the flat: the long jump into the middle of the ring
function orbAt(f, u, h) { const [wx, wy] = rotF(f, u, -R + h); return o(36, (CX + wx) * B, (CY + wy) * B, {}, { rot: -(f * 90) }); }
const item = (f, u) => typeof u === "number" ? spikeAt(f, u) : orbAt(f, +u.slice(1).split("@")[0], +(u.split("@")[1] || 1.7));
// each lap's spikes, the same on every face: u along the travel from the face's middle (flat |u| <= FL, 2:1 slope up to FL + 2M)
// lap 1 a spike, lap 2 a double, lap 3 a jump into a yellow orb over a triple, the same on every face; "oU@H" = an orb. Keep
// spikes off the ~2.5 blocks after a turn (the turn sets the speed: a jump there is cut short) and off the stretch before it
const PLAN = JSON.parse(arg("--plan", '[[0],[-0.5,0.5],["o-1@1.6",0,1]]'));
const TOG_U = FL + 2 * M + Math.floor(N / 2) - 0.6;   // where lap L's spikes go and lap L+1's come: on the left wall just before its turn (in that lap's channel), past its last spike

function build() {
  const objs = [];
  const cellBlock = (i, j) => o(1, (CX + i) * B + 15, (CY + j) * B + 15);
  const OUTER = R + 1.3;
  // the ring's solid: every cell fully outside the outline within OUTER, plus the floor row under it (always on)
  for (let i = -R - 3; i < R + 3; i++) for (let j = -R - 3; j < R + 3; j++) {
    const n = [[i + .01, j + .01], [i + .99, j + .01], [i + .01, j + .99], [i + .99, j + .99]].filter(([x, y]) => inside(x, y)).length;
    if (n) continue;
    const mx = i + .5, my = j + .5;
    if (j === -R - 1 && Math.abs(mx) < R + 2) { objs.push(grp(cellBlock(i, j), G.HID)); continue; }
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
  // the way in: a ramp up from GD's ground to the floor row (we never play on GD's ground), the runway; the way out: the runway right
  // (hitboxes hidden like the ring's; drawn as the ring's own band: a dark body, the ring colour along the top, the lit line)
  const FR = CY - R - 1;
  for (let k = 0; k <= FR; k++) { objs.push(grp(o(1338, (2 + k) * B + 15, k * B + 15), G.HID)); for (let j = 0; j < k; j++) objs.push(grp(o(1, (2 + k) * B + 15, j * B + 15), G.HID)); }
  for (let c = 3 + FR; c < CX - R - 2; c++) for (let j = 0; j <= FR; j++) objs.push(grp(o(1, c * B + 15, j * B + 15), G.HID));
  for (let c = CX + R + 2; c < CX + R + 15; c++) for (let j = 0; j <= FR; j++) objs.push(grp(o(1, c * B + 15, j * B + 15), G.HID));
  const run = (x0, x1) => { const w = (x1 - x0) * B, top = (FR + 1) * B, mx = (x0 + x1) / 2 * B;
    objs.push(K.obj(211, mx, top / 2, { ch: 803, z: 0, sx: +(w / 30).toFixed(3), sy: +(top / 30).toFixed(3) }),
      K.obj(211, mx, top - 17, { ch: 801, z: 0, sx: +(w / 30).toFixed(3), sy: 1.15 }), K.obj(211, mx, top - 1.5, { ch: 802, z: 2, sx: +(w / 30).toFixed(3), sy: 0.12 })); };
  run(3 + FR, CX + R + 15);   // one band under the ring too (drawn behind it): the floor row the cube runs in and out on
  { const L = (FR + 1) * B * Math.SQRT2, mx = (2 + (FR + 1) / 2) * B, my = (FR + 1) / 2 * B;   // the ramp: its body in steps, the band on its slope
    for (let k = 0; k <= FR; k++) objs.push(K.obj(211, (2 + k) * B + 15, k * B / 2, { ch: 803, z: 1, sy: +(k + 0.001).toFixed(3) }));
    objs.push(K.obj(211, mx + 12, my - 12, { ch: 801, z: 1, sx: +(L / 30).toFixed(3), sy: 1.15, rot: -45 }), K.obj(211, mx, my, { ch: 802, z: 3, sx: +(L / 30).toFixed(3), sy: 0.12, rot: -45 })); }
  // the turns on the diagonals (the middle of the 45 run): lap L's four in its own channels, the last switches to the next lap's.
  // 169 / 583: the turn sets the speed across the new travel; +-1 x the run speed toward the new floor keeps the cube on the slope
  // (at a cell corner of the 45 run: a turn in the middle of a slope cell leaves the cube standing on the cell's edge in the new
  // frame for a few ticks, then falling half a block; R 8's three 45s put it at the 2nd cell's corner)
  const h = +arg("--turnh", Math.floor(N / 2)), TP = [FL + 2 * M + h, -R + M + h], tp = f => { const [x, y] = rotF(f, TP[0], TP[1]); return [CX + x, CY + y]; };
  const turn = (x, y, travel, grav, ch, next, ex, vs) => o(2900, x * B, y * B, { 166: String(grav), 167: String(travel), 170: String(ch), 171: "1", 173: String(next), 36: "1", 169: "1", 583: String(vs) }, ex);
  const chans = []; let ch = 0;
  for (let L = 0; L < LAPS; L++) {
    const c1 = 40 + 4 * L + 1, c2 = c1 + 1, c3 = c1 + 2, nx = 40 + 4 * L + 4;
    chans.push([ch, c1, c2, c3]);
    objs.push(turn(...tp(0), 1, 4, ch, c1, { rot: -90 }, 1),     // lower right: up the right wall, pulled right
      turn(...tp(1), 3, 1, c1, c2, { flipX: true }, 1),            // upper right: left along the roof, pulled up
      turn(...tp(2), 2, 3, c2, c3, { rot: 90 }, -1),               // upper left: down the left wall, pulled left
      turn(...tp(3), 4, 2, c3, nx, {}, -1));                       // lower left: right along the floor -> next lap
    ch = nx;
  }
  // triggers walked in a lap's channel, at a face's point u along its travel
  const chTrig = (id, L, f, props, u = 0) => { const [x, y] = rotF(f, u, -R + 0.5); const q = K.trig(id, (CX + x) * B, props, (CY + y) * B); q.props[170] = String(chans[L][f]); return q; };
  // hazards: each lap its own set; lap k's off and unseen until lap k-1 has passed the left wall's last spike, then they swap
  PLAN.slice(0, LAPS).forEach((list, k) => { for (let f = 0; f < 4; f++) for (const u of list) {
    const q = item(f, u); grp(q, G.LAP + k);
    if (f === 0 && typeof u === "number" && u > FL) grp(q, G.BR, G.DBR);   // the floor's rising slope goes away with the lower-right quarter on the way out
    objs.push(q); } });
  // start: the hitbox ring and the machinery hidden, the lower-left quarter off (the way in), the laps' extras off and hidden
  const cx = CX * B, cy = CY * B;
  objs.push(K.obj(211, cx, cy, { groups: [G.AIM, G.MACH], props: { 135: "1" } }));
  objs.push(K.alpha(3, G.HID, 0, 0), K.alpha(4, G.MACH, 0, 0), K.alpha(5, G.DBL, 0, 0), K.trig(1049, 6, { 51: String(G.BL), 56: "0" }, -45));
  for (let k = 1; k < LAPS; k++) objs.push(K.trig(1049, 7 + k, { 51: String(G.LAP + k), 56: "0" }, -45), K.alpha(8 + k, G.LAP + k, 0, 0), K.alpha(9 + k, G.TXT + k + 1, 0, 0));
  objs.push(K.zoom(15, ZOOM, 0), K.trig(1914, 16, { 71: String(G.AIM), 10: "0" }));
  objs.push(K.trig(1914, 270, { 71: String(G.AIM), 10: "0" }));   // again past 0.8 s: GD parks the camera early on a first attempt (EFFECTS.md)
  for (let L = 0; L < LAPS; L++) {
    if (L === 0) objs.push(chTrig(1049, 0, 0, { 51: String(G.BL), 56: "1" }, 0.5), chTrig(1007, 0, 0, { 51: String(G.DBL), 35: "1", 10: "0.3" }, 0.5));
    if (L + 1 < LAPS) objs.push(chTrig(1049, L, 3, { 51: String(G.LAP + L + 1), 56: "1" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L + 1), 35: "1", 10: "0.2" }, TOG_U),
      chTrig(1049, L, 3, { 51: String(G.LAP + L), 56: "0" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L), 35: "0", 10: "0.2" }, TOG_U));
    if (L > 0) objs.push(chTrig(1007, L, 0, { 51: String(G.TXT + L), 35: "0", 10: "0.3" }), chTrig(1007, L, 0, { 51: String(G.TXT + L + 1), 35: "1", 10: "0.3" }, 0.5));
    if (L === LAPS - 1) objs.push(chTrig(1049, L, 3, { 51: String(G.BR), 56: "0" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.DBR), 35: "0", 10: "0.3" }, TOG_U),
      chTrig(1049, L, 3, { 51: String(G.LAP + L), 56: "0" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L), 35: "0", 10: "0.2" }, TOG_U));   // a clear way out
  }
  // deco: the ring drawn ON the hitbox (bars on the outline's own radius, lightly smoothed), a lit inner edge, a disk, a spiral, LAP n
  const NB = 128, deco = [], ang = k => (k + 0.5) / NB * Math.PI * 2;
  const rs = []; for (let k = 0; k < NB; k++) { let sum = 0; for (let j = -2; j <= 2; j++) sum += rayR(ang(k) + j * 0.012); rs.push(sum / 5); }
  const pt = (k, off) => { const t = ang((k + NB) % NB), r = rs[(k + NB) % NB] + off; return [cx + r * B * Math.cos(t), cy + r * B * Math.sin(t)]; };
  for (let k = 0; k < NB; k++) {
    const t = ang(k), x = Math.cos(t), y = Math.sin(t), gs = y < 0 ? [x < 0 ? G.DBL : G.DBR] : [];
    const [ax, ay] = pt(k - 1, 0), [bx, by] = pt(k + 1, 0), deg = Math.atan2(by - ay, bx - ax) * 180 / Math.PI, len = Math.hypot(bx - ax, by - ay) / 2 / B;
    const [ox, oy] = pt(k, 0.62), [ix, iy] = pt(k, 0.05);
    deco.push(K.obj(211, ox, oy, { ch: 801, z: 1, sx: +(len * 1.2).toFixed(3), sy: 1.15, rot: +(-deg).toFixed(2), groups: gs }));
    deco.push(K.obj(211, ix, iy, { ch: 802, z: 3, sx: +(len * 1.15).toFixed(3), sy: 0.12, rot: +(-deg).toFixed(2), groups: gs }));
  }
  deco.push(K.obj(1764, cx, cy, { ch: 803, z: -3, s: +(2 * (R - 0.1) * B / 8).toFixed(3) }));
  for (let k = 0; k < 26; k++) { const t = k * 0.5, r = 8 + k * 3.1; deco.push(K.obj(1764, cx + r * Math.cos(t), cy + 16 + r * Math.sin(t), { ch: 804, z: -1, s: +((3.5 + k * 0.22) / 8).toFixed(3) })); }
  for (let n = 1; n <= LAPS; n++) deco.push(K.text(cx, cy - 45, `LAP ${n}/${LAPS}`, 0.7, { groups: [G.TXT + n], z: 1 }));
  objs.push(...deco);
  objs.push(K.trig(3600, (CX + R + 12) * B, {}, 45));   // the end inside the static view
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
const header = K.channels(GD.DEFAULT_HEADER, { 1000: { rgb: [22, 18, 52] }, 1001: { rgb: [22, 18, 52] }, 1009: { rgb: [22, 18, 52] }, 1002: { rgb: [22, 18, 52] }, 1013: { rgb: [22, 18, 52] }, 1014: { rgb: [22, 18, 52] }, 801: { rgb: [70, 52, 150] }, 802: { rgb: [235, 220, 255], blend: true }, 803: { rgb: [34, 26, 74] }, 804: { rgb: [120, 96, 210], blend: true } });
const LV = { header, objects: objs };
const w = GD.makeWorld(objs, LV.header);
const P = plan(w), r = P.r, path0 = r.path;
const hds = []; for (const s of path0) { const h = s.hd || 0; if (!hds.length || hds[hds.length - 1] !== h) hds.push(h); }
const laps = hds.filter(h => h === 2).length;
const [ex, ey] = GD.worldXY(r.end);
console.log(`round loop r ${R}, ${LAPS} laps: ${r.dead ? "DIES (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(path0.length / TPS).toFixed(2)} s at ${ex.toFixed(0)}, ${ey.toFixed(0)}; ${laps} laps round; ${P.taps.length} taps`);
if (P.stuck) console.log("  stuck:", JSON.stringify(P.stuck));
// on the one screen, and how round: away from a tap, how far the cube's feet leave the drawn ring (the polygon's radius - half a
// block); a hop or a fall off the line shows here
const vh = 320 / ZOOM, vw = vh * 16 / 9, cx = CX * B, cy = CY * B;
let off = 0, n = 0, wob = 0, worst = 0;
path0.forEach((s, i) => {
  const [x, y] = GD.worldXY(s);
  const inLoop = x > (CX - R - 2) * B && x < (CX + R + 2) * B;
  if (inLoop && (Math.abs(x - cx) > vw / 2 - 15 || Math.abs(y - cy) > vh / 2 - 15)) off++;
  if (!s.hd || P.taps.some(t => i >= t && i < t + 150)) return;
  const dx = x - cx, dy = y - cy, gap = rayR(Math.atan2(dy, dx)) - 0.5 / Math.max(Math.abs(Math.cos(Math.atan2(dy, dx))), Math.abs(Math.sin(Math.atan2(dy, dx)))) * 0 - 0.5 - Math.hypot(dx, dy) / B;
  n++; if (gap > 0.25) { wob++; if (process.env.LOOPDBG) console.log(`    off line t ${(i / TPS).toFixed(3)} hd ${s.hd} angle ${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(0)} gap ${gap.toFixed(2)} vy ${s.vy.toFixed(2)} ${s.act || ''}`); } worst = Math.max(worst, gap);
});
console.log(`  view ${vw.toFixed(0)} x ${vh.toFixed(0)} units at zoom ${ZOOM} (the ring ${(2 * (R + 1.2) * B / vh * 100).toFixed(0)}% of its height); route ticks off screen in the loop: ${off}; off the line (no tap near): ${(wob / TPS).toFixed(2)} s over 0.25 block, worst ${worst.toFixed(2)}`);
// GD run 1 (LOOP.md): GD threw the cube off a 45 at a turn the sim rode through. So no turn may find the cube on a slope: the
// tick before each turn it must be in the air (v3: the 45 cells at the corners are a gap the player hops); then GD's rule at a
// turn on a slope (launch or not, GDLM_TURNEDGE) cannot matter
const onTurn = []; path0.forEach((s, i) => { if (s.act === "turn" && i > 0) { const p = path0[i - 1]; if (p.onSlope || p.slopeEdge || p.grounded) onTurn.push((i / TPS).toFixed(2)); } });
let allOff = 0; path0.forEach(s => { if (!s.hd) return; const [x, y] = GD.worldXY(s), dx = x - cx, dy = y - cy; allOff = Math.max(allOff, rayR(Math.atan2(dy, dx)) - 0.5 - Math.hypot(dx, dy) / B); });
console.log(`  turns with the cube on a surface the tick before: ${onTurn.length ? onTurn.join(", ") + " s" : "none"}; farthest off the line incl. hops: ${allOff.toFixed(2)} block`);
const ok = !r.dead && laps === LAPS && off === 0 && worst < 0.5 && !onTurn.length;
console.log(ok ? `LOOP LAB OK (${laps} laps round)` : "!! LOOP LAB NOT OK");
if (!CHECK) {
  const out = arg("--out", path.join(__dirname, "..", "levels", "lab", "gdlm_loop_lab.gdlvl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out, GD.newRecord("GDLM loop lab", "Loop lab: round and round a loop on one screen. Made by evgiz0r"), LV);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: P.taps, planned: P.taps.map(t => ({ t: +(t / TPS).toFixed(4), what: "tap" })) }));
  // the probe mod's run file (GEODE.md "Playback"): each tap a press and a release a tick later, shots every 2 s
  const shots = []; for (let t = 1; t * TPS < path0.length; t += 2) shots.push(t * TPS);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: "GDLM loop lab", from: "tools/looplab.js planned taps",
    events: P.taps.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }]), watch: { groups: [], every: 4, shots } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json + .probe.json");
}
process.exitCode = ok ? 0 : 1;
