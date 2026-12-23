// node tools/outlooplab.js [--check] [--laps 3] [--r 10] [--shape 2,2,2] [--vs 0,0,0,0] [--turn 1.4] [--zoom 0.4] [--plan json] [--faces 0,1,2,3] [--out f.gdlvl]
//   plan items per lap: a number u = a spike at u along the face; "s<u>@h" = a saw sticking out h; "n@h" = a saw in the 45 notch; "o<u>@h" = an orb
//   -> levels/lab/gdlm_outloop_lab.gdlvl (+ .planned.json + .probe.json)
// GDLM outside loop lab: the loop lab's ring ridden on its OUTSIDE (Evgeni 2026-12-14 on the loop lab: "we can play only inside
// the structure, how about outside in a circle as well?"; and "how good is our circle if we place the gameplay not exaclty on
// those 0 90 180 .."). LOOP.md "Outside the ring". The cube runs clockwise over the top of a solid round island, gravity always
// toward its centre:
//   - the island is a polygon of slopes (flat, 2:1, 45, 1:2 round each quarter) filled with blocks; hitboxes hidden, the island
//     drawn as a disc on the polygon's own radius;
//   - GD points gravity 4 ways only, so at each diagonal the 45 cell is cut away (a notch): the cube runs off the 2:1 slope's low
//     end into the air and the rotate-gameplay turn (2900) fires there, in the air (the loop lab's GD run 2 lesson: a turn on a
//     slope is slope-launched by GD); the cube then lands on the next quarter's 2:1 slope. 169 / 583 (--vs) set its speed
//     toward / away from the new floor at the turn;
//   - each lap's four turns live in channels of their own (as in the inside lab); each lap its own hazards, faded in on the left
//     side before the last turn of the lap before; off-axis play: hazards turned to the 2:1 slopes, orbs over the notches;
//   - the way in: a runway at the island's top height from the level's start (spawn group kA36: the player starts up there, never
//     on GD's ground), taken away once the cube is on top; the way out: a bridge off the top to the right on the last lap;
//   - one static camera (1914) on the island's centre, zoom 0.4.
// --check: the sim only, no file.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const LAPS = +arg("--laps", 3), R = +arg("--r", 10), ZOOM = +arg("--zoom", 0.4), CHECK = a.includes("--check");
const HOP = +arg("--hop", 0);   // corner hops: each turn kicks the cube off its new floor (583 = HOP, outward), so it arcs over the corner (LOOP.md "Corner hops")
const VS = HOP ? [HOP, -HOP, -HOP, HOP] : String(arg("--vs", "0,0,0,0")).split(",").map(Number), TURN = +arg("--turn", 1.4);
const B = 30, TPS = 240, CX = 22, CY = 18;   // CY: the island's bottom 8 blocks up: hops off its underside must never reach GD's ground (GD run 2: died on it)
const G = { HID: 10, IN: 11, OUT: 12, DOUT: 13, LAP: 20, AIM: 30, TXT: 40, MACH: 50, SPAWN: 60 };
const o = (id, x, y, p = {}, ex = {}) => ({ id, x, y, rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: Object.assign({}, p) });
const grp = (q, ...g) => { q.props[57] = [q.props[57], ...g].filter(Boolean).join("."); return q; };

const SHAPE = arg("--shape") ? arg("--shape").split(",").map(Number) : { 8: [4, 1, 1], 10: [2, 2, 2] }[R];
if (!SHAPE) throw new Error("--r 8 or 10 (or --shape flat,m,n)");
const [FL, M, N] = SHAPE;
// the top-right quarter of the outline, clockwise from the top's middle (relative to the centre)
const QUARTER = [[0, R], [FL, R], [FL + 2 * M, R - M], [FL + 2 * M + N, R - M - N], [R, FL], [R, 0]];
const POLY = [...QUARTER, ...QUARTER.slice().reverse().map(([x, y]) => [x, -y]).slice(1),
  ...QUARTER.map(([x, y]) => [-x, -y]).slice(1), ...QUARTER.slice().reverse().map(([x, y]) => [-x, y]).slice(1, -1)];
function inside(px, py) { let c = false; for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) { const [xi, yi] = POLY[i], [xj, yj] = POLY[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; }
function rayR(t) { const dx = Math.cos(t), dy = Math.sin(t); let best = Infinity;
  for (let i = 0; i < POLY.length; i++) { const [x1, y1] = POLY[i], [x2, y2] = POLY[(i + 1) % POLY.length], ex = x2 - x1, ey = y2 - y1;
    const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
    const u = (x1 * ey - y1 * ex) / den, v = (x1 * dy - y1 * dx) / den; if (u > 0 && v >= -1e-9 && v <= 1 + 1e-9) best = Math.min(best, u); }
  return best; }
// face f (0 top travel right, 1 right side down, 2 bottom left, 3 left side up): local (u along the travel, h off the centre) -> world
const rotF = (f, x, y) => { for (let k = 0; k < f; k++) [x, y] = [y, -x]; return [x, y]; };
const notch = (cx, cy) => Math.abs(Math.abs(cx) - Math.abs(cy)) < 0.6 && Math.abs(cx) > FL + 2 * M - 0.01 && Math.abs(cx) < FL + 2 * M + N + 0.01;

// a spike on face f at u along the travel from the face's middle: upright on the flat, turned to the slope on a 2:1 run
function spikeAt(f, u) {
  let y = R, tilt = 0; const au = Math.abs(u);
  if (au > FL) { if (au > FL + 2 * M) throw new Error("spike over a notch at u " + u); y = R - (au - FL) / 2; tilt = Math.sign(u) * Math.atan2(1, 2); }
  const cx0 = u + Math.sin(tilt) * 0.5, cy0 = y + Math.cos(tilt) * 0.5;
  const [wx, wy] = rotF(f, cx0, cy0), deg = f * 90 + tilt * 180 / Math.PI;
  return o(8, (CX + wx) * B, (CY + wy) * B, {}, { rot: +deg.toFixed(2) });
}
// a yellow orb on face f, u along the travel, h blocks over the flat's height (over a notch: u past the slope's end)
function orbAt(f, u, h) { const [wx, wy] = rotF(f, u, R + h); return o(36, (CX + wx) * B, (CY + wy) * B, {}, { rot: f * 90 }); }
// a saw sunk into the rim, sticking out h blocks along the surface's normal: on face f at u ("s<u>@h"), or in the 45 notch at the
// corner after face f ("n@h", the diagonal the cube flies over during the turn). Round, so it reads right at any angle
const SAW = { id: 1707, r: 12 };   // the small saw: a sliver of the medium one showed at the notch
function sawAt(f, u, h) {
  let y = R, tilt = 0; const au = Math.abs(u);
  if (au > FL) { if (au > FL + 2 * M) throw new Error("saw over a notch at u " + u); y = R - (au - FL) / 2; tilt = Math.sign(u) * Math.atan2(1, 2); }
  const d = h - SAW.r / B, [wx, wy] = rotF(f, u + Math.sin(tilt) * d, y + Math.cos(tilt) * d);
  return o(SAW.id, (CX + wx) * B, (CY + wy) * B);
}
function notchSaw(f, h, t = 0) {   // t: along the notch's diagonal from its middle, + toward the next face
  const d = (h - SAW.r / B) / Math.SQRT2, [wx, wy] = rotF(f, FL + 2 * M + N / 2 + d + t / Math.SQRT2, R - M - N / 2 + d - t / Math.SQRT2);
  return o(SAW.id, (CX + wx) * B, (CY + wy) * B);
}
const item = (f, u) => typeof u === "number" ? spikeAt(f, u)
  : u[0] === "s" ? sawAt(f, +u.slice(1).split("@")[0], +(u.split("@")[1] || 0.5))
  : u[0] === "n" ? notchSaw(f, +(u.split("@")[1] || 0.5), +(u.slice(1).split("@")[0] || 0))
  : orbAt(f, +u.slice(1).split("@")[0], +(u.split("@")[1] || 1.5));
// each lap adds a spike, all on the 2:1 slope BEFORE each corner (off the 4 axes): a single, a double, a triple. After a turn the
// cube lands on the next 2:1 slope and the flat: no spike there until ~1.5 past the flat's middle (the landing zone, LOOP.md)
// v4 (Evgeni 12-15: "put some hazards/blocks in many angles along the play"): hazards round the whole ring, ~30 degrees apart by
// lap 3: a small saw in every 45 notch (passed in the air during the turn, no tap; sticks out 0.35 of the 0.6 that kills in the
// sim), a spike on the 2:1 slope before each corner (+-17 deg off the axis), a saw on the 2:1 slope after the landing (the other
// side of the axis), lap 3 a double before the corner. The angle sweep (--faces f --plan '[[u]]', LOOP.md "Hazards at every
// angle"): u -4 .. -1.5 and 1 .. 4.5 hold a spike on every face; -6 .. -4.5 (the landing) and, on the right side, -1 .. 0.5 do not
// v5 (GD run 4 died on a notch saw; Evgeni 12-15: "the jumps over saws look wierd there is no jump animation"): no notch saws.
// A 2900 SETS vy (583 x the travel speed, GD logs knowledge/labs/turn_vy_gd.md), so no jump can carry across a corner and the
// notch is only glided over: every hazard now sits on a face, where it takes a real tap jump.
// 2026-12-23: the saw one block nearer the landing (u -4): at u -3 lap 3 has no tap through since the slope rules of 12-20 .. 12-22
// (a launch grows with the ticks ridden), with or without one spike less. Tightest tap 42 ms (the saw on the bottom and left faces).
const PLAN = JSON.parse(arg("--plan", '[[3],["s-4@0.5",3],["s-4@0.5",2.6,3.2]]'));
const FACES = String(arg("--faces", "0,1,2,3")).split(",").map(Number);   // which faces get the plan's items (the angle sweep)
const END_R = 30;   // the bridge runs this far right of the island
const TOG_U = FL + 2 * M - 0.3;   // lap L+1's set comes in on the left side, past its last spike, before the lap's last turn

function build() {
  const objs = [];
  const cellBlock = (i, j) => o(1, (CX + i) * B + 15, (CY + j) * B + 15);
  // the island: every cell fully inside the outline
  for (let i = -R; i < R; i++) for (let j = -R; j < R; j++) {
    const n = [[i + .01, j + .01], [i + .99, j + .01], [i + .01, j + .99], [i + .99, j + .99]].filter(([x, y]) => inside(x, y)).length;
    if (n === 4) objs.push(grp(cellBlock(i, j), G.HID));
  }
  // slope pieces (top-right quarter, mirrored): the 2:1 off the top flat, the 45 left out (the notch), the 1:2 down the side
  const PIECES = [];
  for (let k = 0; k < M; k++) PIECES.push([1339, FL + 2 * k, R - k - 1, 2, 1, 0]);
  for (let k = 0; k < M; k++) PIECES.push([1339, R - k - 1, FL + 2 * k, 1, 2, 1]);
  // "/" unturned has its solid corner bottom-right: the top-right quarter's 2:1 falls to the right -> flipX; the 1:2 on the right
  // side -> turned a quarter (rot 90); then mirrored per quarter (GD flips in the piece's own frame, before the turn)
  const CORNER = { TR: [{ flipX: true }, { rot: 90 }], TL: [{}, { rot: 90, flipY: true }], BR: [{ flipX: true, flipY: true }, { rot: 90, flipX: true }], BL: [{ flipY: true }, { rot: 90, flipX: true, flipY: true }] };
  for (const [id, x, y, w, h, st] of PIECES) for (const [qd, sx, sy] of [["TR", 1, 1], ["TL", -1, 1], ["BR", 1, -1], ["BL", -1, -1]]) {
    const x0 = sx > 0 ? x : -x - w, y0 = sy > 0 ? y : -y - h, f = CORNER[qd][st];
    objs.push(grp(o(id, (CX + x0 + w / 2) * B, (CY + y0 + h / 2) * B, {}, f), G.HID));
  }
  // the way in: a runway at the top's height from x 0 to the flat (spawn marker on it), taken away once the cube is on top
  const TOPY = CY + R;
  for (let c = 0; c < CX - FL; c++) objs.push(grp(o(1, c * B + 15, (TOPY - 1) * B + 15), G.HID, G.IN));
  objs.push(grp(o(3802, 15, (TOPY + 0.5) * B), G.SPAWN, G.MACH));
  // the way out: a bridge off the top to the right, switched on in the last lap
  for (let c = CX + FL; c < CX + R + END_R; c++) objs.push(grp(o(1, c * B + 15, (TOPY - 1) * B + 15), G.HID, G.OUT));
  // the turns over the notches, in the air: lap L's four in its own channels, the last switches to the next lap's
  const DG = FL + 2 * M + N / 2 + TURN;   // along the travel from the face's middle: past the slope's low end
  const tp = f => { const [x, y] = rotF(f, DG, R - M - N / 2); return [CX + x, CY + y]; };
  const turn = (x, y, travel, grav, ch, next, ex, vs) => o(2900, x * B, y * B, { 166: String(grav), 167: String(travel), 170: String(ch), 171: "1", 173: String(next), 36: "1", 169: "1", 583: String(vs) }, ex);
  const chans = []; let ch = 0;
  for (let L = 0; L < LAPS; L++) {
    const c1 = 40 + 4 * L + 1, c2 = c1 + 1, c3 = c1 + 2, nx = 40 + 4 * L + 4;
    chans.push([ch, c1, c2, c3]);
    objs.push(turn(...tp(0), 2, 3, ch, c1, { rot: 90 }, VS[0]),          // top right: down the right side, pulled left
      turn(...tp(1), 3, 1, c1, c2, { flipX: true }, VS[1]),                // bottom right: left along the bottom, pulled up
      turn(...tp(2), 1, 4, c2, c3, { rot: -90 }, VS[2]),                   // bottom left: up the left side, pulled right
      turn(...tp(3), 4, 2, c3, nx, {}, VS[3]));                            // top left: right along the top -> next lap
    ch = nx;
  }
  const chTrig = (id, L, f, props, u = 0) => { const [x, y] = rotF(f, u, R + 0.5); const q = K.trig(id, (CX + x) * B, props, (CY + y) * B); q.props[170] = String(chans[L][f]); return q; };
  PLAN.slice(0, LAPS).forEach((list, k) => { for (const f of FACES) for (const u of list) objs.push(grp(item(f, u), G.LAP + k)); });
  const cx = CX * B, cy = CY * B;
  objs.push(K.obj(211, cx, cy, { groups: [G.AIM, G.MACH], props: { 135: "1" } }));
  objs.push(K.alpha(3, G.HID, 0, 0), K.alpha(4, G.MACH, 0, 0), K.trig(1049, 5, { 51: String(G.OUT), 56: "0" }, -45));
  for (let k = 1; k < LAPS; k++) objs.push(K.trig(1049, 7 + k, { 51: String(G.LAP + k), 56: "0" }, -45), K.alpha(8 + k, G.LAP + k, 0, 0), K.alpha(9 + k, G.TXT + k + 1, 0, 0));
  objs.push(K.zoom(15, ZOOM, 0), K.trig(1914, 16, { 71: String(G.AIM), 10: "0" }), K.trig(1914, 270, { 71: String(G.AIM), 10: "0" }));
  objs.push(chTrig(1049, 0, 0, { 51: String(G.IN), 56: "0" }, 0.5), chTrig(1007, 0, 0, { 51: String(G.DIN), 35: "0", 10: "0.3" }, 0.5));
  for (let L = 0; L < LAPS; L++) {
    if (L + 1 < LAPS) objs.push(chTrig(1049, L, 3, { 51: String(G.LAP + L + 1), 56: "1" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L + 1), 35: "1", 10: "0.2" }, TOG_U),
      chTrig(1049, L, 3, { 51: String(G.LAP + L), 56: "0" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L), 35: "0", 10: "0.2" }, TOG_U));
    if (L > 0) objs.push(chTrig(1007, L, 0, { 51: String(G.TXT + L), 35: "0", 10: "0.3" }), chTrig(1007, L, 0, { 51: String(G.TXT + L + 1), 35: "1", 10: "0.3" }, 0.5));
    if (L === LAPS - 1) objs.push(chTrig(1049, L, 3, { 51: String(G.OUT), 56: "1" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.DOUT), 35: "1", 10: "0.3" }, TOG_U),
      chTrig(1049, L, 3, { 51: String(G.LAP + L), 56: "0" }, TOG_U), chTrig(1007, L, 3, { 51: String(G.LAP + L), 35: "0", 10: "0.2" }, TOG_U));
  }
  // deco: the island drawn on the hitbox (a disc, a lit rim on the outline's own radius, a darker core), the runways, LAP n
  const NB = 128, ang = k => (k + 0.5) / NB * Math.PI * 2, rs = [];
  for (let k = 0; k < NB; k++) { let sum = 0; for (let j = -2; j <= 2; j++) sum += rayR(ang(k) + j * 0.012); rs.push(sum / 5); }
  const pt = (k, off) => { const t = ang((k + NB) % NB), r = rs[(k + NB) % NB] + off; return [cx + r * B * Math.cos(t), cy + r * B * Math.sin(t)]; };
  for (let k = 0; k < NB; k++) {
    const [ax, ay] = pt(k - 1, 0), [bx, by] = pt(k + 1, 0), deg = Math.atan2(by - ay, bx - ax) * 180 / Math.PI, len = Math.hypot(bx - ax, by - ay) / 2 / B;
    const [ox, oy] = pt(k, -0.6), [ix, iy] = pt(k, -0.05);
    objs.push(K.obj(211, ox, oy, { ch: 801, z: 1, sx: +(len * 1.2).toFixed(3), sy: 1.15, rot: +(-deg).toFixed(2) }));
    objs.push(K.obj(211, ix, iy, { ch: 802, z: 3, sx: +(len * 1.15).toFixed(3), sy: 0.12, rot: +(-deg).toFixed(2) }));
  }
  const rMin = Math.min(...rs);
  objs.push(K.obj(1764, cx, cy, { ch: 803, z: -1, s: +(2 * (rMin - 0.9) * B / 8).toFixed(3) }));
  for (let k = 0; k < 18; k++) { const t = k * 0.7, r = 6 + k * 3.2; objs.push(K.obj(1764, cx + r * Math.cos(t), cy + r * Math.sin(t), { ch: 804, z: 0, s: +((3 + k * 0.2) / 8).toFixed(3) })); }
  const band = (x0, x1, grps) => { const w = (x1 - x0) * B, mx = (x0 + x1) / 2 * B, top = TOPY * B;
    objs.push(K.obj(211, mx, top - 17, { ch: 801, z: 1, sx: +(w / 30).toFixed(3), sy: 1.15, groups: grps }), K.obj(211, mx, top - 1.5, { ch: 802, z: 3, sx: +(w / 30).toFixed(3), sy: 0.12, groups: grps })); };
  band(0, CX - FL, [G.DIN]); band(CX + FL, CX + R + END_R, [G.DOUT]);
  objs.push(K.alpha(6, G.DOUT, 0, 0));
  for (let n = 1; n <= LAPS; n++) objs.push(K.text(cx, cy - 10, `LAP ${n}/${LAPS}`, 0.7, { groups: [G.TXT + n], z: 2 }));
  // the end on the bridge, far past the island: in GD a 3600 ended this level ~400 units BEFORE its x (GD run 1, 12-14: frozen at x 835
  // with the trigger at 1230, on the island in lap 1; the inside loop too: complete at 1045, 3600 at 1380). LOOP.md "GD run 1 (outside)"
  objs.push(K.trig(3600, (CX + R + END_R - 2) * B, {}, 45));
  return { objs };
}
G.DIN = 14;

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
    if (!best.length) return { taps, r, stuck: { D, t: +(D / TPS).toFixed(2), why: r.why, at: GD.worldXY(r.end).map(v => Math.round(v)) } };
    const t = best[Math.floor(best.length / 2)]; taps.push(t);
    console.log(`  tap ${taps.length}: t ${(t / TPS).toFixed(3)} s, window ${best.length} ticks (${(best.length / TPS * 1000).toFixed(0)} ms), clears the ${r.why} at (${GD.worldXY(r.path[D]).map(v => v.toFixed(0)).join(", ")})`);
  }
  return { taps, r: runT(taps), stuck: { why: "too many taps" } };
}

const { objs } = build();
const header = K.channels(GD.DEFAULT_HEADER.replace(/kA36,\d+/, "kA36," + G.SPAWN), { 1000: { rgb: [14, 30, 44] }, 1001: { rgb: [14, 30, 44] }, 1009: { rgb: [14, 30, 44] }, 1002: { rgb: [14, 30, 44] }, 1013: { rgb: [14, 30, 44] }, 1014: { rgb: [14, 30, 44] }, 801: { rgb: [40, 130, 150] }, 802: { rgb: [210, 255, 245], blend: true }, 803: { rgb: [20, 60, 76] }, 804: { rgb: [60, 160, 170], blend: true } });
const LV = { header, objects: objs };
const w = GD.makeWorld(objs, LV.header);
const P = plan(w), r = P.r, path0 = r.path;
const hds = []; for (const s of path0) { const h = s.hd || 0; if (!hds.length || hds[hds.length - 1] !== h) hds.push(h); }
const laps = hds.filter(h => h === 3).length;   // the left side, travel up, once a lap
const [ex, ey] = GD.worldXY(r.end);
console.log(`outside loop r ${R} (shape ${SHAPE}), vs ${VS}, ${LAPS} laps: ${r.dead ? "DIES (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(path0.length / TPS).toFixed(2)} s at ${ex.toFixed(0)}, ${ey.toFixed(0)}; ${laps} laps round; ${P.taps.length} taps; frames ${hds.join("")}`);
if (P.stuck) console.log("  stuck:", JSON.stringify(P.stuck));
const vh = 320 / ZOOM, vw = vh * 16 / 9, cx = CX * B, cy = CY * B;
let off = 0, worst = 0, wob = 0;
let lastTurn = 0, arc = false; path0.forEach((s, i) => { if (s.act === "turn") lastTurn = i; });   // past it the cube runs out on the bridge, off screen by design
path0.forEach((s, i) => {
  const [x, y] = GD.worldXY(s), dx = x - cx, dy = y - cy;
  if ((i < lastTurn || x < cx + (R + 2) * B) && (Math.abs(x - cx) > vw / 2 - 15 || Math.abs(y - cy) > vh / 2 - 15)) off++;
  if (HOP && s.act === "turn") arc = true; else if (s.grounded || s.onSlope) arc = false;
  if (!s.hd || arc || P.taps.some(t => i >= t && i < t + 150)) return;   // a corner hop's arc is meant to leave the line
  const gap = Math.hypot(dx, dy) / B - rayR(Math.atan2(dy, dx)) - 0.5;
  if (gap > 0.25) { wob++; if (process.env.LOOPDBG) console.log(`    off line t ${(i / TPS).toFixed(3)} hd ${s.hd} angle ${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(0)} gap ${gap.toFixed(2)} vy ${s.vy.toFixed(2)}`); }
  worst = Math.max(worst, gap);
});
const onTurn = []; path0.forEach((s, i) => { if (s.act === "turn" && i > 0) { const p = path0[i - 1]; if (p.onSlope || p.slopeEdge || p.grounded) onTurn.push((i / TPS).toFixed(2)); } });
console.log(`  view ${vw.toFixed(0)} x ${vh.toFixed(0)} at zoom ${ZOOM} (the island ${(2 * (R + 1.5) * B / vh * 100).toFixed(0)}% of its height); ticks off screen: ${off}; off the line (no tap near): ${(wob / TPS).toFixed(2)} s over 0.25 block, worst ${worst.toFixed(2)}; turns on a surface: ${onTurn.length ? onTurn.join(", ") : "none"}`);
// GD's ground kills a cube that meets it from the island's underside (GD run 2); the sim does not, so keep the route well above it
const lowY = Math.min(...path0.map(s => GD.worldXY(s)[1]));
console.log(`  lowest point of the route: y ${lowY.toFixed(0)} (GD's ground at 0; needs 60+)`);
const ok = !r.dead && laps === LAPS && off === 0 && worst < 0.65 && !onTurn.length && lowY > 60;
console.log(ok ? `OUTSIDE LOOP OK (${laps} laps)` : "!! OUTSIDE LOOP NOT OK");
if (!CHECK) {
  const out = arg("--out", path.join(__dirname, "..", "levels", "lab", "gdlm_outloop_lab.gdlvl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out, GD.newRecord(arg("--name", "GDLM outloop lab"), "Loop lab: round and round the outside of an island. Made by evgiz0r"), LV);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: P.taps, planned: P.taps.map(t => ({ t: +(t / TPS).toFixed(4), what: "tap" })) }));
  const shots = []; for (let t = 1; t * TPS < path0.length; t += 2) shots.push(t * TPS);
  fs.writeFileSync(out.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: arg("--name", "GDLM outloop lab"), from: "tools/outlooplab.js planned taps",
    events: P.taps.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }]), watch: { groups: [], every: 4, shots } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json + .probe.json");
}
process.exitCode = ok ? 0 : 1;
